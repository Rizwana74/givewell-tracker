// ===== Galaxy cursor (canvas) =====
(function(){var cv=document.getElementById("galaxy"),x=cv.getContext("2d"),W,H,dpr=Math.min(devicePixelRatio||1,2),m={x:-999,y:-999,tx:-999,ty:-999,on:0},P=[],S=[],pal=["205,180,219","255,175,204","162,210,255","255,255,255","255,214,165"],reduce=matchMedia("(prefers-reduced-motion:reduce)").matches,last={x:0,y:0};
function size(){W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;x.setTransform(dpr,0,0,dpr,0,0);S=[];for(var i=0;i<130;i++)S.push({x:Math.random()*W,y:Math.random()*H,z:1+Math.floor(Math.random()*3),r:Math.random()*1.4+.5,p:Math.random()*6,c:pal[i%5]})}
size();addEventListener("resize",size);
function spawn(n,burst){for(var i=0;i<n&&P.length<150;i++)P.push({a:Math.random()*6.28,d:8+Math.random()*14,s:(Math.random()*.06+.03)*(Math.random()<.5?-1:1),o:burst?4+Math.random()*3:.35+Math.random()*.4,life:1,r:Math.random()*2.2+1,c:pal[i%5],cx:m.x,cy:m.y})}
function mv(e){var t=e.touches?e.touches[0]:e;m.tx=t.clientX;m.ty=t.clientY;m.on=1;var dx=t.clientX-last.x,dy=t.clientY-last.y;last={x:t.clientX,y:t.clientY};if(!reduce)spawn(1+Math.min(3,Math.hypot(dx,dy)/25|0))}
addEventListener("mousemove",mv);addEventListener("touchmove",mv,{passive:true});addEventListener("click",function(){if(!reduce)spawn(14,1)});
function glow(px,py,r,c,a){var g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,"rgba("+c+","+a+")");g.addColorStop(1,"rgba("+c+",0)");x.fillStyle=g;x.beginPath();x.arc(px,py,r,0,6.283);x.fill()}
var t=0;(function f(){requestAnimationFrame(f);if(document.hidden)return;t+=.016;x.clearRect(0,0,W,H);
  m.x+=(m.tx-m.x)*.12;m.y+=(m.ty-m.y)*.12;var px=(m.x-W/2)/W,py=(m.y-H/2)/H;
  S.forEach(function(s){var sx=s.x-px*s.z*14,sy=s.y-py*s.z*14,a=.35+.35*Math.sin(t*1.2+s.p);glow(sx,sy,s.r*3.2,s.c==="255,255,255"?"183,156,237":s.c,a*.7)});
  if(reduce||!m.on)return;
  var hov=document.querySelector("button:hover,a:hover,.card:hover")?1.4:1;
  glow(m.x,m.y,90*hov,"205,180,219",.22);glow(m.x,m.y,36,"255,175,204",.25);
  for(var i=P.length-1;i>=0;i--){var p=P[i];p.a+=p.s;p.d+=p.o;p.life-=.016;if(p.life<=0){P.splice(i,1);continue}p.cx+=(m.x-p.cx)*.08;p.cy+=(m.y-p.cy)*.08;glow(p.cx+Math.cos(p.a)*p.d,p.cy+Math.sin(p.a)*p.d,p.r*4,p.c==="255,255,255"?"183,156,237":p.c,p.life*.7)}
})()})();
