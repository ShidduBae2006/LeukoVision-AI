window.LV={
  qs:(s,p=document)=>p.querySelector(s),
  qsa:(s,p=document)=>Array.from(p.querySelectorAll(s)),
  toast(msg){const el=document.getElementById('toast');if(!el)return;el.textContent=msg;el.classList.add('show');clearTimeout(this._toast);this._toast=setTimeout(()=>el.classList.remove('show'),2600)},
  escape(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))},
  download(name,content,type='text/plain'){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),500)},
  uid(prefix='LV'){return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`},
  saveReportSnapshot(report){
    const payload={...report,generatedAt:new Date().toISOString()};
    try{sessionStorage.setItem('lvCurrentReport',JSON.stringify(payload));sessionStorage.setItem('lvReportLastUpdated',payload.generatedAt)}catch(e){
      const fallback={...payload};delete fallback.imageSrc;try{sessionStorage.setItem('lvCurrentReport',JSON.stringify(fallback))}catch{}
    }
    try{
      const existing=JSON.parse(localStorage.getItem('lvAnalysisHistory')||'[]');
      const row={id:payload.sample.patientId,patientName:payload.sample.patientName||'',sample:{...payload.sample},date:new Date().toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}),status:'Report available',abnormal:`${payload.stats.abnormalPct}%`,confidence:`${payload.stats.confidence}%`,reportId:payload.sample.patientId};
      const filtered=existing.filter(x=>x.id!==row.id);localStorage.setItem('lvAnalysisHistory',JSON.stringify([row,...filtered].slice(0,20)));
    }catch{}
    return payload;
  },
  getReportSnapshot(){
    try{return JSON.parse(sessionStorage.getItem('lvCurrentReport')||'null')}catch{return null}
  }
};
