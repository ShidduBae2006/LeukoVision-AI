# LeukoVision AI — Backend notes

## Flow implemented
Login (Supabase Auth) → `guard.js` protects dashboard/history/report → patient saved (`patients`) →
image uploaded to private bucket `Blood Smear Images` (`<user_id>/<scan_id>.<ext>`) → `scans` row
(`status='processing'`, image + sample metadata) → **AI hook** (`js/analysis.js`) → results in
`scans_statistics` + `detection_results`, `status='completed'` → History/Reports read from Supabase.

## Files
- `supabase/setup.sql` – run once in the Supabase SQL editor (columns, RLS, storage policies).
- `js/scan-service.js` – `LVScans`: savePatient, createScan, listScans, getScanSnapshot, getSignedUrl.
- `js/analysis.js` – `LVAnalysis`: **`run()` is where the AI/ML model is plugged in**; saveResults, toView.
- `js/guard.js` – session check on protected pages.

## AI teammate contract (implement `LVAnalysis.run`)
Resolve `{ stats, detections }`:
- stats: `total_cells, normal_cells, abnormal_cells, abnormal_percentage, average_confidence (0-100), inference_time_ms`
- detections[]: `cell_id, classification, confidence (0-100), x, y, width, height` (percent of image size, 0-100),
  optional `area, mask_data (jsonb), metadata (jsonb)`.
Abnormal = classification matches blast/abnormal/atypical/immature, or `metadata.abnormal === true`.
The image can be fetched with `await LVScans.getSignedUrl(scan.image_path)`.
Until `run()` returns data, scans stay `processing` ("Awaiting AI analysis") and demo values are shown.
