/* Aussenhaut fuer die eigenen Modelle: eine Zeichnung je Flugzeug mit Tarnung, Blechstoessen, Rudern, Hoheitszeichen, Nummern und Gebrauchsspuren.
   Aufteilung der Flaeche (2048 x 2048): oben die Draufsicht einer Haelfte, darunter die linke und die rechte Seite.
   Laengs: S Punkte je Flugzeuglaenge, t=-.06 liegt am linken Rand. */
import * as T from './vendor/three.min.js';
const S=1796,W=2048,TOP=0,SIDE=[880,1464],YT=.215,HS=580;
export const px=t=>(Math.max(-.06,Math.min(1.08,t))+.06)*S;
/* Flaechen nach ihrer Richtung auf die drei Felder legen. p: Eckpunkte in m, L: Laenge */
export function project(p,L){const u=[];for(let i=0;i<p.length;i+=9){const a=[p[i+3]-p[i],p[i+4]-p[i+1],p[i+5]-p[i+2]],b=[p[i+6]-p[i],p[i+7]-p[i+1],p[i+8]-p[i+2]],nx=a[1]*b[2]-a[2]*b[1],ny=a[2]*b[0]-a[0]*b[2],nz=a[0]*b[1]-a[1]*b[0],l=Math.hypot(nx,ny,nz)||1;
    const top=Math.abs(ny)/l>.52||Math.abs(ny)>Math.abs(nx)*1.05,sd=nx>0?0:1;for(let j=0;j<9;j+=3){const x=p[i+j]/L,y=p[i+j+1]/L,t=.5-p[i+j+2]/L;u.push(px(t)/W,1-(top?Math.min(870,TOP+4+Math.abs(x)*S):SIDE[sd]+Math.max(2,Math.min(HS-2,(YT-y)*S)))/W)}}return u}
const lerp=(sec,x,i)=>{for(let k=0;k<sec.length-1;k++)if(x<=sec[k+1][0]){const a=sec[k],b=sec[k+1],q=Math.max(0,(x-a[0])/((b[0]-a[0])||1));return a[i]+(b[i]-a[i])*q}return sec[sec.length-1][i]};
const at=(st,t,i)=>{for(let k=0;k<st.length-1;k++)if(t<=st[k+1][0]){const a=st[k],b=st[k+1],q=Math.max(0,(t-a[0])/((b[0]-a[0])||1));return(a[i]||0)+((b[i]||0)-(a[i]||0))*q}return 0};
/* Hoheitszeichen, vereinfacht */
function star(g,x,y,r,c,rot=-Math.PI/2){g.fillStyle=c;g.beginPath();for(let i=0;i<10;i++){const a=rot+i*Math.PI/5,q=i%2?r*.39:r;g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}g.closePath();g.fill()}
function mark(g,nat,x,y,r,flip=1){const D=(c,q)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r*q,0,7);g.fill()};g.save();
  switch(nat){case'usa':g.fillStyle='#e9ecee';g.fillRect(x-r*1.9,y-r*.42,r*3.8,r*.84);g.fillStyle='#a5352f';g.fillRect(x-r*1.9,y-r*.12,r*3.8,r*.24);g.lineWidth=r*.12;g.strokeStyle='#1f2f4d';g.strokeRect(x-r*1.9,y-r*.42,r*3.8,r*.84);D('#1f2f4d',1);star(g,x,y,r*.95,'#e9ecee');break;
    case'ussr':star(g,x,y,r*1.3,'#e9ecee');star(g,x,y,r*1.12,'#b3231d');break;
    case'china':g.fillStyle='#b3231d';g.fillRect(x-r*1.9,y-r*.34,r*3.8,r*.68);g.fillStyle='#e8c23c';g.fillRect(x-r*1.9,y-r*.1,r*3.8,r*.2);star(g,x,y,r*1.28,'#e8c23c');star(g,x,y,r*1.12,'#b3231d');break;
    case'germany':for(const[c,q]of[['#e9ecee',1],['#14171a',.8]]){g.fillStyle=c;for(let i=0;i<4;i++){g.save();g.translate(x,y);g.rotate(i*Math.PI/2);g.beginPath();g.moveTo(-r*.2*q,0);g.lineTo(-r*.52*q,-r*1.15*(.12+.88*q));g.lineTo(r*.52*q,-r*1.15*(.12+.88*q));g.lineTo(r*.2*q,0);g.fill();g.restore()}}break;
    case'britain':D('#22345f',1);D('#e9ecee',.68);D('#b3231d',.36);break;case'france':D('#b3231d',1);D('#e9ecee',.68);D('#22345f',.36);break;
    case'italy':D('#2f7d46',1);D('#e9ecee',.68);D('#b3231d',.36);break;case'japan':D('#e9ecee',1.08);D('#b3231d',.96);break;
    case'sweden':D('#e6c33a',1);D('#2a5a94',.86);g.fillStyle='#e6c33a';for(const[a,b]of[[0,-.34],[-.36,.24],[.36,.24]]){g.fillRect(x+(a-.17)*r,y+(b-.02)*r,r*.34,r*.18);for(const k of[-.14,0,.14])g.fillRect(x+(a+k-.03)*r,y+(b-.2)*r,r*.06,r*.2)}break;
    case'israel':D('#e9ecee',1);g.strokeStyle='#2b55a5';g.lineWidth=r*.14;for(const k of[-1,1]){g.beginPath();for(let i=0;i<4;i++){const a=k*Math.PI/2+i*2.0944;g.lineTo(x+Math.cos(a)*r*.7,y+Math.sin(a)*r*.7)}g.stroke()}break;
    default:D('#e9ecee',1);D('#5a6670',.8)}g.restore()}
/* s: Bauplan aus models.js, C: Farben [Grund, zweite, Bauch, ...] */
export function paintSkin({s,L,hs,C,hard,metal,nat,seed,num,size}){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');g.scale(size/W,size/W);let r=seed%99991+17;const R=()=>(r=r*16807%2147483647)/2147483647,yS=(y,k)=>SIDE[k]+(YT-y)*S,wl=x=>TOP+4+x*S;
  g.fillStyle=C[0];g.fillRect(0,0,W,W);
  /* Tarnung: Flecken laufen von der Draufsicht in die Seiten */
  const cols=[C[1],...C.slice(3)],n=metal?0:C.length>3?22:9;
  const blob=(x,y,rx,ry)=>{const m=hard?5:13,P=[];for(let i=0;i<m;i++){const a=i/m*6.283,d=hard?.6+R()*.8:.72+R()*.5;P.push([x+Math.cos(a)*rx*d,y+Math.sin(a)*ry*d])}g.beginPath();if(hard)P.forEach(p=>g.lineTo(...p));else{for(let i=0;i<m;i++){const a=P[i],b=P[(i+1)%m];if(!i)g.moveTo((a[0]+P[m-1][0])/2,(a[1]+P[m-1][1])/2);g.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2)}}g.closePath();g.fill()};
  for(const [y0,h]of[[0,872],[SIDE[0],HS],[SIDE[1],HS]]){g.save();g.beginPath();g.rect(0,y0,W,h);g.clip();const r0=r;r=seed%99991+17;for(let i=0;i<n;i++){g.fillStyle=cols[i%cols.length];const x=(i+R())/n*W,q=70+R()*110;if(!y0){blob(x,R()*640,q*1.25,q*1.2)}else blob(x,y0+HS*(.25+R()*.55),q*1.1,q*(1.1+R()*.8))}r=r0;g.restore()}
  /* heller Bauch an den Seiten, nur bei hellen Unterseiten */
  for(const k of[0,1]){const q=g.createLinearGradient(0,yS(-.012,k),0,yS(-.036,k));q.addColorStop(0,C[2]+'00');q.addColorStop(1,C[2]);g.fillStyle=q;g.fillRect(0,yS(-.012,k),W,HS-(YT+.012)*S)}
  /* leichte Fleckigkeit und Laufspuren nach hinten */
  for(let i=0;i<420;i++){g.fillStyle=`rgba(${R()>.5?'255,255,255':'0,0,0'},${.012+R()*.028})`;g.fillRect(R()*W,R()*W,20+R()*150,3+R()*26)}
  for(let i=0;i<130;i++){const x=R()*W,y=R()*W,l=30+R()*110,q=g.createLinearGradient(x,0,x+l,0);q.addColorStop(0,`rgba(18,20,22,${.08+R()*.13})`);q.addColorStop(1,'rgba(18,20,22,0)');g.fillStyle=q;g.fillRect(x,y,l,1.5+R()*3)}
  const ink=(w,a)=>{g.lineWidth=w;g.strokeStyle=`rgba(${metal?'30,34,38':'14,18,21'},${a})`},line=(...P)=>{g.beginPath();P.forEach(p=>g.lineTo(...p));g.stroke()};
  const riv=(x0,y0,x1,y1)=>{const l=Math.hypot(x1-x0,y1-y0),m=Math.floor(l/9);g.fillStyle='rgba(10,14,17,.2)';for(let i=1;i<m;i++)g.fillRect(x0+(x1-x0)*i/m-.8,y0+(y1-y0)*i/m-.8,1.6,1.6)};
  const seam=(x0,y0,x1,y1,w=1.5,a=.36)=>{ink(w,a);line([x0,y0],[x1,y1]);g.strokeStyle='rgba(255,255,255,.1)';g.lineWidth=1;line([x0+1.6,y0+1.2],[x1+1.6,y1+1.2]);riv(x0-4,y0,x1-4,y1)};
  /* Rumpf: Spanten, Laengsstoesse, Klappen */
  const frames=[];for(let t=.06+R()*.01;t<.99;t+=.028+R()*.02)frames.push(t);
  for(const t of frames){const b=at(s.b,t,1),h=at(s.b,t,2),y=at(s.b,t,3);seam(px(t),wl(0),px(t),wl(b*.9));for(const k of[0,1])seam(px(t),yS(y+h*.8,k),px(t),yS(y-h*.98,k))}
  for(const k of[0,1])for(const f of[.5,.05,-.45]){for(let i=0;i<frames.length-1;i++){if(R()<.16)continue;const a=frames[i],b=frames[i+1];seam(px(a),yS(at(s.b,a,3)+at(s.b,a,2)*f,k),px(b),yS(at(s.b,b,3)+at(s.b,b,2)*f,k),1.2,.28)}}
  for(let i=0;i<frames.length-1;i++){const a=frames[i],b=frames[i+1];if(R()<.8)seam(px(a),wl(at(s.b,a,1)*.45),px(b),wl(at(s.b,b,1)*.45),1.2,.28);
    for(const k of[0,1])if(R()<.62){const w=(px(b)-px(a))*(.35+R()*.4),h=12+R()*24,x=px(a)+5+R()*8,y=yS(at(s.b,a,3)+at(s.b,a,2)*(R()*1.1-.7),k);ink(1.3,.4);g.beginPath();g.roundRect(x,y,w,h,3);g.stroke();g.fillStyle=`rgba(${R()>.5?'255,255,255':'0,0,0'},.045)`;g.fill();g.fillStyle='rgba(12,14,16,.55)';for(const[p,q]of[[3,3],[w-5,3],[3,h-5],[w-5,h-5]])g.fillRect(x+p,y+q,2,2);if(R()<.16){g.fillStyle='rgba(8,10,12,.75)';for(let j=0;j<4;j++)g.fillRect(x+5,y+5+j*h/5,w-10,2.4)}}}
  /* Tragflaechen und Hoehenleitwerk: Holme, Rippen, Ruder, Vorderkante */
  const wing=(sec,flap)=>{const X0=Math.max(sec[0][0],.1),P=(x,f)=>{const a=lerp(sec,x,1),b=lerp(sec,x,2);return[px(a+(b-a)*f),wl(x*hs/L)]};
    const X=[...new Set([X0,...sec.map(q=>q[0]).filter(q=>q>X0),1])].sort((a,b)=>a-b),span=(f,w,a)=>{for(let i=0;i<X.length-1;i++)seam(...P(X[i],f),...P(X[i+1],f),w,a)};
    span(.14,1.4,.34);span(.42,1.2,.26);if(flap)span(.62,1.2,.26);for(let i=1;i<(flap?11:5);i++){const x=X0+(1-X0)*i/(flap?11:5);seam(...P(x,.03),...P(x,flap?.74:.96),1.1,.24)}
    const surf=(a,b,f)=>{const q=[P(a,f),P(b,f),P(b,1),P(a,1)];g.fillStyle='rgba(0,0,0,.035)';g.beginPath();q.forEach(p=>g.lineTo(...p));g.fill();ink(3,.62);line(q[3],q[0],q[1],q[2]);g.strokeStyle='rgba(255,255,255,.14)';g.lineWidth=1.2;line([q[0][0]+3,q[0][1]],[q[1][0]+3,q[1][1]]);for(const z of[.2,.5,.8]){const u=[q[0][0]+(q[1][0]-q[0][0])*z,q[0][1]+(q[1][1]-q[0][1])*z];g.fillStyle='rgba(10,12,14,.5)';g.fillRect(u[0]-9,u[1]-2,14,4)}};
    if(flap){surf(X0+.05,.52,.74);surf(.57,.94,.77)}else if(sec.length<4)surf(X0+.05,.95,.7);
    g.lineWidth=7;g.strokeStyle='rgba(225,232,236,.16)';line(...X.map(x=>P(x,.012)));g.lineWidth=2;g.strokeStyle='rgba(20,24,28,.35)';if(flap)line(P(X0+.1,.16),P(.5,.16),P(.5,.6),P(X0+.1,.6))};
  wing(s.w,1);if(s.h)wing(s.h,0);if(s.k)wing(s.k,0);
  /* Seitenleitwerke */
  for(const v of s.v||[])for(const k of[0,1]){const A=v.s,H=A[A.length-1][0];if(H<0)continue;const P=(f,q)=>{const a=lerp(A,H*f,1),b=lerp(A,H*f,2);return[px(a+(b-a)*q),yS(v.y+H*f*.9*Math.cos(v.c||0),k)]};for(const q of[.16,.45])for(let i=0;i<5;i++)seam(...P(i/5,q),...P((i+1)/5,q),1.2,.3);for(const f of[.25,.5,.75])seam(...P(f,.03),...P(f,.7),1.1,.28);ink(3,.62);line(P(.08,1),P(.08,.7),P(.86,.7),P(.86,1));g.fillStyle='rgba(20,26,30,.3)';g.beginPath();[P(.9,0),P(1,0),P(1,1),P(.9,1)].forEach(p=>g.lineTo(...p));g.fill()}
  /* Blendschutz vor der Kanzel, Rettungspfeile, Einlaufwarnung */
  if(s.c){const a=Math.max(.05,s.c[0]-.09),b=s.c[0]+.02;g.fillStyle='#23292d';g.beginPath();g.moveTo(px(a),wl(0));g.lineTo(px(a),wl(at(s.b,a,1)*.45));g.lineTo(px(b),wl(at(s.b,b,1)*.62));g.lineTo(px(b),wl(0));g.fill();
    for(const k of[0,1]){const x=px(s.c[0]+(s.c[1]-s.c[0])*.45),y=yS(at(s.b,.24,3)+at(s.b,.24,2)*.28,k);g.fillStyle='#d8b03a';g.beginPath();g.moveTo(x-9,y);g.lineTo(x+9,y);g.lineTo(x,y+15);g.fill();g.strokeStyle='#8f2a22';g.lineWidth=2;g.stroke();g.fillStyle='rgba(235,238,240,.75)';for(let j=0;j<3;j++)g.fillRect(x+16,y+1+j*5,26-j*7,2)}}
  for(const i of s.i||[]){const t=i.s[0][0];for(const k of[0,1]){const y=yS((i.s[0][3]||0)+i.s[0][2]*.55,k),x=px(t+.018);g.strokeStyle='#a8352b';g.lineWidth=4;g.beginPath();g.moveTo(x+16,y);g.lineTo(x,y+15);g.lineTo(x+16,y+30);g.stroke()}g.fillStyle='rgba(168,53,43,.8)'}
  /* Hoheitszeichen und Nummer */
  const m0=lerp(s.w,.63,1),m1=lerp(s.w,.63,2),rr=Math.min(.027,(m1-m0)*.26)*S;mark(g,nat,px(m0+(m1-m0)*.4),wl(.63*hs/L),rr);
  const ft=Math.min(.86,Math.max(.62,(lerp(s.w,.15,2)+.05))),fh=at(s.b,ft,2);for(const k of[0,1]){mark(g,nat,px(ft),yS(at(s.b,ft,3)+fh*.12,k),Math.max(15,Math.min(34,fh*S*.42)));
    const nt=s.c?Math.max(.1,s.c[0]-.035):.16,h=Math.max(26,at(s.b,nt+.04,2)*S*.62),y=yS(at(s.b,nt+.04,3)-at(s.b,nt+.04,2)*.05,k);g.save();g.translate(px(nt+.03),y);if(k)g.scale(-1,1);g.font=`700 ${Math.round(h)}px "Barlow Condensed",BC,Arial Narrow,sans-serif`;g.textAlign='center';g.textBaseline='middle';const red=nat==='ussr'||nat==='china';g.lineWidth=h*.1;g.strokeStyle=red?'#f0f2f3':'rgba(230,234,236,.0)';if(red)g.strokeText(num,0,0);g.fillStyle=red?'#a8261f':metal||nat==='germany'||nat==='japan'?'#1a1f23':'rgba(24,28,32,.86)';g.fillText(num,0,0);g.restore()}
  /* Russ an den Duesen, Schmutz hinter der Kanone und an den Klappen */
  for(const e of s.e||[])for(const k of[0,1]){const x=px(e[2]),q=g.createLinearGradient(x-190,0,x,0);q.addColorStop(0,'rgba(22,20,18,0)');q.addColorStop(1,metal?'rgba(74,56,42,.6)':'rgba(24,21,19,.6)');g.fillStyle=q;g.fillRect(x-190,yS(e[1]+e[3]*1.5,k),260,e[3]*3*S);if(!k)g.fillRect(x-190,wl(Math.max(0,e[0]-e[3]*1.3)),260,(Math.min(e[0],e[3]*1.3)+e[3]*1.3)*S)}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
