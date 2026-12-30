'use strict';
/* Eigene Zeichnungen der Waffen: Form nach Bauart, Laenge nach Gewicht. Keine Bilder aus dem Spiel */
const WCOL={nuke:'#ffe04a',aam_ir:'#8fd0ff',aam_sarh:'#8fd0ff',aam_arh:'#8fd0ff',aam_man:'#8fd0ff',arm:'#ffcf6b',asm:'#7fe0d0',agm:'#ffb08a',cruise:'#ffb08a',glide:'#b9e08a',gps:'#b9e08a',lgb:'#ff9f9f',tv:'#ff9f9f',bomb:'#c8d3da',drag:'#c8d3da',cluster:'#d9c48f',rocket:'#ffb08a',fire:'#ff9d57'};
function wpic(w,cls=''){
  const k=w?.k||'gun',c=WCOL[k]||'#c8d3da',m=Math.max(5,w?.m||50),b='#dfe7ec',s='#93a5b1',d='#4d606d';
  const L=Math.round(Math.max(86,Math.min(138,76+13*Math.log(m/12+1)))),x0=(140-L)/2,x1=x0+L,y=22,r=n=>+n.toFixed(1);
  const slim=k.startsWith('aam')?3.8:k==='arm'?4.8:k==='asm'||k==='cruise'?6.2:k==='agm'?m<40?3.2:7:k==='glide'?5.6:Math.max(6,Math.min(10,4.4+Math.log(m/40+1)*2.2));
  const body=(h,nose,tail=0)=>`<path d="M${r(x0+tail)} ${y-h}H${r(x1-nose)}Q${r(x1-nose*.25)} ${r(y-h*.8)} ${x1} ${y}Q${r(x1-nose*.25)} ${r(y+h*.8)} ${r(x1-nose)} ${y+h}H${r(x0+tail)}${tail?`L${x0} ${r(y+h*.45)}V${r(y-h*.45)}`:''}Z" fill="${b}"/><path d="M${r(x0+tail)} ${y+h*.15}H${r(x1-nose*.4)}Q${r(x1-nose*.6)} ${r(y+h*.9)} ${r(x1-nose)} ${y+h}H${r(x0+tail)}Z" fill="${s}"/>`;
  const fin=(x,len,ht,sw,h)=>[-1,1].map(q=>`<path d="M${r(x)} ${y+q*h}L${r(x+sw*.2)} ${r(y+q*(h+ht))}H${r(x+sw*.2+len*.45)}L${r(x+len)} ${y+q*h}Z" fill="${q<0?s:d}"/>`).join('');
  const band=(x,h)=>`<rect x="${r(x)}" y="${y-h}" width="4" height="${2*h}" fill="${c}"/>`;
  const tip=(n,h)=>`<path d="M${r(x1-n)} ${r(y-h*.86)}Q${r(x1-n*.25)} ${r(y-h*.6)} ${x1} ${y}Q${r(x1-n*.25)} ${r(y+h*.6)} ${r(x1-n)} ${r(y+h*.86)}Z" fill="${c}"/>`;
  let g='';const h=slim;
  if(k==='rocket')g=m>60?fin(x0,14,8,2,h)+body(3.4,16)+band(x0+L*.55,3.4)+tip(14,3.4):`<rect x="12" y="9" width="104" height="26" rx="6" fill="${b}"/><path d="M12 23h104v6a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6z" fill="${s}"/><path d="M108 9h3q14 4 14 13t-14 13h-3z" fill="${d}"/>${[[113,15],[113,22],[113,29],[119,18.5],[119,25.5]].map(([a,e])=>`<circle cx="${a}" cy="${e}" r="2.4" fill="${c}"/>`).join('')}<rect x="42" y="9" width="5" height="26" fill="${c}"/>`;
  else if(k==='gun')g=`<rect x="24" y="17" width="34" height="11" rx="2" fill="${s}"/><rect x="58" y="19" width="58" height="3" fill="${b}"/><rect x="58" y="23.5" width="58" height="3" fill="${b}"/><rect x="70" y="17" width="5" height="11" fill="${d}"/>`;
  else if(k.startsWith('aam'))g=fin(x0+1,13,7,3,h)+(k==='aam_ir'?fin(x1-24,8,6,3,h):fin(x0+L*.45,14,6,7,h))+body(h,k==='aam_ir'?7:16)+band(x0+L*.36,h)+(k==='aam_ir'?`<circle cx="${x1-3}" cy="${y}" r="2.8" fill="${c}"/>`:'');
  else if(k==='arm')g=fin(x0+1,11,6,2,h)+fin(x0+L*.44,18,9,9,h)+body(h,18)+tip(14,h);
  else if(k==='asm')g=fin(x0+2,11,7,3,h)+fin(x0+L*.46,18,9,8,h)+body(h,14)+band(x0+L*.3,h)+tip(9,h);
  else if(k==='cruise')g=fin(x0+2,10,8,2,h)+`<path d="M${x0+L*.42} ${y-1}L${x0+L*.3} 4H${x0+L*.38}L${x0+L*.58} ${y-1}Z" fill="${s}"/><path d="M${x0+L*.42} ${y+1}L${x0+L*.3} 40H${x0+L*.38}L${x0+L*.58} ${y+1}Z" fill="${d}"/>`+body(h,16)+`<path d="M${x0+L*.24} ${y+h}h16l-4 4h-9z" fill="${d}"/>`+tip(8,h);
  else if(k==='agm')g=(m<40?fin(x0+1,9,5,2,h):fin(x0+4,L*.42,8,L*.24,h)+fin(x0,8,7,1,h))+body(h,m<40?9:10)+band(x0+L*.62,h)+`<path d="M${x1-7} ${y-h*.7}Q${x1} ${y-h*.5} ${x1} ${y}Q${x1} ${y+h*.5} ${x1-7} ${y+h*.7}Z" fill="${c}"/>`;
  else if(k==='glide'){g=`<path d="M${x0+L*.5} ${y}L${x0+L*.3} 3H${x0+L*.36}L${x0+L*.64} ${y}Z" fill="${s}"/><path d="M${x0+L*.5} ${y}L${x0+L*.3} 41H${x0+L*.36}L${x0+L*.64} ${y}Z" fill="${d}"/>`+fin(x0+1,8,6,2,h)+body(h,16)+band(x0+L*.28,h)+tip(7,h)}
  else{const n=k==='cluster'||k==='fire'?12:24;g=(k==='drag'?`<path d="M${x0+14} ${y-h+1}L${x0-2} ${y-h-9}L${x0+2} ${y-h+2}Z" fill="${s}"/><path d="M${x0+14} ${y+h-1}L${x0-2} ${y+h+9}L${x0+2} ${y+h-2}Z" fill="${d}"/>`:'')+fin(x0,16,k==='lgb'?9:5,2,h*.55)+body(h,n,18)+band(x0+L*(k==='cluster'?.45:.62),h);
    if(k==='cluster')g+=`<path d="M${x0+20} ${y}H${x1-6}" stroke="${d}" stroke-width="1.2"/>`;
    if(k==='gps')g+=fin(x0+L*.36,L*.2,3,6,h)+`<rect x="${x0+1}" y="${y-3}" width="9" height="6" fill="${c}"/>`;
    if(k==='lgb'||k==='tv')g+=fin(x1-15,8,6,3,h*.45)+`<rect x="${x1-9}" y="${y-3}" width="10" height="6" rx="3" fill="${c}"/>`}
  return el('span',{class:'wpic '+cls,'aria-hidden':'true',html:`<svg viewBox="0 0 140 44">${g}</svg>`})}
/* Karten fuer eine Beladung */
const wcards=l=>el('div',{class:'wcs'},l.w.map(([b,n])=>el('div',{class:'wc'},wpic(W[b]),el('div',{},el('b',{},`${n}× ${W[b].n}`),el('span',{class:'mu'},WK[W[b].k]||'')))));
