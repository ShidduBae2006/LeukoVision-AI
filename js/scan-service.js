/*
 * LeukoVision AI — Supabase data layer (patients, scans, images, history).
 * Exposes window.LVScans. Requires supabase.js (supabaseClient) and common.js (LV).
 *
 * Tables used: patients, scans, scans_statistics, detection_results
 * Storage bucket (private): "Blood Smear Images"  -> files stored at <user_id>/<scan_id>.<ext>
 */
window.LVScans = (function () {
  const BUCKET = 'Blood Smear Images';
  const sb = () => supabaseClient;

  async function requireUser() {
    const { data: { user }, error } = await sb().auth.getUser();
    if (error || !user) throw new Error('You are not logged in.');
    return user;
  }

  function toInt(v) {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isInteger(n) ? n : null;
  }

  // patients.gender CHECK allows only: male, female, other (or NULL). "Prefer not to say"/blank -> NULL.
  function dbGender(v) {
    const g = String(v || '').trim().toLowerCase();
    return ['male', 'female', 'other'].includes(g) ? g : null;
  }
  const showGender = g => (g ? g.charAt(0).toUpperCase() + g.slice(1) : '');

  /*
   * patients.created_by and scans.user_id both reference profiles(id).
   * Accounts created while e-mail confirmation was pending never got a profile row,
   * so make sure one exists before saving anything.
   */
  async function ensureProfile(user) {
    const { data, error } = await sb().from('profiles').select('id').eq('id', user.id).maybeSingle();
    if (error) throw error;
    if (data) return;
    const name = user.user_metadata?.name || (user.email ? user.email.split('@')[0] : 'Doctor');
    const { error: insertError } = await sb().from('profiles')
      .insert({ id: user.id, name, email: user.email || null, role: 'doctor' });
    if (insertError) throw insertError;
  }

  /* Step 4 — find or create the patient (and keep age/gender up to date). */
  async function savePatient(sample) {
    const user = await requireUser();
    await ensureProfile(user);
    const fields = {
      name: sample.patientName,
      age: toInt(sample.patientAge),
      gender: dbGender(sample.patientGender)
    };

    const { data: existing, error: findError } = await sb()
      .from('patients').select('*')
      .eq('patient_id', sample.patientId).eq('created_by', user.id)
      .maybeSingle();
    if (findError) throw findError;

    if (existing) {
      const { data, error } = await sb()
        .from('patients').update(fields).eq('id', existing.id).select().single();
      if (error) throw error;
      return data;
    }

    const { data, error } = await sb()
      .from('patients')
      .insert({ patient_id: sample.patientId, ...fields, created_by: user.id })
      .select().single();
    if (error) {
      if (error.code === '23505') {
        throw new Error('This Patient ID is already used by another account. Please use a different Patient ID.');
      }
      throw error;
    }
    return data;
  }

  /* Steps 5-7 — upload image to Storage first, then create the scan record. */
  async function createScan(file, sample, patient) {
    const user = await requireUser();
    const scanId = crypto.randomUUID();
    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
    const path = `${user.id}/${scanId}.${ext}`;

    const { error: uploadError } = await sb().storage.from(BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) throw new Error('Image upload failed: ' + uploadError.message);

    const now = new Date().toISOString();
    const { data, error } = await sb().from('scans').insert({
      scan_id: scanId,
      patient_id: patient.id,
      user_id: user.id,
      status: 'processing',
      scan_date: now,
      created_at: now,
      updated_at: now,
      image_path: path,
      image_name: file.name,
      image_type: file.type,
      image_size: file.size,
      sample_type: sample.sampleType || null,
      stain_type: sample.stainType || sample.stain || null,
      magnification: sample.magnification || null,
      collection_date: sample.collectionDate || null
    }).select().single();

    if (error) {
      // do not leave an orphan image behind if the DB write failed
      await sb().storage.from(BUCKET).remove([path]).catch(() => {});
      throw error;
    }
    return data;
  }

  async function setStatus(scanId, status, errorMessage) {
    const { error } = await sb().from('scans').update({
      status,
      error_message: errorMessage || null,
      updated_at: new Date().toISOString()
    }).eq('scan_id', scanId);
    if (error) throw error;
  }

  /* Private bucket -> short-lived signed URL. */
  async function getSignedUrl(path, seconds = 3600) {
    if (!path) return null;
    const { data, error } = await sb().storage.from(BUCKET).createSignedUrl(path, seconds);
    return error ? null : data.signedUrl;
  }

  const one = v => (Array.isArray(v) ? v[0] : v) || null;

  const SELECT = 'scan_id,status,scan_date,error_message,image_name,image_path,image_type,sample_type,stain_type,magnification,collection_date,' +
    'patients(patient_id,name,age,gender),' +
    'scans_statistics(total_cells,normal_cells,abnormal_cells,abnormal_percentage,average_confidence,inference_time_ms)';

  function statusLabel(s) {
    return ({ processing: 'Awaiting AI analysis', completed: 'Completed', failed: 'Failed' })[s] || (s || '—');
  }

  function fmtDate(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '—' : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  /* Step 11 — history rows for the logged-in doctor. */
  async function listScans() {
    const user = await requireUser();
    const { data, error } = await sb().from('scans').select(SELECT)
      .eq('user_id', user.id).order('scan_date', { ascending: false }).limit(200);
    if (error) throw error;
    return (data || []).map(r => {
      const p = one(r.patients) || {}, st = one(r.scans_statistics);
      return {
        scanId: r.scan_id,
        id: p.patient_id || '—',
        patientName: p.name || '',
        rawDate: r.scan_date,
        date: fmtDate(r.scan_date),
        rawStatus: r.status,
        status: statusLabel(r.status),
        abnormal: st && st.abnormal_percentage != null ? Number(st.abnormal_percentage).toFixed(1) + '%' : '—',
        confidence: st && st.average_confidence != null ? Number(st.average_confidence).toFixed(1) + '%' : '—',
        sample: { sampleType: r.sample_type || 'Peripheral Blood Smear' }
      };
    });
  }

  /* Build the report snapshot for one saved scan (real results if the AI stored them, demo values otherwise). */
  async function getScanSnapshot(scanId) {
    const user = await requireUser();
    const { data: r, error } = await sb().from('scans').select(SELECT)
      .eq('scan_id', scanId).eq('user_id', user.id).single();
    if (error) throw error;

    const p = one(r.patients) || {}, st = one(r.scans_statistics);
    const { data: dets, error: dErr } = await sb().from('detection_results')
      .select('*').eq('scan_id', scanId).order('cell_id', { ascending: true });
    if (dErr) throw dErr;

    const D = window.LVMock;
    const sample = {
      ...D.sample,
      patientId: p.patient_id, patientName: p.name || '',
      patientAge: p.age ?? '', patientGender: showGender(p.gender),
      sampleType: r.sample_type || D.sample.sampleType,
      stainType: r.stain_type || D.sample.stainType, stain: r.stain_type || D.sample.stain,
      magnification: r.magnification || D.sample.magnification,
      collectionDate: r.collection_date || '', collected: r.collection_date || '',
      source: r.image_name || 'Uploaded image',
      reviewStatus: statusLabel(r.status)
    };

    const real = st && dets && dets.length ? window.LVAnalysis.toView(st, dets) : null;
    const imageSrc = (await getSignedUrl(r.image_path)) || 'assets/images/microscopy-base.svg';
    return {
      sample,
      stats: real ? real.stats : structuredClone(D.stats),
      distribution: real ? real.distribution : structuredClone(D.distribution),
      cells: real ? real.cells : structuredClone(D.cells),
      imageSrc,
      sourceLabel: r.image_name || 'Saved scan',
      scanId
    };
  }

  /* Record that a report was generated (reports table). Never throws: a logging problem must not block the report. */
  async function logReport(scanId, type) {
    if (!scanId) return;
    try {
      const user = await requireUser();
      const { error } = await sb().from('reports').insert({
        scan_id: scanId, report_type: type, generated_by: user.id, created_at: new Date().toISOString()
      });
      if (error) console.warn('Could not record report:', error.message);
    } catch (e) {
      console.warn('Could not record report:', e);
    }
  }

  return { logReport, savePatient, createScan, setStatus, getSignedUrl, listScans, getScanSnapshot, statusLabel };
})();
