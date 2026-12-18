-- =====================================================================
-- LeukoVision AI — Supabase setup (run once in: Supabase > SQL Editor)
-- Safe to re-run. Review the notes marked (CHECK) before running.
-- =====================================================================

-- 1) Extra columns the app now saves on each scan --------------------
alter table public.scans
  add column if not exists image_path      text,   -- storage path in the private bucket
  add column if not exists collection_date date,
  add column if not exists sample_type     text,
  add column if not exists stain_type      text,
  add column if not exists magnification   text;

create index if not exists scans_user_date_idx on public.scans (user_id, scan_date desc);
create index if not exists detection_results_scan_idx on public.detection_results (scan_id);
-- one statistics row per scan (needed for upsert from the AI step)
create unique index if not exists scans_statistics_scan_uidx on public.scans_statistics (scan_id);

-- (CHECK) The app uses scans.status values: 'processing', 'completed', 'failed'.
-- If you have a CHECK constraint on scans.status, make sure it allows these.
-- See it with:  select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.scans'::regclass;

-- 2) Row Level Security: each doctor sees only their own data --------
alter table public.profiles          enable row level security;
alter table public.patients          enable row level security;
alter table public.scans             enable row level security;
alter table public.scans_statistics  enable row level security;
alter table public.detection_results enable row level security;
alter table public.reports           enable row level security;
alter table public.notifications     enable row level security;

-- profiles
drop policy if exists lv_profiles_select on public.profiles;
drop policy if exists lv_profiles_insert on public.profiles;
drop policy if exists lv_profiles_update on public.profiles;
create policy lv_profiles_select on public.profiles for select to authenticated using (id = auth.uid());
create policy lv_profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy lv_profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- patients
drop policy if exists lv_patients_all on public.patients;
create policy lv_patients_all on public.patients for all to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());

-- scans
drop policy if exists lv_scans_all on public.scans;
create policy lv_scans_all on public.scans for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- scans_statistics / detection_results: allowed when the parent scan is yours
drop policy if exists lv_stats_all on public.scans_statistics;
create policy lv_stats_all on public.scans_statistics for all to authenticated
  using (exists (select 1 from public.scans s where s.scan_id = scans_statistics.scan_id and s.user_id = auth.uid()))
  with check (exists (select 1 from public.scans s where s.scan_id = scans_statistics.scan_id and s.user_id = auth.uid()));

drop policy if exists lv_detections_all on public.detection_results;
create policy lv_detections_all on public.detection_results for all to authenticated
  using (exists (select 1 from public.scans s where s.scan_id = detection_results.scan_id and s.user_id = auth.uid()))
  with check (exists (select 1 from public.scans s where s.scan_id = detection_results.scan_id and s.user_id = auth.uid()));

-- reports
drop policy if exists lv_reports_all on public.reports;
create policy lv_reports_all on public.reports for all to authenticated
  using (generated_by = auth.uid() or exists (select 1 from public.scans s where s.scan_id = reports.scan_id and s.user_id = auth.uid()))
  with check (generated_by = auth.uid());

-- notifications
drop policy if exists lv_notifications_all on public.notifications;
create policy lv_notifications_all on public.notifications for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3) Storage: private bucket "Blood Smear Images", files at <user_id>/<scan_id>.<ext>
-- (Make sure the bucket exists and "Public bucket" is OFF.)
drop policy if exists lv_images_select on storage.objects;
drop policy if exists lv_images_insert on storage.objects;
drop policy if exists lv_images_delete on storage.objects;
create policy lv_images_select on storage.objects for select to authenticated
  using (bucket_id = 'Blood Smear Images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy lv_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'Blood Smear Images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy lv_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'Blood Smear Images' and (storage.foldername(name))[1] = auth.uid()::text);

-- 4) OPTIONAL — let two doctors use the same Patient ID --------------
-- Today patients.patient_id is unique across ALL doctors. Uncomment to make it unique per doctor instead.
-- alter table public.patients drop constraint if exists patients_patient_id_key;
-- create unique index if not exists patients_owner_pid_uidx on public.patients (created_by, patient_id);

-- 5) DIAGNOSTIC — old permissive policies you created earlier still apply (policies are OR-ed).
-- Run this and drop anything broader than the policies above:
-- select tablename, policyname, cmd, roles, qual from pg_policies where schemaname in ('public','storage') order by 1,2;
