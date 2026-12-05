/* xdev200 pendulum hero. Original implementation (Canvas 2D + CSS clip-path).
 * Idea: a tile swings on a cord from above the viewport. The cord is a dividing
 * line: left of it shows the question, right of it shows the answer, so the cord
 * "wipes" between them as it swings. The tile can be dragged and flung.
 * Respects prefers-reduced-motion (static answer, no animation). */
(function(){
  'use strict';
  var root=document.getElementById('top');
  if(!root) return;

  var QUESTIONS=['Need a vibe coder?','Need an AI-\u2060native engineer?','Need an app shipped end to end?','Need a sharp React frontend?'];
  var PERIOD=3.6;          // seconds per full swing cycle
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

  var lineQ=root.querySelector('.pd-q'), lineA=root.querySelector('.pd-a');
  var spanQ=root.querySelector('[data-q]'), spanA=root.querySelector('[data-a]');
  var canvas=root.querySelector('.pd-canvas'), grab=root.querySelector('.pd-grab');
  var shadow=root.querySelector('.pd-shadow'), foot=root.querySelector('.pd-foot');
  var wipe=root.querySelector('.pd-wipe');
  var ctx=canvas.getContext&&canvas.getContext('2d');

  var W=0,H=0,dpr=1,small=false;
  var K={x:0,y:0};         // cord anchor (above the viewport)
  var size=100;            // tile size in px
  var L=0, amp=0.5;        // cord length to tile centre, swing amplitude (rad)
  var box=null, qi=0;
  var phase=Math.PI/2;     // start at the right extreme (question visible)
  var off=0, offV=0;       // drag offset + its spring velocity
  var theta=0, prevTheta=0, vel=0, prevVelSign=0;
  var drag=null, samples=[];
  var visible=true, raf=0, last=0, ready=false;

  function measure(){
    var r=root.getBoundingClientRect(), t0=spanQ.textContent;
    var l=1e9,rr=-1e9,t=1e9,b=-1e9;
    function add(el){var g=document.createRange();g.selectNodeContents(el);var x=g.getBoundingClientRect();
      l=Math.min(l,x.left-r.left);rr=Math.max(rr,x.right-r.left);t=Math.min(t,x.top-r.top);b=Math.max(b,x.bottom-r.top);}
    QUESTIONS.forEach(function(q){spanQ.textContent=q;add(spanQ);});
    spanQ.textContent=t0; add(spanA);
    box={l:l,r:rr,t:t,b:b};
  }
  function tileSize(){return Math.min(small?Math.min(.18*W,76):Math.min(Math.max(.075*W,84),136),.15*H);}

  function layout(){
    W=root.clientWidth;H=root.clientHeight;small=W<700;
    dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    var shrink=1; root.style.setProperty('--shrink',1);
    K.x=W/2;K.y=-H*(small?2:1.1);
    for(var i=0;i<6;i++){
      measure(); size=tileSize();
      var n=box.b+1.05*size-K.y;
      var need=Math.atan((Math.max(W/2-box.l,box.r-W/2)+(small?12:26))/(box.t-K.y));
      var cap=Math.asin(Math.min(.98,(W/2-size*(small?.5:.75))/n));
      var fy=foot?foot.getBoundingClientRect().top-root.getBoundingClientRect().top-10:H-10;
      var bottom=box.b+1.75*size;
      if(need<=cap&&bottom<=fy) break;
      var f1=need>cap?Math.tan(cap)/Math.tan(need):1;
      var f2=bottom>fy?Math.max(.5,(fy-1.75*size-box.t)/Math.max(1,box.b-box.t)):1;
      shrink=Math.max(.5,shrink*Math.max(.6,Math.min(f1,f2))*.99);
      root.style.setProperty('--shrink',shrink);
      if(shrink<=.5){measure();break;}
    }
    L=box.b+1.05*size-K.y;
    amp=Math.atan((Math.max(W/2-box.l,box.r-W/2)+(small?12:26))/(box.t-K.y));
    amp=Math.min(amp,Math.asin(Math.min(.98,(W/2-size*(small?.5:.75))/L)));
    ready=true;
  }

  // keep the half of the viewport on one side of the cord line
  function halfPlane(dx,dy,flip){
    var pts=[[0,0],[W,0],[W,H],[0,H]],out=[];
    function f(p){return (dx*(p[1]-K.y)-dy*(p[0]-K.x))*(flip?-1:1);}
    for(var i=0;i<4;i++){
      var a=pts[i],b=pts[(i+1)%4],fa=f(a),fb=f(b);
      if(fa>=0) out.push(a);
      if((fa>=0)!==(fb>=0)){var t=fa/(fa-fb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
    }
    if(!out.length) return 'polygon(0 0,0 0,0 0)';
    return 'polygon('+out.map(function(p){return p[0].toFixed(1)+'px '+p[1].toFixed(1)+'px';}).join(',')+')';
  }

  function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}

  function drawBob(cx,cy,ang,vx){
    var s=size, c=ctx;
    c.save();
    c.translate(cx,cy);c.rotate(ang);
    c.scale(Math.cos(.35*ang+vx*.0004)||1,1);   // slight turn for depth
    var x=-s/2,y=-s/2,r=s*.26;
    // body
    c.shadowColor='rgba(0,0,0,.45)';c.shadowBlur=s*.28;c.shadowOffsetY=s*.12;
    c.fillStyle='#0d1640';rr(c,x,y,s,s,r);c.fill();
    c.shadowColor='transparent';
    // bevel rim
    c.lineWidth=Math.max(2,s*.035);
    var rim=c.createLinearGradient(x,y,x+s,y+s);
    rim.addColorStop(0,'rgba(242,245,255,.7)');rim.addColorStop(.5,'rgba(47,91,255,.28)');rim.addColorStop(1,'rgba(0,0,0,.55)');
    c.strokeStyle=rim;rr(c,x+c.lineWidth/2,y+c.lineWidth/2,s-c.lineWidth,s-c.lineWidth,r);c.stroke();
    // clearcoat gloss
    c.save();rr(c,x,y,s,s,r);c.clip();
    var gl=c.createLinearGradient(x,y,x,y+s*.55);
    gl.addColorStop(0,'rgba(242,245,255,.28)');gl.addColorStop(1,'rgba(242,245,255,0)');
    c.fillStyle=gl;c.beginPath();c.ellipse(0,y+s*.02,s*.62,s*.46,0,0,Math.PI*2);c.fill();
    c.restore();
    // mark
    c.fillStyle='#f2f5ff';c.textAlign='center';c.textBaseline='middle';
    c.font='900 '+Math.round(s*.46)+'px Archivo,system-ui,sans-serif';
    c.shadowColor='rgba(0,0,0,.45)';c.shadowBlur=s*.06;c.shadowOffsetY=s*.02;
    c.fillText('xd',0,s*.03);c.shadowColor='transparent';
    // eyelet (cord color)
    c.lineWidth=Math.max(2,s*.045);c.strokeStyle='#000000';
    c.beginPath();c.arc(0,y-s*.01,s*.07,0,Math.PI*2);c.stroke();
    c.restore();
  }

  function render(){
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,W,H);
    var cx=K.x+Math.sin(theta)*L, cy=K.y+Math.cos(theta)*L;
    // eyelet = tile centre moved up along the tile's own axis
    var r=size*.51, ex=cx+r*Math.sin(theta), ey=cy-r*Math.cos(theta);
    // cord is the straight line from the anchor through the eyelet
    var ax=K.x, ay=K.y;
    var dx=ex-ax, dy=ey-ay, len=Math.hypot(dx,dy)||1; dx/=len; dy/=len;
    if(!root.classList.contains('pd-still')){
      var qClip=halfPlane(dx,dy,false);
      lineQ.style.clipPath=qClip;
      lineA.style.clipPath=halfPlane(dx,dy,true);
      if(wipe) wipe.style.clipPath=qClip;
    }
    // cord — software demo derives this as tile (#0d1640) offsetHSL(0,0,-0.2) = #000000
    ctx.lineCap='round';ctx.strokeStyle='#000000';ctx.lineWidth=2.4;
    ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(ex,ey);ctx.stroke();
    drawBob(cx,cy,theta,vel*L);
    // shadow + drag handle follow the tile
    shadow.style.width=shadow.style.height=(size*1.1)+'px';
    shadow.style.transform='translate('+(cx-size*.55+size*.12)+'px,'+(cy-size*.55+size*.2)+'px) rotate('+theta+'rad)';
    grab.style.width=grab.style.height=(size*1.3)+'px';
    grab.style.transform='translate('+(cx-size*.65)+'px,'+(cy-size*.65)+'px)';
  }

  function step(now){
    raf=0;
    if(!visible||document.hidden) return;
    var dt=Math.min(.033,(now-last)/1000);last=now;
    phase+=2*Math.PI*dt/PERIOD;
    var base=Math.sin(phase)*amp;
    if(drag){ off=drag.theta-base; offV=0; }
    else { offV+=(-7*off-1.1*offV)*dt; off+=offV*dt; }
    prevTheta=theta;
    theta=Math.max(-1.2,Math.min(1.2,base+off));
    vel=(theta-prevTheta)/Math.max(1e-4,dt);
    // swap the hidden question when the swing turns at the left extreme
    var sgn=Math.sign(vel);
    if(sgn>0&&prevVelSign<0&&theta<-.5*amp&&!drag){qi=(qi+1)%QUESTIONS.length;spanQ.textContent=QUESTIONS[qi];}
    if(sgn) prevVelSign=sgn;
    render();
    raf=requestAnimationFrame(step);
  }
  function start(){ if(!reduce&&!raf&&ready){last=performance.now();raf=requestAnimationFrame(step);} }

  // drag + fling
  function pt(e){var r=root.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
  grab.addEventListener('pointerdown',function(e){drag={theta:theta};samples=[];try{grab.setPointerCapture(e.pointerId);}catch(_){}
    var hint=root.querySelector('.pd-hint'); if(hint) hint.style.opacity=0;});
  grab.addEventListener('pointermove',function(e){if(!drag)return;var p=pt(e);
    drag.theta=Math.max(-1.2,Math.min(1.2,Math.atan2(p.x-K.x,p.y-K.y)));
    samples.push({t:performance.now(),a:drag.theta});if(samples.length>6)samples.shift();});
  function release(){if(!drag)return;
    var v=0;if(samples.length>1){var a=samples[0],b=samples[samples.length-1];v=(b.a-a.a)/Math.max(.016,(b.t-a.t)/1000);}
    drag=null;offV=Math.max(-6,Math.min(6,v));}
  grab.addEventListener('pointerup',release);grab.addEventListener('pointercancel',release);

  // lifecycle
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(es){visible=es[0].isIntersecting;if(visible)start();}).observe(root);
  }
  document.addEventListener('visibilitychange',function(){if(!document.hidden)start();});
  var rt=0;
  function relayout(){layout();if(reduce||!ctx){theta=0;if(ctx)render();}}
  if('ResizeObserver' in window){new ResizeObserver(function(){clearTimeout(rt);rt=setTimeout(relayout,60);}).observe(root);}
  else window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(relayout,60);});

  function boot(){
    if(!ctx){root.classList.add('pd-still');return;}
    layout();
    if(reduce){
      // static: answer only, tile hangs still at rest. No animation.
      root.classList.add('pd-still');
      theta=0;lineA.style.clipPath='';render();
      return;
    }
    start();
  }
  if(document.fonts&&document.fonts.ready){document.fonts.ready.then(function(){boot();});}
  else boot();
})();
