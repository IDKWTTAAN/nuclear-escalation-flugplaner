'use strict';
/* Abfangrechnung ohne Oberflaeche. Entfernungen in m, Zeiten in s, Tempo in m/s.
   Ziel T: {x,z,v,hd[rad],g:[x,z]|null,rel Abwurfabstand,safe:t=>1|0}. Flugzeug p: {v0,v1 [km/h],ld traegt Bodenwaffen,R Schussweite}. me: {x,z,h,v,hd,t0 bis zum Abheben} */
const ICP=(()=>{
  const EFF={aam_arh:r=>Math.min(35e3,r*.35),aam_sarh:r=>Math.min(22e3,r*.22),aam_ir:r=>Math.min(6e3,r*.2),aam_man:()=>2000};
  const range=(k,r)=>EFF[k]?Math.round(EFF[k](r||1e4)):700;
  const vmax=(p,h)=>{const a=p.v0||1000,b=Math.max(a,p.v1||a*1.5);return(a+(b-a)*Math.min(1,Math.max(0,h)/11e3))*(p.ld?.72:.88)/3.6};
  /* bis zum Abwurf. Ohne erkennbares Ziel zaehlt ein Fenster von vier Minuten */
  const eta=T=>T.g?Math.max(0,Math.hypot(T.g[0]-T.x,T.g[1]-T.z)-(T.rel??4000))/T.v:240;
  const dir=T=>{if(!T.g)return[Math.sin(T.hd),Math.cos(T.hd)];const dx=T.g[0]-T.x,dz=T.g[1]-T.z,n=Math.hypot(dx,dz)||1;return[dx/n,dz/n]};
  const at=(T,t)=>{const d=dir(T);return[T.x+d[0]*T.v*t,T.z+d[1]*T.v*t]};
  const ang=a=>Math.atan2(Math.sin(a),Math.cos(a));
  /* fruehester Punkt auf dem Weg des Ziels, an dem man schiessen kann, bevor es abwirft. from: nicht frueher als */
  function solve(me,T,p,from=0){const E=eta(T),d=dir(T),h=Math.max(me.h||0,4000),V=vmax(p,h),acc=p.ld?4:7;let s=0,v=Math.max(me.v||0,me.t0?0:120),risky=null,wait=me.t0||0;const p0=at(T,Math.min(E,40));
    if(me.hd!=null)wait+=Math.abs(ang(Math.atan2(p0[0]-me.x,p0[1]-me.z)-me.hd))/.16*.6;
    for(let t=0;t<=E;t++){if(t>=wait){v+=Math.max(-acc,Math.min(acc,V-v));s+=v}
      const [x,z]=at(T,t),D=Math.hypot(x-me.x,z-me.z),cos=D?((me.x-x)*d[0]+(me.z-z)*d[1])/D:1,R=p.R*(.45+.55*(cos+1)/2);
      if(t<from||s+R<D||t+R/900>E)continue;const q={ok:1,t:Math.round(t+R/900),u:t,x:Math.round(x),z:Math.round(z),E:Math.round(E),R:Math.round(R),rk:0};if(!T.safe||T.safe(t))return q;risky||={...q,rk:1}}
    return risky||{ok:0,E:Math.round(E)}}
  /* mit und ohne Bodenwaffen: lohnt es sich, sie wegzuwerfen? */
  function best(me,T,p,from){const a=solve(me,T,p,from);if(!p.ld)return{...a,j:0};const b=solve(me,T,{...p,ld:0},from);return b.ok&&(!a.ok||a.E-a.t<30||a.t-b.t>15)?{...b,j:1}:{...a,j:0}}
  /* L: [{id,me,p,air,starts:[{i,x,z}]}] -> [{id,r,u,t,j,sp}]. int faengt ab, cut stellt sich weiter hinten in den Weg, cov haelt Jaeger fern, out raeumt das Feld, go macht weiter */
  function assign(L,T){const E=eta(T),res=L.map(q=>{let b=null;if(q.air)b=best(q.me,T,q.p);else for(const s of q.starts||[]){if(T.g&&Math.hypot(s.x-T.g[0],s.z-T.g[1])<3000)continue;const c=best({x:s.x,z:s.z,h:0,v:0,hd:null,t0:55},T,{...q.p,ld:0});if(c.ok&&(!b||!b.ok||c.rk<b.rk||c.rk===b.rk&&c.t<b.t))b={...c,sp:s.i}}return{q,b:b||{ok:0}}}),out={};
    const ok=res.filter(a=>a.b.ok).sort((a,b)=>a.b.rk-b.b.rk||a.b.t-b.b.t);ok.forEach((a,n)=>{let r=n===0?'int':n===1?'cut':n<4&&a.q.air?'cov':'go',b=a.b;
      if(r==='cut'){const c=best(a.q.air?a.q.me:{...L.find(x=>x.id===a.q.id).starts.find(s=>s.i===a.b.sp),h:0,v:0,hd:null,t0:55},T,a.q.p,Math.min(E*.85,ok[0].b.u+35));if(c.ok)b={...c,sp:a.b.sp};else r='int'}
      out[a.q.id]={id:a.q.id,r,u:r==='go'?null:b.u,t:b.t,j:r==='go'?0:b.j,sp:b.sp??null,rk:b.rk}});
    for(const {q} of res)if(!out[q.id]||out[q.id].r==='go'){const near=q.air&&T.g&&Math.hypot(q.me.x-T.g[0],q.me.z-T.g[1])<7000;out[q.id]={id:q.id,r:near?'out':'go',u:null,t:null,j:0,sp:null,rk:0}}
    return L.map(q=>out[q.id])}
  return{range,vmax,eta,at,dir,solve,best,assign,ang}})();
if(typeof module!=='undefined')module.exports=ICP;
