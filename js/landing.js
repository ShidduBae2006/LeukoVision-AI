(function(){
 const menu=LV.qs('#mobileMenu'),nav=LV.qs('#navLinks');
 menu?.addEventListener('click',()=>nav.classList.toggle('open'));
 LV.qsa('#navLinks a[href^="#"]').forEach(a=>a.addEventListener('click',()=>nav.classList.remove('open')));
 const links=LV.qsa('.nav-links a[href^="#"]');
 const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(!e.isIntersecting)return;links.forEach(l=>l.classList.toggle('active',l.getAttribute('href')===`#${e.target.id}`))}),{rootMargin:'-35% 0px -55% 0px'});
 LV.qsa('main section[id]').forEach(s=>obs.observe(s));
})();
