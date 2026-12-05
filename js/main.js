(function(){
  var d=document, root=d.documentElement;
  var yr=d.getElementById('yr'); if(yr) yr.textContent=new Date().getFullYear();
  if(!('IntersectionObserver' in window)||/[?&]noreveal/.test(location.search)) return;
  root.classList.add('js');
  var els=d.querySelectorAll('.card,.points li,.stats div,.timeline>li,.skill,.looking,.edu>div');
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{rootMargin:'0px 0px -8% 0px'});
  els.forEach(function(el){el.classList.add('rv');io.observe(el);});
})();
