(function(){
  const $=LV.qs,$$=LV.qsa,D=window.LVMock;
  const local=(()=>{try{return JSON.parse(localStorage.getItem('lvAnalysisHistory')||'[]')}catch{return []}})();
  let records=[...local,...D.history.filter(h=>!local.some(s=>s.id===h.id))];
  const key=r=>r.scanId||r.id;
  function renderHistory(){
    const q=($('#search')?.value||'').trim().toLowerCase(),status=$('#statusFilter')?.value||'all',sort=$('#sortFilter')?.value||'recent';
    let rows=records.filter(r=>(status==='all'||r.status===status)&&(`${r.id} ${r.patientName||r.sample?.patientName||''} ${r.sample?.sampleType||''} ${r.date} ${r.status}`.toLowerCase().includes(q)));
    const parsePct=r=>Number(String(r.abnormal||'0').replace('%','')),t=r=>r.rawDate?Date.parse(r.rawDate):0;
    rows.sort((a,b)=>sort==='oldest'?t(a)-t(b):sort==='abnormal'?parsePct(b)-parsePct(a):t(b)-t(a));
    const tbody=$('#historyRows');tbody.innerHTML=rows.map(r=>`<tr><td><span class="analysis-id">${LV.escape(r.id)}</span><span class="sample-sub">${LV.escape(r.patientName||r.sample?.patientName||'Patient name not added')} · ${LV.escape(r.sample?.sampleType||'Peripheral Blood Smear')}</span></td><td>${LV.escape(r.date)}</td><td><span class="status-pill ${String(r.status).toLowerCase().includes('archive')?'archive':''}">${LV.escape(r.status)}</span></td><td><span class="abnormal-value">${LV.escape(r.abnormal||'—')}</span></td><td><span class="confidence-value">${LV.escape(r.confidence||'—')}</span></td><td><div class="row-actions"><button class="row-btn primary" data-open-report="${LV.escape(key(r))}" type="button">View Report</button></div></td></tr>`).join('');
    const empty=$('#historyEmpty');empty.classList.toggle('hidden',rows.length>0);
    if(!rows.length&&!records.length){empty.querySelector('h3').textContent='No saved scans yet';empty.querySelector('p').textContent='Upload a blood smear image from the workspace and it will appear here.'}
    $$('[data-open-report]').forEach(b=>b.addEventListener('click',()=>openReportFor(b.dataset.openReport)));
  }
  function renderReports(){
    const grid=$('#reportGrid');grid.innerHTML=records.slice(0,6).map(r=>`<article class="report-card"><div class="report-card-head"><div><h3>${LV.escape(r.id)}</h3><p>${LV.escape(r.patientName||r.sample?.patientName||'Patient name not added')} · ${LV.escape(r.date)} · ${LV.escape(r.status)}</p></div><span class="report-badge">${r.scanId?'SAVED':'LOCAL'}</span></div><div class="report-card-preview"><img src="assets/images/microscopy-base.svg" alt="Annotated microscopy report preview"></div><div class="report-meta"><div><span>Abnormal</span><b>${LV.escape(r.abnormal||'—')}</b></div><div><span>Confidence</span><b>${LV.escape(r.confidence||'—')}</b></div></div><div class="report-card-actions"><button class="btn btn-soft" data-open-report="${LV.escape(key(r))}" type="button">Open Report</button><button class="btn btn-outline" data-copy="${LV.escape(r.id)}" type="button">Copy ID</button></div></article>`).join('');
    $$('[data-open-report]',grid).forEach(b=>b.addEventListener('click',()=>openReportFor(b.dataset.openReport)));$$('[data-copy]',grid).forEach(b=>b.addEventListener('click',()=>navigator.clipboard?.writeText(b.dataset.copy).then(()=>LV.toast('Patient ID copied.')).catch(()=>LV.toast('Patient ID: '+b.dataset.copy))));
  }
  async function openReportFor(k){
    const record=records.find(r=>key(r)===k);
    if(record?.scanId){
      try{LV.toast('Loading report…');LV.saveReportSnapshot(await LVScans.getScanSnapshot(record.scanId));location.href='report.html'}
      catch(e){console.error(e);LV.toast(e.message||'Unable to load this report.')}
      return;
    }
    const fallback={sample:{...D.sample,...(record?.sample||{}),patientId:k,patientName:record?.patientName||record?.sample?.patientName||''},stats:D.stats,distribution:D.distribution,cells:D.cells,imageSrc:'assets/images/microscopy-base.svg',sourceLabel:'History Demo'};LV.saveReportSnapshot(fallback);location.href='report.html';
  }
  async function loadRecords(){
    try{
      records=await LVScans.listScans();
    }catch(e){
      console.error('Unable to load scan history:',e);
      LV.toast('Could not load saved scans from the database.');
    }
    renderHistory();if($('.history-tab.active')?.dataset.tab==='reports')renderReports();
  }
  function switchTab(tab){$$('.history-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));$$('.history-view').forEach(v=>v.classList.toggle('active',v.dataset.view===tab));if(tab==='reports')renderReports();location.hash=tab}
  $$('.history-tab').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));$('#search')?.addEventListener('input',renderHistory);$('#statusFilter')?.addEventListener('change',renderHistory);$('#sortFilter')?.addEventListener('change',renderHistory);
  $('#statisticsBtn')?.addEventListener('click',()=>showInfo('Statistics',`<div class="result-grid">${[['Total Cells',D.stats.total.toLocaleString()],['WBCs Detected',D.stats.wbc],['Normal Cells',D.stats.normal.toLocaleString()],['Abnormal Cells',D.stats.abnormal],['AI Confidence',D.stats.confidence+'%'],['Inference Time',D.stats.time]].map(([a,v])=>`<div class="result-kpi"><span>${a}</span><b>${v}</b></div>`).join('')}</div>`));
  $('#settingsBtn')?.addEventListener('click',()=>showInfo('Workspace Settings','Scans and results are saved to your account and analyzed by the AI backend.'));
  $('#helpBtn')?.addEventListener('click',()=>showInfo('Help & Support','Use History to review saved analysis records. Open a report to inspect the microscopy visualization, classification table and segmentation view, then print it to PDF for a portable handoff copy.'));
  function showInfo(t,body){$('#infoTitle').textContent=t;$('#infoBody').innerHTML=body;$('#infoModal').classList.add('open');document.body.classList.add('modal-open')}
  $('#closeInfo')?.addEventListener('click',()=>{$('#infoModal').classList.remove('open');document.body.classList.remove('modal-open')});$('#infoModal')?.addEventListener('click',e=>{if(e.target===e.currentTarget)$('#closeInfo').click()});
  $('#notify')?.addEventListener('click',()=>showInfo('Notifications',D.notifications.map(n=>`<div class="drawer-row"><b>${LV.escape(n.title)}</b><span>${LV.escape(n.text)}</span></div>`).join('')));
  const pbtn=$('#profileBtn'),pm=$('#profileMenu');pbtn?.addEventListener('click',()=>{const o=!pm.classList.contains('open');pm.classList.toggle('open',o);pbtn.setAttribute('aria-expanded',String(o))});document.addEventListener('click',e=>{if(!e.target.closest('.profile'))pm?.classList.remove('open')});
  async function logout() {
  try {
    const { error } = await supabaseClient.auth.signOut();

    if (error) throw error;

    sessionStorage.removeItem('lvDemoUser');
    location.href = 'login.html';

  } catch (error) {
    console.error('Logout error:', error);
    LV.toast('Unable to log out.');
  }
}

$('#logout')?.addEventListener('click', logout);
$('#profileLogout')?.addEventListener('click', logout);

  $('#openSide')?.addEventListener('click',()=>{$('#sidebar').classList.add('open');$('#overlay').classList.add('show')});$('#overlay')?.addEventListener('click',()=>{$('#sidebar').classList.remove('open');$('#overlay').classList.remove('show')});
  async function hydrateUser() {
  try {
    const {
      data: { user },
      error: userError
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      console.error('No authenticated user found.');
      return;
    }

    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('name')
      .eq('id', user.id)
      .single();

    if (profileError) {
      console.error('Unable to load profile:', profileError.message);
      return;
    }

    if (profile?.name) {
      $('#profileName').textContent = profile.name;
      $('#menuName').textContent = profile.name;

      $('.avatar').textContent = profile.name
        .split(/\s+/)
        .map(x => x[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
    }
  } catch (error) {
    console.error('Error loading logged-in user:', error);
  }
}
  const initial = (location.hash || '#history').replace('#', '');

hydrateUser();

switchTab(initial === 'reports' ? 'reports' : 'history');
renderHistory();
loadRecords();
})();