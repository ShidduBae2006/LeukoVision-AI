(function(){
  const D=structuredClone(window.LVMock), $=LV.qs, $$=LV.qsa;
  const stage=$('#microStage'), wrap=$('#microWrap'), img=$('#microImage');
  const detection=$('#detectionLayer'), maskLayer=$('#maskLayer'), labelLayer=$('#labelLayer'), canvas=$('#maskCanvas');
  let zoom=1,panX=0,panY=0,dragging=false,startX=0,startY=0,startPanX=0,startPanY=0;
  let currentTool='select',selectedCell=1,maskHistory=[];
  const viewerState={original:true,detections:true,masks:true,labels:true,opacity:.52,mode:'normal'};
  const colorMap={green:'#35a65f',purple:'#6d32df',red:'#c53b5a',yellow:'#e0ae2e'};

  function renderCells(){
    const row=$('#cellRow'); if(!row)return; row.innerHTML='';
    D.cells.forEach(c=>{
      const card=document.createElement('button');card.type='button';card.className='cell-card'+(c.n===selectedCell?' selected':'');card.dataset.cell=c.n;
      card.innerHTML=`<span class="cell-thumb"><img src="assets/images/cells/cell-${c.n}.svg" alt="${LV.escape(c.type)} sample cell"><span class="cell-no">${c.n}</span></span><span class="cell-name">${LV.escape(c.type)}</span><span class="cell-conf">Conf. ${c.confidence}%</span><span class="cell-status ${c.status==='Abnormal'?'abnormal':'normal'}">${c.status}</span>`;
      card.addEventListener('click',()=>focusCell(c.n));row.appendChild(card);
    });
    $('#cellCountLabel').textContent=`(Showing ${D.cells.length} of ${D.stats.wbc})`;
  }
  function renderOverlays(){
    const ns='http://www.w3.org/2000/svg';detection.innerHTML='';maskLayer.innerHTML='';labelLayer.innerHTML='';
    D.cells.forEach(c=>{
      const col=colorMap[c.tone]||colorMap.purple;
      const e=document.createElementNS(ns,'ellipse');e.setAttribute('cx',c.x);e.setAttribute('cy',c.y);e.setAttribute('rx',c.r*1.06);e.setAttribute('ry',c.r*.96);e.setAttribute('class',`${c.tone}${c.n===selectedCell?' selected':''}`);e.setAttribute('fill','none');e.setAttribute('stroke',col);e.setAttribute('stroke-width','0.65');e.setAttribute('vector-effect','non-scaling-stroke');detection.appendChild(e);
      const e2=document.createElementNS(ns,'ellipse');e2.setAttribute('cx',c.x);e2.setAttribute('cy',c.y);e2.setAttribute('rx',c.r*.93);e2.setAttribute('ry',c.r*.84);e2.setAttribute('fill',col);e2.setAttribute('fill-opacity','.26');maskLayer.appendChild(e2);
      const gx=Math.min(96,c.x+c.r*.72),gy=Math.max(4,c.y-c.r*.92);const g=document.createElementNS(ns,'g');g.setAttribute('transform',`translate(${gx} ${gy})`);
      const rr=document.createElementNS(ns,'rect');rr.setAttribute('x','-1.25');rr.setAttribute('y','-1.25');rr.setAttribute('width','2.5');rr.setAttribute('height','2.5');rr.setAttribute('rx','.65');rr.setAttribute('fill',col);g.appendChild(rr);
      const t=document.createElementNS(ns,'text');t.setAttribute('x','0');t.setAttribute('y','.08');t.setAttribute('text-anchor','middle');t.setAttribute('dominant-baseline','middle');t.textContent=c.n;g.appendChild(t);labelLayer.appendChild(g);
    });
    setLayerStyles();
  }
  function setLayerStyles(){
    img.style.display=viewerState.original?'block':'none';detection.style.display=viewerState.detections?'block':'none';maskLayer.style.display=viewerState.masks?'block':'none';labelLayer.style.display=viewerState.labels?'block':'none';
    canvas.style.display='block';const op=viewerState.opacity;detection.style.opacity=op;maskLayer.style.opacity=op;labelLayer.style.opacity=op;canvas.style.opacity=viewerState.masks?op:0;
  }
  function updateTransform(){
    stage.style.transform=`translate3d(${panX}px,${panY}px,0) scale(${zoom})`;
    const v=$('#miniViewport');const vw=Math.max(26,Math.min(82,82/zoom));const vh=Math.max(24,Math.min(62,62/zoom));const maxX=92-vw,maxY=72-vh;
    v.style.width=vw+'px';v.style.height=vh+'px';v.style.left=Math.max(3,Math.min(maxX,16-panX/12))+'px';v.style.top=Math.max(3,Math.min(maxY,12-panY/12))+'px';
  }
  function fit(){zoom=1;panX=0;panY=0;updateTransform()}
  function focusCell(n){
    const c=D.cells.find(x=>x.n===n);if(!c)return;selectedCell=n;$$('[data-cell]').forEach(x=>x.classList.toggle('selected',Number(x.dataset.cell)===n));renderOverlays();
    const rect=wrap.getBoundingClientRect(),targetZoom=Math.min(1.75,Math.max(1.25,zoom));zoom=targetZoom;panX=Math.max(-260,Math.min(260,(rect.width/2-(c.x/100)*rect.width)*(zoom-1)));panY=Math.max(-210,Math.min(210,(rect.height/2-(c.y/100)*rect.height)*(zoom-1)));updateTransform();LV.toast(`Cell ${n}: ${c.type} · ${c.status} · ${c.confidence}% confidence`);
  }
  function resizeCanvas(){const r=wrap.getBoundingClientRect();if(!r.width||!r.height)return;const dpr=window.devicePixelRatio||1;const old=document.createElement('canvas');old.width=canvas.width;old.height=canvas.height;old.getContext('2d').drawImage(canvas,0,0);canvas.width=Math.floor(r.width*dpr);canvas.height=Math.floor(r.height*dpr);canvas.style.width=r.width+'px';canvas.style.height=r.height+'px';if(old.width&&old.height)canvas.getContext('2d').drawImage(old,0,0,canvas.width,canvas.height)}
  function saveMaskHistory(){maskHistory.push(canvas.toDataURL('image/png'));if(maskHistory.length>12)maskHistory.shift()}
  function restoreMaskData(url){const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);if(!url)return;const i=new Image();i.onload=()=>ctx.drawImage(i,0,0,canvas.width,canvas.height);i.src=url}
  function undoMask(){if(maskHistory.length<2){canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);return}maskHistory.pop();restoreMaskData(maskHistory[maskHistory.length-1]);LV.toast('Last manual mask action undone.')}
  function clearAllMask(){saveMaskHistory();canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);LV.toast('Manual mask cleared.')}
  function setTool(tool){currentTool=tool;$$('[data-tool]').forEach(x=>x.classList.toggle('active',x.dataset.tool===tool));wrap.classList.toggle('pan-active',tool==='pan');canvas.style.pointerEvents=(tool==='brush'||tool==='erase')?'auto':'none';if(tool==='pan')$('#panSwitch').classList.add('on');else $('#panSwitch').classList.remove('on')}
  function pointerPos(ev){const r=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;return{x:(ev.clientX-r.left)*dpr,y:(ev.clientY-r.top)*dpr}}
  function paint(ev,erase=false){const p=pointerPos(ev),ctx=canvas.getContext('2d'),dpr=window.devicePixelRatio||1;ctx.save();ctx.globalCompositeOperation=erase?'destination-out':'source-over';ctx.fillStyle='rgba(109,50,223,.82)';ctx.beginPath();ctx.arc(p.x,p.y,Number($('#brush').value)*dpr,0,Math.PI*2);ctx.fill();ctx.restore()}
  canvas.addEventListener('pointerdown',e=>{if(!['brush','erase'].includes(currentTool)||!viewerState.masks)return;canvas.setPointerCapture(e.pointerId);saveMaskHistory();paint(e,currentTool==='erase')});
  canvas.addEventListener('pointermove',e=>{if(canvas.hasPointerCapture(e.pointerId))paint(e,currentTool==='erase')});canvas.addEventListener('pointerup',e=>{try{canvas.releasePointerCapture(e.pointerId)}catch{}});

  function renderStats(){
    const s=D.stats;$('#abnormalPct').textContent=s.abnormalPct+'%';$('#summaryConfidence').textContent=`Confidence Score: ${s.confidence}%`;$('#confidenceBar').style.width=s.confidence+'%';
    $('#statTotal').textContent=s.total.toLocaleString();$('#statWbc').textContent=s.wbc;$('#statNormal').textContent=s.normal.toLocaleString();$('#statAbnormal').textContent=s.abnormal;
    $('#ovTotal').textContent=s.total.toLocaleString();$('#ovWbc').textContent=s.wbc;$('#ovAbnormal').textContent=`${s.abnormal} (${s.abnormalPct}%)`;$('#ovConfidence').textContent=s.confidence+'%';$('#ovTime').textContent=s.time;
    const donut=$('#donut');let acc=0;const colors={purple:'#6d32df',blue:'#5c83de',green:'#6bb98e',yellow:'#e7bb48',rose:'#e66d86'};const stops=D.distribution.map(x=>{const start=acc;acc+=x.value;return `${colors[x.cls]} ${start}% ${acc}%`}).join(',');donut.style.background=D.distribution.length?`conic-gradient(${stops})`:'#eeeaf4';
    $('#legend').innerHTML=D.distribution.map(x=>`<div class="legend-item"><span class="legend-left"><i class="dot-lg ${x.cls}"></i>${LV.escape(x.name)}</span><b>${x.value}%</b></div>`).join('');
  }
  function openModal(id){const el=$('#'+id);if(!el)return;el.classList.add('open');document.body.classList.add('modal-open')}
  function closeModal(id){const el=$('#'+id);if(!el)return;el.classList.remove('open');if(!$$('.modal.open').length)document.body.classList.remove('modal-open')}
  $('#closeModal')?.addEventListener('click',()=>closeModal('modal'));
  $$('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)closeModal(m.id)}));
  $$('[data-close]').forEach(b=>b.addEventListener('click',()=>closeModal(b.dataset.close)));

  function buildResults(){
    const body=$('#modalBody');
    body.innerHTML=`<div class="results-tabs">${[['overview','Overview'],['cells','Cells'],['segmentation','Segmentation'],['report','Report']].map(([a,b])=>`<button class="results-tab" data-result-tab="${a}" type="button">${b}</button>`).join('')}</div>
      <section class="results-section active" data-result-section="overview"><div class="result-grid">${[['Total Cells',D.stats.total.toLocaleString()],['WBCs Detected',D.stats.wbc],['Normal Cells',D.stats.normal.toLocaleString()],['Abnormal Cells',`${D.stats.abnormal} (${D.stats.abnormalPct}%)`],['AI Confidence',`${D.stats.confidence}%`],['Inference',D.stats.time]].map(([a,b])=>`<div class="result-kpi"><span>${a}</span><b>${b}</b></div>`).join('')}</div><div class="result-note">Analysis values are shared with the report and history records. They are model outputs for research review and not clinical findings.</div></section>
      <section class="results-section" data-result-section="cells"><div class="table-scroll"><table class="result-table"><thead><tr><th>#</th><th>Cell Type</th><th>Status</th><th>Confidence</th></tr></thead><tbody>${D.cells.map(c=>`<tr><td>${c.n}</td><td>${LV.escape(c.type)}</td><td>${c.status}</td><td>${c.confidence}%</td></tr>`).join('')}</tbody></table></div></section>
      <section class="results-section" data-result-section="segmentation"><div class="seg-preview"><img src="${LV.escape(img.currentSrc||img.src)}" alt="Segmentation preview"><div class="seg-overlay">${D.cells.map(c=>`<span class="seg-box ${c.status==='Abnormal'?'abnormal':''}" style="left:${c.x-c.r}%;top:${c.y-c.r*.9}%;width:${c.r*2}%;height:${c.r*1.8}%"></span>`).join('')}</div></div><div class="result-note">Boxes mark the detected cells for review. Detailed segmentation outlines appear in the workspace and report.</div></section>
      <section class="results-section" data-result-section="report"><div class="report-summary-card"><div><b>Patient-ready report view</b><span>Includes microscopy visualization, classification, segmentation, statistics and cell-level details.</span></div><button class="btn btn-primary report-open" id="modalReport" type="button">Open Report</button></div></section>`;
    $$('[data-result-tab]',body).forEach(b=>b.addEventListener('click',()=>{const tab=b.dataset.resultTab;$$('[data-result-tab]',body).forEach(x=>x.classList.toggle('active',x===b));$$('[data-result-section]',body).forEach(x=>x.classList.toggle('active',x.dataset.resultSection===tab))}));
    $('#modalReport')?.addEventListener('click',openReport);
  }
  function buildSnapshot(){
    return {sample:structuredClone(D.sample),stats:structuredClone(D.stats),distribution:structuredClone(D.distribution),cells:structuredClone(D.cells),imageSrc:img.currentSrc||img.src,sourceLabel:D.sample.source||'Demo Sample',scanId:(()=>{try{return sessionStorage.getItem('lvCurrentScanId')}catch{return null}})()};
  }
  function openReport(){LV.saveReportSnapshot(buildSnapshot());location.href='report.html'}
  $('#details')?.addEventListener('click',()=>{buildResults();openModal('modal')});$('#report')?.addEventListener('click',openReport);

  function openUpload(){openModal('uploadModal')}
  function setSampleMeta(){
    // Restore the last entered patient details (saved by frontend-panels.js) into the sample object.
    try {
      const saved = JSON.parse(localStorage.getItem('lvSampleDraft') || 'null');
      if (saved && (saved.patientId || saved.patientName)) Object.assign(D.sample, saved);
    } catch {}
    $('#currentPatientName').textContent = D.sample.patientName || '—';
    $('#currentPatientId').textContent = D.sample.patientId || '—';
    $('#currentSampleType').textContent = D.sample.sampleType || '—';
    $('#currentStain').textContent = D.sample.stainType || D.sample.stain || '—';
    $('#currentMagnification').textContent = D.sample.magnification || '—';
  }
  function getSampleDraft() {
    const val = id => ($('#' + id)?.value || '').trim();
    const stainType = val('stainType') || 'Wright-Giemsa';
    const collectionDate = val('collectionDate');
    return {
      patientId: val('patientId'),
      patientName: val('patientName'),
      patientAge: val('patientAge'),
      patientGender: val('patientGender'),
      collectionDate,
      sampleType: val('sampleType') || 'Peripheral Blood Smear',
      stainType,
      magnification: val('magnification') || '40x',
      // legacy aliases still used by the report / history code
      stain: stainType,
      collected: collectionDate,
      reviewStatus: 'Ready for review'
    };
  }

  let busy = false;

  // Demo sample: saves/updates the patient only. No image exists, so no scan row is created.
  async function useDemoSample() {
    const sample = getSampleDraft();
    if (!sample.patientId || !sample.patientName) {
      LV.toast('Enter the Patient ID and Patient Name first.');
      return;
    }
    if (busy) return;
    busy = true;
    try {
      await LVScans.savePatient(sample);
      Object.assign(D.sample, sample, { source: 'Demo Sample' });
      try { sessionStorage.removeItem('lvUploadedImage'); sessionStorage.removeItem('lvCurrentScanId'); } catch {}
      img.removeAttribute('src');
      $('#miniImage').removeAttribute('src');
      setSampleMeta();
      closeModal('uploadModal');
      runPipeline('Demo sample loaded');
    } catch (error) {
      console.error(error);
      LV.toast(error.message || 'Unable to save patient information.');
    } finally {
      busy = false;
    }
  }

  // Shrinks the preview/report image so it fits in sessionStorage (about 5 MB limit).
  // Only the on-screen copy is recompressed; the original file is still what the AI backend receives.
  const compressDataUrl = (dataUrl, maxSide = 1280, quality = 0.8) => new Promise(resolve => {
    const im = new Image();
    im.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * scale);
      c.height = Math.round(im.naturalHeight * scale);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      try { resolve(c.toDataURL('image/jpeg', quality)); } catch { resolve(dataUrl); }
    };
    im.onerror = () => resolve(dataUrl);
    im.src = dataUrl;
  });

  const readAsDataURL = file => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Unable to read the selected image.'));
    r.readAsDataURL(file);
  });

  // Upload flow: patient -> Storage -> scans row -> (AI hook) -> viewer
  async function loadFile(file) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      LV.toast('Please choose a PNG, JPG or WebP image.');
      return;
    }
    const sample = getSampleDraft();
    if (!sample.patientId || !sample.patientName) {
      LV.toast('Enter the Patient ID and Patient Name first.');
      return;
    }
    if (busy) return;
    busy = true;
    try {
      LV.toast('Uploading image…');
      const patient = await LVScans.savePatient(sample);
      const scan = await LVScans.createScan(file, sample, patient);
      try { sessionStorage.setItem('lvCurrentScanId', scan.scan_id); } catch {}
      const dataUrl = await compressDataUrl(await readAsDataURL(file));

      img.src = dataUrl;
      $('#miniImage').src = dataUrl;
      try {
        sessionStorage.setItem('lvUploadedImage', dataUrl);
      } catch {
        LV.toast('Image preview is available, but it may not be included in the saved report because browser storage is full.');
      }
      Object.assign(D.sample, sample, { source: file.name });
      setSampleMeta();
      closeModal('uploadModal');

      // AI/ML hook (see js/analysis.js). Returns null until the model is integrated.
      try {
        const view = await LVAnalysis.analyze({ scan, file, sample });
        if (view) {
          LVAnalysis.applyView(D, view);
          LVAnalysis.applyView(window.LVMock, view);
        }
      } catch (aiError) {
        LV.toast(aiError.message);
      }
      runPipeline(`Uploaded: ${file.name}`);
    } catch (error) {
      console.error(error);
      LV.toast(error.message || 'Unable to upload and save scan.');
    } finally {
      busy = false;
    }
  }
  function updateSteps(active){$$('.prog').forEach(p=>{const n=Number(p.dataset.step);p.classList.toggle('current',n===active);p.classList.toggle('done',n<active);const small=p.querySelector('small');small.textContent=n<active?'Completed':n===active?'In Progress':'Pending'})}
  function runPipeline(label){
    const loader=$('#viewerLoader'),bar=$('#loaderBar'),title=$('#loaderTitle'),sub=$('#loaderSub');loader.classList.add('show');let i=0;const steps=[['Upload Image','Receiving sample preview…',18],['Preprocessing','Preparing the image for analysis…',39],['AI Inference','Running AI inference…',63],['Post-processing','Preparing overlays, classification and statistics…',84],['Review & Results','Finalizing patient-ready report data…',100]];
    function tick(){const [a,b,p]=steps[i];updateSteps(i+1);title.textContent=a;sub.textContent=b;bar.style.width=p+'%';if(i<steps.length-1){i++;setTimeout(tick,520)}else setTimeout(()=>{loader.classList.remove('show');renderCells();renderOverlays();renderStats();fit();LV.toast(label+' — analysis ready for review.');},420)}tick();
  }
  function drawer(title,html){$('#drawerTitle').textContent=title;$('#drawerBody').innerHTML=html;openModal('drawerModal')}
  function openHistory(){location.href='history.html#history'}
  function openReports(){location.href='history.html#reports'}

  $$('[data-action]').forEach(b=>b.addEventListener('click',()=>{
    const a=b.dataset.action;
    if(a==='new-analysis'){openUpload();return}
    if(a==='workspace'){document.getElementById('workspace').scrollIntoView({behavior:'smooth',block:'start'});return}
    if(a==='history'){openHistory();return}
    if(a==='reports'){openReports();return}
    if(a==='statistics'){drawer('Statistics',`<div class="result-grid">${[['Total Cells',D.stats.total.toLocaleString()],['WBCs',D.stats.wbc],['Normal',D.stats.normal.toLocaleString()],['Abnormal',D.stats.abnormal],['Confidence',D.stats.confidence+'%'],['Inference',D.stats.time]].map(([a,v])=>`<div class="result-kpi"><span>${a}</span><b>${v}</b></div>`).join('')}</div><div class="result-note">These values are the same ones used by the dashboard, report and history records.</div>`);return}
    if(a==='settings'){drawer('Workspace Settings',`<div class="drawer-list"><div class="drawer-row"><b>Viewer defaults</b><span>Fit view · Overlay opacity 52% · Pan mode available.</span></div><div class="drawer-row"><b>Integration mode</b><span>Scans are saved to your account and analyzed by the AI backend.</span></div></div>`);return}
    if(a==='help'){drawer('Help & Support',`<div class="drawer-list"><div class="drawer-row"><b>Viewer controls</b><span>Use zoom, pan, color mode and layer toggles to inspect the sample.</span></div><div class="drawer-row"><b>Manual segmentation</b><span>Brush and erase allow local manual markup. These strokes are not model output.</span></div></div>`);return}
    if(a==='profile'){drawer('Profile',`<div class="drawer-row"><b>${LV.escape($('#profileName').textContent)}</b><span>Signed-in user · Hematologist profile.</span></div>`);return}
  }));
  $('#notify')?.addEventListener('click',()=>drawer('Notifications',`<div class="drawer-list">${D.notifications.map(n=>`<div class="drawer-row"><b>${LV.escape(n.title)}</b><span>${LV.escape(n.text)}</span></div>`).join('')}</div>`));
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
      .select('name, email, role')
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
  function initControls(){
    $('#zoomIn').addEventListener('click',()=>{zoom=Math.min(2.8,zoom+.15);updateTransform()});$('#zoomOut').addEventListener('click',()=>{zoom=Math.max(.65,zoom-.15);updateTransform()});$('#fit').addEventListener('click',()=>{fit();LV.toast('Viewer fitted to workspace.')});$('#reset').addEventListener('click',()=>{fit();clearAllMask();LV.toast('Viewer reset.')});
    $('#panSwitch').addEventListener('click',e=>setTool(e.currentTarget.classList.contains('on')?'select':'pan'));
    $('#brush').addEventListener('input',e=>$('#brushValue').textContent=e.target.value+'px');$('#opacity').addEventListener('input',e=>{viewerState.opacity=Number(e.target.value)/100;$('#opacityValue').textContent=e.target.value+'%';setLayerStyles()});
    [['original','original'],['detections','detections'],['masks','masks'],['labels','labels']].forEach(([id,key])=>$('#'+id).addEventListener('change',e=>{viewerState[key]=e.target.checked;setLayerStyles();LV.toast(`${id[0].toUpperCase()+id.slice(1)} ${e.target.checked?'enabled':'disabled'}.`)}));
    $$('.mode[data-mode]').forEach(b=>b.addEventListener('click',()=>{viewerState.mode=b.dataset.mode;$$('.mode[data-mode]').forEach(x=>x.classList.remove('active'));b.classList.add('active');img.classList.remove('soft','mono');if(viewerState.mode==='soft')img.classList.add('soft');if(viewerState.mode==='mono')img.classList.add('mono')}));
    $$('[data-tool]').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));$('#clearMask').addEventListener('click',undoMask);$('#deleteMask').addEventListener('click',clearAllMask);
    $('#openUpload').addEventListener('click',openUpload);$('#chooseFile').addEventListener('click',()=>$('#fileInput').click());$('#fileInput').addEventListener('change',e=>{const file=e.target.files?.[0];if(file)loadFile(file);e.target.value=''});$('#useDemo').disabled=true; $('#useDemo').title='Not available';
    $('#prev').addEventListener('click',()=>$('#cellRow').scrollBy({left:-270,behavior:'smooth'}));$('#next').addEventListener('click',()=>$('#cellRow').scrollBy({left:270,behavior:'smooth'}));
    wrap.addEventListener('pointerdown',e=>{if(currentTool!=='pan'||e.target===canvas)return;dragging=true;startX=e.clientX;startY=e.clientY;startPanX=panX;startPanY=panY;wrap.classList.add('dragging')});window.addEventListener('pointermove',e=>{if(dragging){panX=startPanX+e.clientX-startX;panY=startPanY+e.clientY-startY;updateTransform()}});window.addEventListener('pointerup',()=>{dragging=false;wrap.classList.remove('dragging')});window.addEventListener('resize',()=>{resizeCanvas();updateTransform()});
  }
  async function init(){
    await hydrateUser();setSampleMeta();renderStats();renderCells();renderOverlays();resizeCanvas();fit();setTool('select');maskHistory=[canvas.toDataURL('image/png')];
  }
  initControls();init();
})();
