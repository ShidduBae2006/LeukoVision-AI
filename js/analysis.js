/*
 * LeukoVision AI — AI/ML integration point (steps 8-10 of the workflow).
 * Exposes window.LVAnalysis.
 *
 * ┌─ FOR THE AI/ML TEAMMATE ─────────────────────────────────────────────────────────┐
 * │ 1. Implement LVAnalysis.run() below. It receives the saved scan and the image file │
 * │    and must resolve with:  { stats, detections }  (or null while not integrated).  │
 * │      stats      -> { total_cells, normal_cells, abnormal_cells,                    │
 * │                      abnormal_percentage, average_confidence (0-100),              │
 * │                      inference_time_ms }                                           │
 * │      detections -> [{ cell_id, classification, confidence (0-100),                 │
 * │                       x, y, width, height   (all as PERCENT of image size, 0-100), │
 * │                       area, mask_data (jsonb), metadata (jsonb) }]                 │
 * │ 2. Nothing else is needed: analyze() stores the rows in scans_statistics and       │
 * │    detection_results, sets scans.status = 'completed' and the UI renders them.     │
 * │ 3. If the model throws, analyze() sets scans.status = 'failed' + error_message.    │
 * │ A classification containing "blast", "abnormal", "atypical" or "immature" (or      │
 * │ metadata.abnormal === true) is treated as abnormal.                                │
 * └────────────────────────────────────────────────────────────────────────────────────┘
 */
window.LVAnalysis = (function () {
  const sb = () => supabaseClient;

  /* AI backend integration. Start FastAPI at http://127.0.0.1:8000 before uploading. */
  const AI_API = window.LEUKOVISION_AI_API || 'http://127.0.0.1:8000';
  async function run({ scan, file, sample }) {
    if (!file) throw new Error('The uploaded image file is missing.');
    const form = new FormData();
    form.append('file', file, file.name || 'blood-smear.png');
    const response = await fetch(`${AI_API}/analyze`, { method: 'POST', body: form });
    let payload;
    try { payload = await response.json(); } catch { throw new Error('AI backend returned an unreadable response.'); }
    if (!response.ok) throw new Error(payload.detail || `AI backend error (${response.status}).`);
    if (!payload.stats || !Array.isArray(payload.detections)) throw new Error('AI backend response does not match the frontend contract.');
    if (payload.warnings?.length) console.warn('LeukoVision AI warnings:', payload.warnings);
    return payload;
  }

  const isAbnormal = d =>
    d.metadata?.abnormal === true || /blast|abnormal|atypical|immature/i.test(d.classification || '');

  const toPct = v => { const n = Number(v); return !isFinite(n) ? 0 : (n <= 1 ? n * 100 : n); };

  const CLS = [[/neutro/i, 'purple', 'green'], [/lympho/i, 'blue', 'purple'], [/mono/i, 'green', 'yellow'], [/eosino/i, 'yellow', 'yellow'], [/baso/i, 'blue', 'yellow']];

  /* DB rows (scans_statistics + detection_results) -> the view shape the dashboard/report use. */
  function toView(st, dets) {
    const cells = dets.map((d, i) => {
      const abn = isAbnormal(d);
      const hit = CLS.find(c => c[0].test(d.classification || ''));
      return {
        n: d.cell_id ?? i + 1,
        type: d.classification || 'Cell',
        status: abn ? 'Abnormal' : 'Normal',
        confidence: Number(toPct(d.confidence).toFixed(1)),
        tone: abn ? 'red' : (hit ? hit[2] : 'purple'),
        x: Number(d.x), y: Number(d.y),
        r: Math.max(Number(d.width) || 0, Number(d.height) || 0) / 2 || 5,
        notes: d.metadata?.notes || '',
        mask_data: d.mask_data || null
      };
    });

    const counts = {};
    dets.forEach(d => { const k = isAbnormal(d) ? (d.classification || 'Abnormal') + ' (Abnormal)' : (d.classification || 'Other'); counts[k] = (counts[k] || 0) + 1; });
    const total = dets.length || 1;
    const distribution = Object.entries(counts).map(([name, n]) => {
      const hit = CLS.find(c => c[0].test(name));
      return { name, value: Number(((n / total) * 100).toFixed(1)), cls: /abnormal/i.test(name) ? 'rose' : (hit ? hit[1] : 'blue') };
    });

    const ms = Number(st.inference_time_ms);
    return {
      stats: {
        total: st.total_cells, wbc: dets.length, normal: st.normal_cells, abnormal: st.abnormal_cells,
        abnormalPct: Number(st.abnormal_percentage), confidence: Number(toPct(st.average_confidence).toFixed(1)),
        time: isFinite(ms) ? (ms / 1000).toFixed(2) + 's' : '—'
      },
      distribution, cells
    };
  }

  /* Step 9 — store model output. Re-running a scan replaces the previous result. */
  async function saveResults(scanId, result) {
    const now = new Date().toISOString();
    const s = result.stats;
    const { error: sErr } = await sb().from('scans_statistics').upsert({
      scan_id: scanId, total_cells: s.total_cells, normal_cells: s.normal_cells, abnormal_cells: s.abnormal_cells,
      abnormal_percentage: s.abnormal_percentage, average_confidence: s.average_confidence,
      inference_time_ms: s.inference_time_ms ?? null, created_at: now, updated_at: now
    }, { onConflict: 'scan_id' });
    if (sErr) throw sErr;

    const { error: delErr } = await sb().from('detection_results').delete().eq('scan_id', scanId);
    if (delErr) throw delErr;
    const rows = (result.detections || []).map((d, i) => ({
      scan_id: scanId, cell_id: d.cell_id ?? i + 1, classification: d.classification, confidence: d.confidence,
      x: d.x, y: d.y, width: d.width, height: d.height, area: d.area ?? null,
      mask_data: d.mask_data ?? null, metadata: d.metadata ?? null
    }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb().from('detection_results').insert(rows.slice(i, i + 500));
      if (error) throw error;
    }
    await LVScans.setStatus(scanId, 'completed');
  }

  /* Used by the dashboard right after upload. Returns a view object, or null when no AI result yet. */
  async function analyze(ctx) {
    let result;
    try {
      result = await window.LVAnalysis.run(ctx);
      if (!result) return null;
    } catch (e) {
      console.error('AI backend analysis failed:', e);
      try { await LVScans.setStatus(ctx.scan.scan_id, 'failed', String(e.message || e).slice(0, 500)); } catch {}
      throw new Error('AI backend analysis failed: ' + (e.message || e));
    }

    // Render genuine model output immediately. A Supabase/RLS/network save failure
    // must not discard successful inference results from the dashboard.
    const dets = result.detections.map((d, i) => ({ ...d, cell_id: d.cell_id ?? i + 1 }));
    const view = toView(result.stats, dets);
    try {
      await saveResults(ctx.scan.scan_id, result);
    } catch (saveError) {
      console.warn('AI results received, but Supabase persistence failed:', saveError);
      try { LV.toast('AI results loaded. Database save failed; results may not appear in History.'); } catch {}
    }
    return view;
  }

  /* Push a view into any object that holds stats/distribution/cells (dashboard clone and window.LVMock). */
  function applyView(target, view) {
    target.stats = structuredClone(view.stats);
    target.distribution = structuredClone(view.distribution);
    target.cells = structuredClone(view.cells);
  }

  return { run, analyze, saveResults, toView, applyView };
})();
