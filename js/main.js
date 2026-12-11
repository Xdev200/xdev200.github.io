(function(){
  var d=document, root=d.documentElement;
  var yr=d.getElementById('yr'); if(yr) yr.textContent=new Date().getFullYear();
  var top=d.getElementById('top-bar'), tg=d.querySelector('.nav-toggle'), nav=d.getElementById('primary-nav');
  if(top){var onS=function(){top.classList.toggle('scrolled',window.scrollY>24)};onS();window.addEventListener('scroll',onS,{passive:true});}
  if(tg&&nav){
    tg.addEventListener('click',function(){var o=nav.classList.toggle('open');tg.setAttribute('aria-expanded',o);});
    nav.addEventListener('click',function(e){if(e.target.tagName==='A'){nav.classList.remove('open');tg.setAttribute('aria-expanded','false');}});
  }
  if(nav&&'IntersectionObserver' in window){
    var links=[].slice.call(nav.querySelectorAll('a')), map={};
    links.forEach(function(a){map[a.getAttribute('href').slice(1)]=a;});
    var so=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting&&map[e.target.id]){links.forEach(function(l){l.classList.remove('is-active')});map[e.target.id].classList.add('is-active');}});},{rootMargin:'-45% 0px -50% 0px'});
    Object.keys(map).forEach(function(id){var s=d.getElementById(id);if(s)so.observe(s);});
  }
  if(!('IntersectionObserver' in window)||/[?&]noreveal/.test(location.search)) return;
  root.classList.add('js');
  var els=d.querySelectorAll('.card,.points li,.stats div,.timeline>li,.skill,.looking,.edu>div');
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{rootMargin:'0px 0px -8% 0px'});
  els.forEach(function(el){el.classList.add('rv');io.observe(el);});
})();
