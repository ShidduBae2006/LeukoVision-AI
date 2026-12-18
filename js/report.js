(function(){
  const $=LV.qs,D=window.LVMock;let report=LV.getReportSnapshot();
  if(!report) report={sample:structuredClone(D.sample),stats:structuredClone(D.stats),distribution:structuredClone(D.distribution),cells:structuredClone(D.cells),imageSrc:'assets/images/microscopy-base.svg',sourceLabel:'Demo Sample'};
  function render(){
    const s=report.sample,st=report.stats;
    $('#reviewStatus').textContent=s.reviewStatus||'Ready for review';
    $('#sampleMeta').innerHTML=[['Patient Name',s.patientName],['Patient ID',s.patientId],['Age',s.patientAge],['Gender',s.patientGender],['Sample Type',s.sampleType],['Stain Type',s.stainType||s.stain],['Magnification',s.magnification],['Collection Date',s.collectionDate||s.collected],['Source',s.sourceLabel||s.source],['Review Status',s.reviewStatus||'Ready for review'],['Report Mode','Structured analysis report']].map(([a,b])=>`<div class="meta-item"><span>${LV.escape(a)}</span><b>${LV.escape(b||'—')}</b></div>`).join('');
    $('#summaryGrid').innerHTML=[['Total Cells',st.total.toLocaleString(),''],['WBCs Detected',st.wbc,''],['Normal Cells',st.normal.toLocaleString(),''],['Abnormal Cells',`${st.abnormal} (${st.abnormalPct}%)`,'alert'],['AI Confidence',st.confidence+'%','accent'],['Inference Time',st.time,'']].map(([a,b,c])=>`<div class="summary-item ${c}"><span>${a}</span><b>${b}</b></div>`).join('');
    const src=report.imageSrc||'assets/images/microscopy-base.svg';$('#reportOriginal').src=src;$('#reportAnnotated').src=src;renderOverlay();
    const hasRealMasks=report.cells.some(c=>c.mask_data?.type==='polygon'&&Array.isArray(c.mask_data.points)&&c.mask_data.points.length>=3);
    const realResult=Boolean(report.scanId||report.sourceLabel&&report.sourceLabel!=='Demo Sample'||report.cells.some(c=>c.mask_data));
    const badge=document.querySelector('.report-badge');if(badge)badge.textContent=realResult?'AI ANALYSIS RESULT':'NO ANALYSIS LOADED';
    const note=document.querySelector('.visual-note');if(note)note.textContent=hasRealMasks?'Detection outlines and segmentation polygons are rendered from the backend model response. Class labels and confidence values are model outputs for research review.':(realResult?'The uploaded microscopy image and backend detection/classification results are shown. No segmentation polygon was returned for these detections.':'No analysis result is loaded. Upload an image to generate a real result.');
    const mini=document.querySelector('.mini-note');if(mini)mini.textContent=realResult?'Backend model output':'Visualization';
    $('#distributionRows').innerHTML=report.distribution.map(d=>`<tr><td><strong>${LV.escape(d.name)}</strong></td><td>${d.value}%</td><td><span class="class-chip ${d.cls}">${d.cls==='rose'?'Abnormal':'Detected'}</span></td></tr>`).join('');
    $('#cellRows').innerHTML=report.cells.map(c=>`<tr><td>${c.n}</td><td><strong>${LV.escape(c.type)}</strong></td><td class="${c.status==='Abnormal'?'status-abnormal':'status-normal'}">${c.status}</td><td>${c.confidence}%</td><td>${LV.escape(c.notes||'Provisional model output.')}</td></tr>`).join('');
    $('#segmentationGrid').innerHTML=report.cells.slice(0,6).map(c=>`<div class="seg-item"><div class="seg-visual"><img src="${LV.escape(src)}" alt="Segmentation preview for cell ${c.n}"><span class="seg-ring" style="left:${c.x}%;top:${c.y}%;width:${c.r*2}%;height:${c.r*1.75}%"></span></div><b>Cell ${c.n} · ${LV.escape(c.type)}</b><span>${c.status} · ${c.confidence}% confidence</span></div>`).join('');
    $('#techGrid').innerHTML=[['Pipeline','Upload → Preprocessing → AI Inference → Post-processing → Review'],['Data source',(!report.sourceLabel||report.sourceLabel==='Demo Sample'||report.sourceLabel==='History Demo')?'Not available':report.sourceLabel],['Report dataset','Shared analysis object'],['Report type','Structured analysis report'],['AI models','YOLO detection · SAM2 segmentation · ResNet18 classification'],['Storage','Supabase (scan records and images)'],['Visualization','Detection + mask + label overlays'],['Export','Browser print / Save as PDF or HTML']].map(([a,b])=>`<div class="tech-item"><span>${LV.escape(a)}</span><b>${LV.escape(b)}</b></div>`).join('');
  }
  function renderOverlay(){
    const src=report.imageSrc||'assets/images/microscopy-base.svg';['reportAnnotated'];
    $('#reportDetectionLayer').innerHTML=report.cells.map(c=>`<span class="ellipse ${c.status==='Abnormal'?'abnormal':''}" style="left:${c.x}%;top:${c.y}%;width:${c.r*2.12}%;height:${c.r*1.92}%"></span>`).join('');
    $('#reportMaskLayer').innerHTML=report.cells.map(c=>{
      const pts=c.mask_data?.type==='polygon'?c.mask_data.points:null;
      if(Array.isArray(pts)&&pts.length>=3){
        const points=pts.map(p=>`${Number(p[0])},${Number(p[1])}`).join(' ');
        return `<svg class="real-mask" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="SAM2 segmentation mask for cell ${c.n}"><polygon points="${points}" /></svg>`;
      }
      return `<span class="mask" style="left:${c.x}%;top:${c.y}%;width:${c.r*1.88}%;height:${c.r*1.68}%"></span>`;
    }).join('');
    $('#reportLabelLayer').innerHTML=report.cells.map(c=>`<span class="label ${c.status==='Abnormal'?'abnormal':''}" style="left:${Math.min(96,c.x+c.r*.72)}%;top:${Math.max(5,c.y-c.r*.9)}%">${c.n}</span>`).join('');
  }
  async function getEmbeddedImage(){
    const src=report.imageSrc||'assets/images/microscopy-base.svg';
    if(src.startsWith('data:')) return src;
    try{
      const res=await fetch(src);
      if(!res.ok) throw new Error('image fetch failed');
      const blob=await res.blob();
      const reader=new FileReader();
      return await new Promise(resolve=>{reader.onloadend=()=>resolve(reader.result);reader.readAsDataURL(blob)});
    }catch{return null}
  }
  async function inlineStyles(clone){
    for(const link of Array.from(clone.querySelectorAll('link[rel="stylesheet"]'))){
      try{
        const res=await fetch(link.getAttribute('href'));
        if(!res.ok) continue;
        const style=document.createElement('style');style.textContent=await res.text();link.replaceWith(style);
      }catch{}
    }
  }
  async function reportHtml(){
    const clone=document.documentElement.cloneNode(true);
    clone.querySelector('.report-toolbar')?.remove();
    clone.querySelectorAll('script').forEach(s=>s.remove());
    const embedded=await getEmbeddedImage();
    if(embedded){
      clone.querySelectorAll('#reportOriginal,#reportAnnotated,.seg-visual img').forEach(img=>{img.removeAttribute('id');img.src=embedded});
    }else{
      LV.toast('Could not embed the scan image in the download; the file will keep a temporary image link.');
    }
    await inlineStyles(clone);
    return '<!doctype html>\n'+clone.outerHTML;
  }
  $('#printReport').addEventListener('click',()=>{window.LVScans?.logReport(report.scanId,'pdf');window.print()});
  $('#downloadHtml').addEventListener('click',async()=>{const html=await reportHtml();LV.download(`leukovision-${report.sample.patientId}-report.html`,html,'text/html');LV.toast('Self-contained report HTML downloaded.');window.LVScans?.logReport(report.scanId,'html');});
  render();
})();
