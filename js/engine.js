/* Routen- und Bedrohungsrechner. Laeuft als Web Worker (und unter Node fuer Tests).
   Koordinaten in Metern, x = Ost, z = Nord. Drei Flugebenen: 0 tief, 1 mittel, 2 hoch. */
'use strict';
const HN=2048, N=220, DIRS=[[1,0,1],[0,1,1],[-1,0,1],[0,-1,1],[1,1,1.4142],[1,-1,1.4142],[-1,1,1.4142],[-1,-1,1.4142],[2,1,2.236],[1,2,2.236],[-2,1,2.236],[-1,2,2.236],[2,-1,2.236],[1,-2,2.236],[-2,-1,2.236],[-1,-2,2.236]];
const LAND=28, SEA=15, STEP=160, AZ=1080;
class Engine{
  constructor(){this.maps={};this.cache={};this.cb=0}
  /* Karte wieder freigeben, die gerade niemand braucht */
  drop(id){delete this.maps[id];this.cache={};this.cb=0;if(this.fv&&this.fv.m.def.id===id){this.fk=null;this.fv=null;this.wish=null;this.zk=null;this.zv=null}}
  setMap(id,def,rgba){ // rgba: Hoehenraster als RGBA-Bytes
    const h=new Uint16Array(HN*HN),w=new Uint8Array(HN*HN);for(const k in this.cache)if(k.startsWith(id+'|')){this.cb-=this.cache[k].t.byteLength;delete this.cache[k]}
    /* Zeile 0 der Rasterdatei ist Norden, im Rechner ist Zeile 0 Sueden (z waechst nach Norden) */
    for(let y=0;y<HN;y++)for(let x=0;x<HN;x++){const i=y*HN+x,q=((HN-1-y)*HN+x)*4;h[i]=rgba[q]*256+rgba[q+1];w[i]=rgba[q+2]>127?1:0}
    this.maps[id]={def,h,w};
    // g: mittlere Hoehe je Zelle, g0/lx/lz: tiefster Punkt (Tal, Flussbett), dort fuehrt der Tiefflug entlang
    const m=this.maps[id],g=new Float32Array(N*N),g0=new Float32Array(N*N),lx=new Float32Array(N*N),lz=new Float32Array(N*N),r=new Float32Array(N*N),wa=new Uint8Array(N*N),c=2*def.half/N,k=HN/N,px=2*def.half/HN;
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){let mx=0,mn=1e9,ws=0,n=0,sm=0,bs=1e9,bx=0,by=0;const mi=(i+.5)*k,mj=(j+.5)*k;
      for(let y=Math.floor(j*k);y<Math.min(HN,(j+1)*k);y++)for(let x=Math.floor(i*k);x<Math.min(HN,(i+1)*k);x++){const v=h[y*HN+x],q=v+Math.hypot(x-mi,y-mj)*.4;sm+=v;mx=Math.max(mx,v);mn=Math.min(mn,v);if(q<bs){bs=q;bx=x;by=y}ws+=w[y*HN+x];n++}
      const e=j*N+i;g[e]=sm/n;g0[e]=h[by*HN+bx];lx[e]=(bx+.5)*px-def.half;lz[e]=(by+.5)*px-def.half;r[e]=mx-mn;wa[e]=ws>n/2?1:0}
    Object.assign(m,{g,g0,lx,lz,r,wa,cell:c});
  }
  H(m,x,z){const s=HN/(2*m.def.half);let i=(x+m.def.half)*s,j=(z+m.def.half)*s;i=i<0?0:i>HN-1?HN-1:i|0;j=j<0?0:j>HN-1?HN-1:j|0;return m.h[j*HN+i]}
  alt(m,l,c){const g=m.g[c];return l===0?m.g0[c]+(m.wa[c]?SEA:LAND):l===1?Math.max(2500,g+700):Math.max(9000,g+2500)}
  /* Sichtlinientabelle: ab welcher Hoehe (ueber NN) ist ein Ziel vom Radar aus sichtbar */
  polar(m,x,z,r){
    /* eine Tabelle je Punkt, die laengste gilt auch fuer kuerzere Reichweiten */
    const key=m.def.id+'|'+Math.round(x)+'|'+Math.round(z);const old=this.cache[key];if(old&&old.n*STEP>=r){/* zuletzt benutzt nach hinten */delete this.cache[key];return this.cache[key]=old}
    if(old){this.cb-=old.t.byteLength;delete this.cache[key]}const n=Math.ceil(r/STEP),t=new Int16Array(AZ*n),h0=this.H(m,x,z)+12;
    for(let a=0;a<AZ;a++){const q=a/AZ*2*Math.PI,dx=Math.sin(q)*STEP,dz=Math.cos(q)*STEP;let s=-9;
      for(let k=1;k<=n;k++){t[a*n+k-1]=Math.max(-32000,Math.min(32000,h0+s*k*STEP));const v=(this.H(m,x+dx*k,z+dz*k)-h0)/(k*STEP);if(v>s)s=v}}
    /* Sichtlinien duerfen hoechstens 80 MB belegen */
    this.cb+=t.byteLength;if(this.cb>80e6)for(const k in this.cache){this.cb-=this.cache[k].t.byteLength;delete this.cache[k];if(this.cb<72e6)break}
    return this.cache[key]={x,z,n,t,h0};
  }
  see(p,x,z,alt){const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),k=Math.min(p.n-1,Math.floor(d/STEP));let a=Math.round((Math.atan2(dx,dz)/(2*Math.PI)+1)*AZ)%AZ;return alt>=p.t[a*p.n+k]}
  /* Alle Stellungen der Karte plus vom Spieler eingetragene Punkte */
  obs(st){if(!st.mv)return this.obs0(st);const k=JSON.stringify(st.mv);if(this.mvk===k&&this.mvs===st)return this.mvv;const O=this.obs0(st).slice();for(const i in st.mv)if(O[i])O[i]={...O[i],x:st.mv[i][0],z:st.mv[i][1],t:st.mv[i][2]||O[i].t,...(st.mv[i][3]?{p:null}:{})};this.mvk=k;this.mvs=st;return this.mvv=O}
  obs0(st){return st.spots&&st.spots.length?this.data.maps[st.map].v[st.variant].concat(st.spots):this.data.maps[st.map].v[st.variant]}
  threats(st){ // gegnerische Luftabwehr als Liste einzelner Waffen
    const D=this.data,mp=D.maps[st.map],out=[];
    this.obs(st).forEach((o,oi)=>{
      /* Die Flak am Platz kann noch stehen, auch wenn das Flugfeld zerstoert ist */
      if(o.t===st.team||st.dead&&st.dead.includes(oi)&&o.k!=='airfield'&&o.k!=='main')return;
      const best={};
      for(const [u,n] of D.comps[o.e[st.era]]){const a=D.aa[u];if(!a)continue;for(const w of a.w){const b=best[w.k];if(!b||b.r<w.r)best[w.k]={...w,u,n}}}
      for(const k in best){const w=best[k];
        const pts=o.p?this.shipPts(o.p):[[o.x,o.z]];
        out.push({oi,o,k,r:w.r,min:w.min,mp:w.mp,g:w.g,u:w.u,n:w.n,pts})}
    });
    return out;
  }
  shipPts(p){const s=p.length>5?2:1;return p.filter((_,i)=>i%s===0).slice(0,5)}
  /* Toedlichkeit pro km im Wirkungsbereich */
  lam(t,l,P){
    const big=t.r>=28000,n=Math.min(1.5,.7+.15*t.n);
    let v={sarh:.075,arh:.085,saclos:.13,ir:.11,gun:.13}[t.k]*n;
    if(t.k==='saclos'&&l===0)v*=.75;
    if(t.k==='saclos')v*=Math.min(1.25,Math.max(.4,(t.g||15)/25));
    if(t.k==='sarh'||t.k==='arh'){ if(l===0)v*=t.o.k==='ship'?.95:big?.12:.18; if(P.chaff)v*=.8; if(!P.rwr)v*=1.2; }
    if(t.k==='ir'){v*=P.flare?.5:1.1; if(P.maw)v*=.75}
    if(t.k==='saclos'&&P.maw)v*=.88;
    v*=Math.min(1.35,Math.max(.7,1100/P.v0));
    return v;
  }
  /* Stealth verkuerzt die Entfernung, ab der ein Radar aufschaltet, mehr nicht. P.lo: Faktoren von der Seite und von hinten auf die Radarreichweite.
     Innerhalb der Reichweite von der Seite kein Vorteil, bis zur Reichweite von hinten sinkt die Gefahr, dahinter bleibt ein kleiner Rest */
  low(t,P,d){if(!P.lo||t.k!=='sarh'&&t.k!=='arh')return 1;const b=(this.data.aa[t.u]?.rb||70.7)*1e3,s=b*P.lo[0],r=b*P.lo[1];return d<=s?1:d<r?1-.7*(d-s)/(r-s):.3}
  reach(t,l){ // effektive Reichweite gegen tief fliegende Ziele ist bei Weitbereich-SAMs kleiner
    return l===0&&t.r>40000?40000:t.r}
  fighters(st){ // Schaetzmodell fuer die typischen Wege der Gegnerflieger
    const m=this.maps[st.map],ob=this.obs(st).filter((o,i)=>!((o.k==='airfield'||o.k==='main')&&st.dead&&st.dead.includes(i))),S=2*m.def.half,ph=st.phase;
    const own=ob.filter(o=>o.t===st.team),en=ob.filter(o=>o.t!==st.team),af=q=>q.filter(o=>o.k==='airfield'||o.k==='main');
    const E=af(en),M=af(own),lines=[],mid=(a,b,f)=>[a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f];
    const near=(a,q,n)=>q.map(o=>[Math.hypot(o.x-a.x,o.z-a.z),o]).sort((x,y)=>x[0]-y[0]).slice(0,n).map(q=>q[1]);
    const add=(a,b,w)=>lines.push({a,b,w});
    for(const e of E){const back=e.k==='main'?.7:1;
      if(ph===0)near(e,M,2).forEach((q,i)=>add([e.x,e.z],mid(e,q,.62),back*(i?.6:1)));
      if(ph===1){near(e,own.filter(o=>o.k==='strong'||o.k==='base'),2).forEach(q=>add([e.x,e.z],[q.x,q.z],back*.8));near(e,M,1).forEach(q=>add([e.x,e.z],mid(e,q,.85),back*.8));near(e,own.filter(o=>o.k==='fuel'||o.k==='ammo'),1).forEach(q=>add([e.x,e.z],[q.x,q.z],back*.6))}
      if(ph===2){near(e,M,2).forEach(q=>add([e.x,e.z],[q.x,q.z],back*.8));near(e,own.filter(o=>o.k==='sam_s'||o.k==='sam_l'),1).forEach(q=>add([e.x,e.z],[q.x,q.z],back*.5))}
    }
    const f=new Float32Array(N*N),sg=S*(ph===0?.024:.03);
    for(const L of lines){const dx=L.b[0]-L.a[0],dz=L.b[1]-L.a[1],l2=dx*dx+dz*dz||1;
      for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i+.5)*m.cell-m.def.half,z=(j+.5)*m.cell-m.def.half;
        let u=((x-L.a[0])*dx+(z-L.a[1])*dz)/l2;u=u<0?0:u>1?1:u;const ex=x-L.a[0]-u*dx,ez=z-L.a[1]-u*dz,d2=ex*ex+ez*ez;
        if(d2<9*sg*sg)f[j*N+i]+=L.w*(.45+.55*u)*Math.exp(-d2/(2*sg*sg))}}
    // Jaeger fliegen selten in fremde Flugabwehr: hinter der eigenen Linie nimmt der Verkehr ab
    let mx=0;for(const v of f)if(v>mx)mx=v;for(let c=0;c<f.length;c++)f[c]/=mx||1;
    for(const p of st.kills||[]){const s2=(S*.022)**2;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i+.5)*m.cell-m.def.half,z=(j+.5)*m.cell-m.def.half;f[j*N+i]+=1.6*Math.exp(-((x-p[0])**2+(z-p[1])**2)/(2*s2))}}
    return {f,lines};
  }
  /* Ruft cb(Zelle, Ebene, Gefahr je km, Richtung zur Stellung) fuer alles auf, was eine Waffe erreicht und sieht */
  each(m,t,P,layers,cb){
    const h=m.def.half,la=layers.map(l=>this.lam(t,l,P)*(t.pts.length>1?.95:1));
    // Schiffe fahren ihre Route ab: je Zelle zaehlt die gefaehrlichste Position
    const many=t.pts.length>1,NN=N*N,ly=layers.length,bv=many&&new Float32Array(NN*ly),bx=many&&new Float32Array(NN*ly),bz=many&&new Float32Array(NN*ly);
    const near=t.min*.8,arh=t.k==='arh'&&t.r>=28000&&this.net,rch=layers.map(l=>this.reach(t,l));
    for(const p of t.pts){const pol=this.polar(m,p[0],p[1],t.r),pt=pol.t,pn=pol.n,R=Math.ceil(t.r/m.cell),ci=Math.floor((p[0]+h)/m.cell),cj=Math.floor((p[1]+h)/m.cell);
      for(let j=Math.max(0,cj-R);j<=Math.min(N-1,cj+R);j++)for(let i=Math.max(0,ci-R);i<=Math.min(N-1,ci+R);i++){
        const c=j*N+i;let az=-1,hi=0;
        for(let y=0;y<ly;y++){const l=layers[y],low=l===0,dx=(low?m.lx[c]:(i+.5)*m.cell-h)-p[0],dz=(low?m.lz[c]:(j+.5)*m.cell-h)-p[1],d2=dx*dx+dz*dz,R3=rch[y];if(d2>R3*R3)continue;
          const a=this.alt(m,l,c),da=a-pol.h0,d3=Math.sqrt(d2+da*da);if(d3>R3||d3<near)continue;const d=Math.sqrt(d2);
          if(az<0||low||!hi){az=(Math.round((Math.atan2(dx,dz)/(2*Math.PI)+1)*AZ))%AZ;hi=low?0:1}
          let vis=1;if(a<pt[az*pn+Math.min(pn-1,Math.floor(d/STEP))]){if(arh&&this.net[l][c])vis=.45;else continue}
          const q=d3/R3,v=vis*la[y]*(q<.6?1:1-(q-.6)*1.75)*(P.lo?this.low(t,P,d3):1),sx=-dx/(d||1),sz=-dz/(d||1);
          if(many){const e=y*NN+c;if(bv[e]<v){bv[e]=v;bx[e]=sx;bz[e]=sz}}else cb(c,l,v,sx,sz)}}}
    if(many)for(let e=0;e<bv.length;e++)if(bv[e])cb(e%NN,layers[(e/NN)|0],bv[e],bx[e],bz[e]);
  }
  field(st){
    if(st.avoid){const F=this.field({...st,avoid:null}),m=F.m,tot=F.tot.map(q=>q.slice()),s=m.def.half*.075,R=Math.ceil(2*s/m.cell);
      for(const p of st.avoid){const ci=Math.floor((p[0]+m.def.half)/m.cell),cj=Math.floor((p[1]+m.def.half)/m.cell);for(let j=Math.max(0,cj-R);j<=Math.min(N-1,cj+R);j++)for(let i=Math.max(0,ci-R);i<=Math.min(N-1,ci+R);i++){const d2=((i+.5)*m.cell-m.def.half-p[0])**2+((j+.5)*m.cell-m.def.half-p[1])**2;if(d2<s*s*4){const v=.05*Math.exp(-d2/(2*s*s));for(let l=0;l<3;l++)tot[l][j*N+i]+=v}}}
      return{...F,tot,nets:null}}
    /* Wuensche fuer den Weg. Sie aendern nur, wo geplant wird, nie das angezeigte Risiko.
       tr: schon einmal geflogener Weg, dort kostet jeder Kilometer nur ein Drittel. path: selbst gezeichnete Strecke, gut 4 km daneben wird es teuer.
       gap: rote Zone zaehlt dreifach, damit sich auch schmale gelbe Luecken lohnen */
    if(st.tr||st.path||st.gap){const F=this.field({...st,tr:null,path:null,gap:null}),k=this.fk+JSON.stringify([st.tr,st.path,st.gap]),C=this.wish||=[];const hit=C.find(q=>q.k===k);if(hit)return hit.v;const m=F.m,tot=F.tot.map(q=>q.slice()),h=m.def.half;
      if(st.tr){const f=new Float32Array(N*N).fill(1);for(let i=0;i<st.tr.length;i++){const a=st.tr[Math.max(0,i-1)],b=st.tr[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/m.cell));for(let s=0;s<=n;s++){const c=this.cellOf(m,a[0]+(b[0]-a[0])*s/n,a[1]+(b[1]-a[1])*s/n),x=c%N,z=(c/N)|0;for(let j=-2;j<3;j++)for(let q=-2;q<3;q++)if(x+q>=0&&x+q<N&&z+j>=0&&z+j<N){const e=(z+j)*N+x+q,v=Math.max(Math.abs(q),Math.abs(j))<2?.33:.6;if(v<f[e])f[e]=v}}}
        for(let l=0;l<3;l++)for(let c=0;c<N*N;c++)tot[l][c]*=f[c]}
      if(st.gap)for(let l=0;l<3;l++)for(let c=0;c<N*N;c++){const v=F.sam[l][c];if(v>.05)tot[l][c]+=2*v+.03}
      if(st.path)for(let c=0;c<N*N;c++){const x=(c%N+.5)*m.cell-h,z=(((c/N)|0)+.5)*m.cell-h,d=Engine.off(st.path,x,z),v=d<4000?0:.4+.8*Math.min(1,(d-4000)/12000);if(v)for(let l=0;l<3;l++)tot[l][c]+=v}
      const v={...F,tot,nets:new Map()};C.unshift({k,v});C.length=Math.min(C.length,3);return v}
    const key=JSON.stringify([st.spots,st.map,st.variant,st.team,st.era,st.phase,st.kills,st.learn,st.dead,st.P,st.mv,st.fl,st.ter]);
    if(this.fk===key)return this.fv;
    const m=this.maps[st.map],P=st.P,T=this.threats(st),F=this.fighters(st),{sam:sam0,qa,qb,net}=this.samField(st,m,P,T),sam=this.flown(st,m,this.learn(st,m,sam0),F),tot=[0,1,2].map(()=>new Float32Array(N*N));this.net=net;
    /* ter: Wasser und flaches Land bevorzugen. Berge kosten extra, weil man sie im Tiefflug kaum sauber fliegen kann */
    const fa=P.a2a?.8:1,ter=st.ter||0;
    for(let c=0;c<N*N;c++){const rg=Math.min(1,m.r[c]/900);
      tot[0][c]=sam[0][c]+F.f[c]*.05*fa+(m.wa[c]?0:.004+.03*rg+(ter?.006*ter+.07*ter*Math.max(0,rg-.12):0));
      tot[1][c]=sam[1][c]+F.f[c]*.11*fa;
      tot[2][c]=sam[2][c]+F.f[c]*.10*fa}
    this.fk=key;return this.fv={T,F,sam,tot,m,qa,qb};
  }
  /* Stellen, an denen es schon einmal schiefging: wie eine Stellung mit gut 5 km Wirkung, in jeder Hoehe */
  learn(st,m,sam){if(!st.learn?.length)return sam;const o=sam.map(a=>a.slice()),s=4500,R=Math.ceil(2.6*s/m.cell);
    /* vierter Wert: erst ab dieser Flugebene */for(const [x,z,w,lv=0] of st.learn){const ci=Math.floor((x+m.def.half)/m.cell),cj=Math.floor((z+m.def.half)/m.cell);for(let j=Math.max(0,cj-R);j<=Math.min(N-1,cj+R);j++)for(let i=Math.max(0,ci-R);i<=Math.min(N-1,ci+R);i++){const d2=((i+.5)*m.cell-m.def.half-x)**2+((j+.5)*m.cell-m.def.half-z)**2,v=.17*w*Math.exp(-d2/(2*s*s));if(v>.002)for(let l=lv;l<3;l++)o[l][j*N+i]+=v}}
    return o}
  /* Erfahrung aus allen gezaehlten Fluegen (flights.js, 48x48 Felder). Drei Dinge:
     Wege der Gegner ersetzen die Schaetzung, je mehr es davon gibt. Wo mehr verloren gehen als im Schnitt der Karte, steigt die Gefahr.
     Wo viele tief sicher durchkamen, sinkt sie, aber nur im Tiefflug und hoechstens um ein Drittel */
  flown(st,m,sam,F){const X=this.FL;if(!st.fl||!X||X.id!==st.fl)return sam;const n=48,Q=X.q||=(()=>{const g=X.g,col=i=>g.map(a=>a?a[i]:0),K=[.06,.24,.4,.24,.06],bl=a=>{const t=new Float32Array(n*n),o=new Float32Array(n*n);
        for(let j=0;j<n;j++)for(let i=0;i<n;i++)for(let d=-2;d<3;d++){const q=i+d;if(q>=0&&q<n)t[j*n+i]+=a[j*n+q]*K[d+2]}for(let j=0;j<n;j++)for(let i=0;i<n;i++)for(let d=-2;d<3;d++){const q=j+d;if(q>=0&&q<n)o[j*n+i]+=t[q*n+i]*K[d+2]}return o},sum=a=>a.reduce((p,v)=>p+v,0),
        C=[0,1,2,3,4,5,6].map(col),V=[0,1,2,3,4,5,6].map(i=>bl(C[i])),pass=sum(C[0])+sum(C[1])+sum(C[4]),loss=sum(C[2])+sum(C[3])+sum(C[5]),base=(loss+3)/(pass+300),up=[0,1,2].map(()=>new Float32Array(n*n)),dn=new Float32Array(n*n);
      for(let c=0;c<n*n;c++){const own=V[0][c]+V[1][c];for(let l=0;l<3;l++){const k=V[5][c]+(l?V[3][c]:V[2][c])+.5*(l?V[2][c]:V[3][c]),r=(k+base*14)/(V[4][c]+own+14)/base;up[l][c]=.045*Math.min(3,Math.max(0,r-1.4))}
        const r=(V[2][c]+.5*V[5][c]+base*14)/(V[0][c]+14)/base;dn[c]=1-.35*Math.max(0,1-r)*V[0][c]/(V[0][c]+12)}
      const E=V[6],tot=sum(C[6]),srt=[...E].filter(v=>v>.02).sort((a,b)=>a-b),top=srt[Math.floor(srt.length*.9)]||1,fo=E.map(v=>v/top),w=Math.min(.85,tot/(tot+260)),lines=[];
      /* Hauptrichtungen: Bloecke von 4x4 Feldern, in denen die Gegner ueberwiegend gleich fliegen */
      for(let J=0;J<12;J++)for(let I=0;I<12;I++){let e=0,x=0,z=0,cx=0,cz=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++){const c=(J*4+j)*n+I*4+i,a=g[c];if(a&&a[6]){e+=a[6];x+=a[7];z+=a[8];cx+=(I*4+i+.5)*a[6];cz+=(J*4+j+.5)*a[6]}}if(e)lines.push({e,x:cx/e,z:cz/e,dx:x/e,dz:z/e,s:Math.hypot(x,z)/e})}
      lines.sort((a,b)=>b.e-a.e);return{up,dn,fo,w,lines:lines.filter(l=>l.e>=6&&l.s>.35).slice(0,16)}})();
    const o=sam.map(a=>a.slice()),at=(a,c)=>{const x=((c%N)+.5)*n/N-.5,z=(((c/N)|0)+.5)*n/N-.5,i=Math.max(0,Math.min(n-2,Math.floor(x))),j=Math.max(0,Math.min(n-2,Math.floor(z))),u=Math.max(0,Math.min(1,x-i)),v=Math.max(0,Math.min(1,z-j));return(a[j*n+i]*(1-u)+a[j*n+i+1]*u)*(1-v)+(a[(j+1)*n+i]*(1-u)+a[(j+1)*n+i+1]*u)*v};
    /* gleich viel Verkehr wie in der Schaetzung, nur an den beobachteten Stellen */
    let s0=0,s1=0;const fo=new Float32Array(N*N);for(let c=0;c<N*N;c++){s0+=Math.min(1,F.f[c]);s1+=fo[c]=at(Q.fo,c)}const sc=s1?s0/s1:0;
    for(let c=0;c<N*N;c++){o[0][c]=o[0][c]*at(Q.dn,c)+at(Q.up[0],c);o[1][c]+=at(Q.up[1],c);o[2][c]+=at(Q.up[2],c);F.f[c]=F.f[c]*(1-Q.w)+Math.min(1.15,fo[c]*sc)*Q.w}
    const cl=2*m.def.half/n,h=m.def.half,mx=Q.lines[0]?.e||1;F.w=Q.w;F.lines=[...F.lines.map(l=>({...l,w:l.w*(1-Q.w)})),...Q.lines.map(l=>{const k=cl*2.1/Math.hypot(l.dx,l.dz),x=l.x*cl-h,z=l.z*cl-h;return{a:[x-l.dx*k,z-l.dz*k],b:[x+l.dx*k,z+l.dz*k],w:Q.w*(.65+.5*l.e/mx)+.2}})];return o}
  /* Gefahr durch Luftabwehr. Haengt nicht an der Spielphase. Faellt nur eine Stellung weg, wird sie abgezogen statt alles neu zu rechnen */
  samField(st,m,P,T){
    const base=JSON.stringify([st.spots,st.map,st.variant,st.team,st.era,P,st.mv]),dead=(st.dead||[]).slice().sort((a,b)=>a-b),dk=dead.join(),C=this.sc||=[];
    const hit=C.find(q=>q.base===base&&q.dk===dk&&q.m===m);if(hit){C.splice(C.indexOf(hit),1);C.unshift(hit);return hit}
    // Radarverbund: Raketen mit eigenem Suchkopf treffen auch hinter dem Berg, wenn ein anderes Radar das Ziel sieht
    const RD=[];this.obs(st).forEach((o,i)=>{if(o.t!==st.team&&!o.me&&['ewr','sam_l','sam_s'].includes(o.k)&&!dead.includes(i))RD.push([o.x,o.z,o.k==='ewr'?70000:40000])});
    const linked=T.some(t=>t.k==='arh'&&t.r>=28000),rk=linked?RD.join('|'):'',tk=t=>t.oi+t.k,have=new Set(T.map(tk));
    const old=C.find(q=>q.base===base&&q.m===m&&q.rk===rk&&T.every(t=>q.ids.has(tk(t)))&&q.T.length-T.length<=6);
    const mk=()=>[0,1,2].map(()=>new Float32Array(N*N)),cp=q=>q.map(a=>a.slice()),sam=old?cp(old.sam):mk(),qa=old?cp(old.qa):mk(),qb=old?cp(old.qb):mk();
    let net=old?.net;if(!net){net=[0,1,2].map(()=>new Uint8Array(N*N));
      if(linked)for(const [x0,z0,R] of RD){const pol=this.polar(m,x0,z0,R);for(let c=0;c<N*N;c++)for(let l=0;l<3;l++){if(net[l][c])continue;const x=l?(c%N+.5)*m.cell-m.def.half:m.lx[c],z=l?(((c/N)|0)+.5)*m.cell-m.def.half:m.lz[c];if(Math.hypot(x-x0,z-z0)<R&&this.see(pol,x,z,this.alt(m,l,c)))net[l][c]=1}}}
    this.net=net;const g=old?-1:1;
    for(const t of old?old.T.filter(t=>!have.has(tk(t))):T){const am=g*(t.k==='sarh'||t.k==='arh'?(t.o.k==='ship'?.88:.6):0);
      this.each(m,t,P,[0,1,2],(c,l,v,sx,sz)=>{sam[l][c]+=g*v;if(am){qa[l][c]+=v*am*(sx*sx-sz*sz);qb[l][c]+=v*am*2*sx*sz}})}
    if(old)for(const a of sam)for(let c=0;c<a.length;c++)if(a[c]<1e-5)a[c]=0;
    const r={base,dk,m,rk,T,ids:have,sam,qa,qb,net};C.unshift(r);C.length=Math.min(C.length,3);return r}
  /* Abstand eines Punkts zu einem Linienzug */
  static off(L,x,z){let d=1e9;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));d=Math.min(d,Math.hypot(a[0]+dx*u-x,a[1]+dz*u-z))}return d}
  /* Luecken: Stellen auf dem tiefen Hinweg, an denen es links und rechts rot ist, auf dem Weg selbst aber gruen oder gelb */
  gaps(F,legs){const m=F.m,S=F.sam[0],h=m.def.half,red=(x,z)=>Math.abs(x)<h&&Math.abs(z)<h&&S[this.cellOf(m,x,z)]>=.05,out=[];let cur=null,s0=0;const end=()=>{if(cur&&cur.b-cur.a>=1500)out.push(cur);cur=null};
    for(const l of legs){if(l.ph)break;if(l.l||l.l0){end();s0+=l.d;continue}const n=Math.max(1,Math.round(l.d/500)),dx=(l.b[0]-l.a[0])/l.d,dz=(l.b[1]-l.a[1])/l.d;
      for(let i=0;i<n;i++){const s=(i+.5)/n*l.d,x=l.a[0]+dx*s,z=l.a[1]+dz*s,w=[0,0];if(!red(x,z))for(const q of[0,1]){const g=q?1:-1;for(let e=400;e<=9000;e+=400)if(red(x+dz*g*e,z-dx*g*e)){w[q]=e;break}}
        if(!w[0]||!w[1]){if(cur&&s0+s-cur.b>1500)end();continue}
        const y=S[this.cellOf(m,x,z)]>=.012?1:0;cur||={a:s0+s,b:0,w:1e9,y:0};cur.b=s0+s;cur.y=Math.max(cur.y,y);if(w[0]+w[1]<cur.w){cur.w=w[0]+w[1];cur.p=[[x-dz*w[0],z+dx*w[0]],[x+dz*w[1],z-dx*w[1]]];cur.at=s0+s}}
      s0+=l.d}
    end();return out.sort((a,b)=>a.w-b.w).slice(0,3).sort((a,b)=>a.at-b.at).map(g=>({w:g.w,y:g.y,at:Math.round(g.at),len:Math.round(g.b-g.a),p:g.p.map(q=>q.map(Math.round))}))}
  /* Kilometer in roter Zone auf dem tiefen Hinweg */
  redKm(F,legs){let k=0;for(const l of legs)if(!l.ph&&!l.l&&!l.l0){const n=Math.max(1,Math.round(l.d/500));for(let i=0;i<n;i++){const u=(i+.5)/n;if(F.sam[0][this.cellOf(F.m,l.a[0]+(l.b[0]-l.a[0])*u,l.a[1]+(l.b[1]-l.a[1])*u)]>=.05)k+=l.d/n}}return Math.round(k)}
  cellOf(m,x,z){const f=v=>Math.max(0,Math.min(N-1,Math.floor((v+m.def.half)/m.cell)));return f(z)*N+f(x)}
  /* Dijkstra ueber Zellen x Ebenen. src: [[Knoten,Kosten]] */
  dijkstra(F,src,w,{rev=0,stop=null}={}){
    /* rev: rueckwaerts gerechnet, dist ist dann der Weg vom Knoten zur Quelle. stop: fertig, sobald diese Knoten stehen */
    const m=F.m,NN=N*N,n=NN*3,dist=new Float32Array(n).fill(1e9),prev=new Int32Array(n).fill(-1),pure=new Float32Array(n),km=m.cell/1000;
    const A=m.def.area,h=m.def.half,ax0=Math.max(1,Math.ceil((A[0]+h)/m.cell)),az0=Math.max(1,Math.ceil((A[1]+h)/m.cell)),ax1=Math.min(N-2,Math.floor((A[2]+h)/m.cell)),az1=Math.min(N-2,Math.floor((A[3]+h)/m.cell));
    const B=.012/w;let cap=1<<17,hp=new Int32Array(cap),hk=new Float64Array(cap),len=0;
    const push=(k,v)=>{if(len===cap){cap*=2;const a=new Int32Array(cap),b=new Float64Array(cap);a.set(hp);b.set(hk);hp=a;hk=b}let i=len++;while(i>0){const p=(i-1)>>1;if(hk[p]<=k)break;hp[i]=hp[p];hk[i]=hk[p];i=p}hp[i]=v;hk[i]=k};
    const pop=()=>{const v=hp[0],L=--len;if(L){const lk=hk[L],lv=hp[L];let i=0;for(;;){let c=2*i+1;if(c>=L)break;if(c+1<L&&hk[c+1]<hk[c])c++;if(hk[c]>=lk)break;hp[i]=hp[c];hk[i]=hk[c];i=c}hp[i]=lv;hk[i]=lk}return v};
    for(const [s,c] of src)if(c<dist[s]){dist[s]=c;push(c,s)}
    const done=new Uint8Array(n),K=DIRS.length,dn=DIRS.map(D=>D[1]*N+D[0]),dc=DIRS.map(D=>D[2]*km),da=DIRS.map(D=>(D[0]*D[0]-D[1]*D[1])/(D[0]*D[0]+D[1]*D[1])/2),db=DIRS.map(D=>D[0]*D[1]/(D[0]*D[0]+D[1]*D[1]));
    let left=0;const want=stop&&new Uint8Array(n);if(stop)for(const u of stop)if(!want[u]){want[u]=1;left++}
    while(len){const u=pop();if(done[u])continue;done[u]=1;if(want&&want[u]&&!--left)break;const l=(u/NN)|0,c=u-l*NN,i=c%N,j=(c/N)|0,du=dist[u],pu=pure[u],o=l*NN,tl=F.tot[l],xa=F.qa[l],xb=F.qb[l],t0=tl[c],a0=xa[c],b0=xb[c];
      for(let y=0;y<K;y++){const a=i+DIRS[y][0],b=j+DIRS[y][1];if(a<ax0||a>ax1||b<az0||b>az1)continue;
        const q=c+dn[y],v=o+q;if(done[v])continue;const g=(t0+tl[q])/2+(a0+xa[q])*da[y]+(b0+xb[q])*db[y],r=g>0?dc[y]*g:0,nd=du+dc[y]*B+r;if(nd<dist[v]){dist[v]=nd;prev[v]=u;pure[v]=pu+r;push(nd,v)}}
      for(let e=-1;e<2;e+=2){const k=l+e;if(k<0||k>2)continue;const fr=rev?k:l,to=rev?l:k,need=to>fr?(fr?14:9):(fr===2?9:5),nc=Math.max(2,Math.round(need/km));
        for(let q=0;q<8;q++){const D=DIRS[q],s=Math.max(1,Math.round(nc/D[2])),a=i+D[0]*s,b=j+D[1]*s;if(a<ax0||a>ax1||b<az0||b>az1)continue;
          const v=k*NN+b*N+a;if(done[v])continue;let t=0;
          if(rev)for(let y=1;y<=s;y++)t+=F.tot[y<=s/2?k:l][c+dn[q]*(s-y)];else for(let y=1;y<=s;y++)t+=F.tot[y<=s/2?l:k][c+dn[q]*y];
          const r=dc[q]*t,nd=du+dc[q]*s*B+r+(to>fr?.02:.004);if(nd<dist[v]){dist[v]=nd;prev[v]=u;pure[v]=pu+r;push(nd,v)}}}}
    return {dist,prev,pure};
  }
  /* Wegenetz von allen Startfeldern (oder rueckwaerts zu allen Plaetzen). Es gilt fuer jedes Ziel und jede Waffe */
  net_(st,F,w,home){
    if(home)st={...st,spawn:-2};const S=this.spawns(st,F),src=S.map(([o])=>[this.cellOf(F.m,o.x,o.z),0]),k=[w,home?1:0,...src.map(q=>q[0])].join(),C=F.nets||=new Map();
    let G=C.get(k);if(!G){if(C.size>9)C.delete(C.keys().next().value);G=this.dijkstra(F,src,w,{rev:home});C.set(k,G)}return G}
  /* Abwurf-/Startpunkte: [Ebene, minKm, maxKm, Sichtlinie noetig] */
  static release(k,w){
    const r=(w&&w.r||0)/1000,lo=(w&&w.l||0)/1000;
    switch(k){
      case'arm':return w&&w.far?[[0,6,12,1],[1,10,Math.min(32,r*.35),1],[2,15,Math.min(50,r*.45),1]]:[[0,5,11,1],[1,8,13,1]];
      case'glide':{const f=Math.max(.45,Math.min(1,((w&&w.v||1200)-300)/900));return[[0,0,8*f,0],[1,8*f,22*f,0],[2,20*f,50*f,0]]}
      case'cruise':return[[0,10,Math.min(60,r*.5),0],[1,10,Math.min(80,r*.6),0],[2,15,Math.min(100,r*.7),0]];
      case'gps':return[[0,0,3.5,0],[1,4,11,0],[2,9,19,0]];
      case'lgb':case'tv':return[[0,0,2.5,1],[1,3,8,1],[2,7,13,1]];
      case'agm':return[[0,2,Math.max(3.5,Math.min(9,r*.4)),1],[1,3,Math.max(5,Math.min(18,r*.6)),1]];
      case'rocket':return[[0,1,3,1]];
      case'asm':return[[0,6,Math.max(8,Math.min(35,r*.5)),0],[1,8,Math.max(10,Math.min(60,r*.6)),0]];
      /* Atombombe: nie aus dem Tiefflug, sonst erwischt einen die eigene Explosion */
      /* schnelle Jets kommen tief an, ziehen gut 6 km vorher steil hoch und werfen oben ab. Langsame Bomber muessen lange vorher steigen */
      case'nuke':return[...((w&&w.v||0)>=800?[[0,4.5,7,0]]:[]),[1,0,6,0],[2,0,8,0]];
      case'bomb':return[[0,0,2.5,0],[1,0,4.5,0]];
      default:return[[0,0,1.5,0]]; // Hochwiderstandsbomben, Streubomben
    }}
  /* o.way: eigener Punkt, dorthin wird geflogen statt nur bis auf Waffenreichweite */
  relOf(st,o,L){return o.way?[[0,0,.7,0],[1,0,.7,0],[2,0,.7,0]]:Engine.release(L.k,{...L.w,far:this.isArh(st,o)})}
  relCells(F,st,o,rel){
    const m=F.m,out=[],see=rel.filter(q=>q[3]).map(q=>q[2]*1000),/* nur so weit rechnen, wie die Waffe eine Sichtlinie braucht */pol=see.length?this.polar(m,o.x,o.z,Math.ceil((Math.max(...see,m.cell*1.05)+500)/1e4)*1e4):null;
    for(const [l,a,b,los] of rel){const R=Math.ceil(b*1000/m.cell)+1,cc=this.cellOf(m,o.x,o.z),ci=cc%N,cj=(cc/N)|0;
      const lo=Math.max(0,a*1000-m.cell*.6),hi=Math.max(b*1000,m.cell*1.05);
      for(let j=Math.max(1,cj-R);j<=Math.min(N-2,cj+R);j++)for(let i=Math.max(1,ci-R);i<=Math.min(N-2,ci+R);i++){
        const c=j*N+i,x=(i+.5)*m.cell-m.def.half,z=(j+.5)*m.cell-m.def.half,d=Math.hypot(x-o.x,z-o.z);
        if(d<lo||d>hi)continue;if(los&&d>1500&&!this.see(pol,x,z,this.alt(m,l,c)+(l===0?120:0)))continue;
        out.push([l*N*N+c,d])}}
    return out;
  }
  spawns(st,F){if(st.from&&st.spawn!==-2)return[[{x:st.from[0],z:st.from[1],k:'pos',t:st.team},-1]];const up=i=>!(st.dead&&st.dead.includes(i)),all=this.obs(st).map((o,i)=>[o,i]).filter(([o,i])=>o.t===st.team&&(o.k==='airfield'||o.k==='main'||st.P?.cv&&o.c==='aircraftcarrier')),ok=all.filter(([,i])=>up(i)),L=ok.length?ok:all,fr=st.not?.length&&st.spawn!==-2?L.filter(([,i])=>!st.not.includes(i)):L,q=st.spawn==null||st.spawn<0?fr:L.filter(([,i])=>st.spawn===i);return q.length?q:L}
  /* eg 0: Rueckweg egal. Dann zaehlt nur der Hinweg, und das Risiko wiegt weniger schwer, weil Sterben kaum etwas kostet */
  static av(st){return st.eg===0?.6:.9}
  /* Bewertet alle Ziele: Risiko fuer An- und Abflug, Lohnenswertes zuerst */
  /* Wie weit man zum Zielen aus dem Tiefflug hoch muss, in km Flugstrecke. Bei der Atombombe zaehlt nur, was vor dem Abwurf noch gefaehrlich wird: aufschalten und Raketenflug dauern laenger als das Hochziehen */
  pop(F,u,k){if(u>=N*N)return 0;return F.sam[1][u]*({arm:1,glide:1.6,cruise:1.2,gps:1.6,agm:2.6,lgb:3.5,tv:3,rocket:1.1,nuke:3.2,bomb:2.8,cluster:1,drag:0,asm:.5}[k]??2)*.6}
  /* Wer beschiesst Munition, die auf dieses Ziel fliegt? Laut Spieldaten schuetzt jede Einheit einen Umkreis (i: Art, Reichweite, Schutzradius) */
  guard(st,o){
    const D=this.data,by=[];let g=0;
    this.obs(st).forEach((q,oi)=>{if(q.t===st.team||st.dead&&st.dead.includes(oi)||!q.e)return;const d=q===o?0:q.p&&!o.p?Math.min(...this.shipPts(q.p).map(p=>Math.hypot(p[0]-o.x,p[1]-o.z))):Math.hypot(q.x-o.x,q.z-o.z);
      for(const [u,n] of D.comps[q.e[st.era]]){const I=(D.aa[u]?.i||[]).filter(i=>d<=i[2]).map(i=>[{gun:.7,ir:.3,saclos:.8,sarh:.5,arh:.65}[i[0]],i]).sort((a,b)=>b[0]-a[0]);if(!I.length)continue;
        const v=(I[0][0]+I.slice(1).reduce((a,b)=>a+b[0]*.5,0))*n**.7;g+=v;by.push({oi,u,n,d:Math.round(d),r:Math.max(...I.map(i=>i[1][1])),k:I[0][1][0],v:+v.toFixed(2)})}});
    return{g,by:by.sort((a,b)=>b.v-a.v)};
  }
  /* Anteil der Munition, der durchkommt (geschaetzt aus Spieldaten und Berichten von Spielern) */
  static pass(g,k,small){return Math.exp(-3.8*(1-Math.exp(-g/3.8))*.55*({glide:1,cruise:.9,tv:.85,gps:.8,lgb:.75,arm:.7,asm:.7,agm:.6,bomb:.35,nuke:.35,rocket:.25,drag:.12,cluster:.12,gun:0}[k]??.5)*(small?.35:1))}
  shoot(st,o,c){const G=this.guard(st,o),n=c.n||1,p=Engine.pass(G.g,c.k,c.w?.s);return{p:+p.toFixed(3),n,hit:1-(1-p)**n,need:p>.97?1:Math.max(1,Math.ceil(Math.log(.2)/Math.log(1-p))),by:G.by.slice(0,4),g:+G.g.toFixed(2)}}
  /* Eignung der Waffe: wie einfach, wie wirksam gegen dieses Ziel */
  fit(st,o,role,c){
    const k=c.k,n=c.n||1,heavy=(c.w.m||0)>=60,ease={arm:1,glide:.95,gps:.92,cruise:.95,agm:.55,lgb:.35,tv:.4,rocket:.92,nuke:.85,drag:.85,cluster:.85,bomb:.62,asm:1}[k]||.5;
    const T={sead:{arm:1,glide:.95,gps:.9,cruise:.9,agm:.8,lgb:.8,tv:.8,rocket:.85,drag:.9,cluster:.95,bomb:.85},cas:{glide:.8,gps:.7,cruise:.6,agm:.9,lgb:.8,tv:.8,rocket:.95,drag:.75,cluster:1,bomb:.65},depot:{glide:1,gps:1,cruise:1,agm:.5,lgb:1,tv:1,rocket:.5,drag:1,cluster:.35,bomb:1},field:{glide:.95,gps:1,cruise:.8,agm:.15,lgb:.9,tv:.9,rocket:.12,drag:1,cluster:.2,bomb:1},sea:{asm:1,agm:.6,lgb:.7,tv:.7,rocket:.3,drag:.6,bomb:.7}}[role];
    let e=k==='nuke'?1:T[k]||.3;const sp=o.sp?o.sp[st.era]:0;
    if(role==='sead'&&sp&&(k==='bomb'||k==='drag'||k==='cluster'))e*=sp<=120?1.1:sp<=140?.85:.55;
    if(k==='rocket')e*=Math.min(1,.35+n*(heavy?.12:.02));
    if(k==='bomb'||k==='drag'||k==='gps'||k==='glide')e*=Math.min(1,.6+n*.1);
    if(k!=='gun')e*=.15+.85*this.shoot(st,o,c).hit;
    return ease*e;
  }
  cands(st,o,roles){const role=Engine.roleFor(o.k),b=this.band(st,o);return(roles[role]||[]).filter(c=>c.b==null||c.b===b)}
  /* Risiko nur bis zum Abwurf */
  static inR(r){let s=r.pop;for(const l of r.legs)if(!l.ph)s+=l.rs+l.rf;return s}
  /* geschaetzte Punkte je Minute: Punkte x Trefferwirkung x Chance anzukommen, geteilt durch Anflug und 2,5 min fuer Spawn und Start.
     Zaehlt der Rueckweg, kommen Heimflug und 1,5 min Nachladen dazu */
  static ppm(st,pts,fit,risk,km){const t=km/((st.P.v0||900)*.85/60);return +(pts*fit*Math.exp(-risk*.9)/(2.5+t+(st.eg===0?0:t+1.5))).toFixed(1)}
  /* wie viel Munition ein Ziel mindestens bekommt */
  static use(c,need,o){const n=c.n||1;if(o&&(o.k==='airfield'||o.k==='main'))return n;if(o&&(o.k==='cover'||o.k==='spaa'))return c.k==='gun'?0:Math.min(n,{drag:2,bomb:2,rocket:Math.ceil(n/5)}[c.k]??1);const b={arm:2,asm:2,gps:2,glide:2,drag:4,bomb:3,rocket:Math.ceil(n/3)}[c.k]??1;return c.k==='gun'?0:Math.min(n,Math.max(b,Math.min(need,b*3)))}
  /* Flugfelder halten viel aus: volle Wirkung erst ab geschaetzt 4 t Bomben. left: was in einer Kette noch uebrig ist */
  worth(st,o,c,left){const f=this.fit(st,o,Engine.roleFor(o.k),c);return(o.k==='airfield'||o.k==='main')&&c.k!=='nuke'?f*Math.min(1,(left??c.n??1)*(c.w.m||0)/4000):f}
  static KT=['sam_s','sam_l','ewr','fuel','ammo','base','airfield','main','strong','cover','spaa','mlrs','tbm','coast'];
  foe(st,o,i){return o.t!==st.team&&!(o.me&&!o.live)&&(Engine.KT.includes(o.k)||o.live&&['convoy','column','ship'].includes(o.k))&&!(st.dead&&st.dead.includes(i))}
  /* Mehrere Ziele in einem Flug: vom Abwurfpunkt weiter zum naechsten lohnenden Ziel, solange dieselbe Waffe reicht.
     Was schon getroffen ist, gilt fuer den Rest als zerstoert */
  chain(st,oi,roles,f,max=3){
    const O=this.obs(st),id=c=>JSON.stringify([c.f,c.k,c.n,c.w]),c0=this.cands(st,O[oi],roles).find(c=>c.f===f);if(!c0||c0.k==='nuke')return null;const r0=this.best2(st,oi,c0);if(!r0)return null;
    const v=(st.P.v0||900)*.85/60,out=[],add=(i,r,c,u)=>{const o=O[i];out.push({oi:i,use:u,risk:+Engine.inR(r).toFixed(3),km:+(r.dIn/1000).toFixed(1),pts:this.points(st,o),fit:+this.worth(st,o,c,u).toFixed(2),inn:r.inn.map(p=>[Math.round(p.x),Math.round(p.z),p.l]),rel:r.rel})};
    let left=c0.k==='gun'?1:c0.n||1;const u0=Engine.use(c0,this.shoot(st,O[oi],c0).need,O[oi]);add(oi,r0,c0,u0);left-=u0;const lim=st.eg===0?1.4:.9;
    while(out.length<max&&left>0){const z=out[out.length-1].rel,s={...st,path:null,tr:null,not:null,gap:null,mv:null,spawn:null,from:[z.x,z.z],dead:[...(st.dead||[]),...out.map(q=>q.oi)]},F=this.field(s),G=this.net_(s,F,2.4),C=[];
      O.forEach((o,j)=>{if(!this.foe(s,o,j))return;const d=Math.hypot(o.x-z.x,o.z-z.z)/1000;if(d>70)return;const c=this.cands(s,o,roles).find(c=>id(c)===id(c0));if(!c)return;const af=o.k==='airfield'||o.k==='main',u=af?left:Engine.use(c,this.shoot(s,o,c).need,o);if(u>left||af&&left*(c.w.m||0)<900)return;
        let b=1e9,bu=0;for(const [q] of this.relCells(F,s,o,this.relOf(s,o,c))){const w=G.dist[q]+this.pop(F,q,c.k);if(w<b){b=w;bu=q}}if(b>=1e8)return;const rk=G.pure[bu]+this.pop(F,bu,c.k);C.push({j,c,u,g:this.points(s,o)*this.worth(s,o,c,u)*Math.exp(-rk*.9)/(1+d/v)})});
      let top=null;for(const q of C.sort((a,b)=>b.g-a.g).slice(0,5)){const r=this.best2(s,q.j,q.c);if(!r)continue;const k=Engine.inR(r);if(k>lim||r.dIn>8e4)continue;const g=this.points(s,O[q.j])*this.worth(s,O[q.j],q.c,q.u)*Math.exp(-k*.9)/(.8+r.dIn/1000/v);if(!top||g>top.g)top={...q,r,g}}
      if(!top)break;add(top.j,top.r,top.c,top.u);left-=top.u}
    if(out.length<2)return null;
    /* Erwartung: jedes weitere Ziel zaehlt nur, wenn man bis dahin noch fliegt */
    const sum=L=>{let a=0,e=0,t=2.5;for(const q of L){a+=q.risk;t+=q.km/v+(q===L[0]?0:.3);e+=q.pts*q.fit*Math.exp(-a*.9)}return e/(t+(st.eg===0?0:L[0].km/v+1.5))};
    const one=sum(out.slice(0,1));while(out.length>1&&sum(out)<one*.95)out.pop();return out.length<2?null:{f,left,s:out,ppm:+sum(out).toFixed(1),one:+one.toFixed(1)}}
  /* Welche Stellung zuerst? Jede, die auf dem Weg gefaehrlich ist, einmal weglassen und neu planen */
  openers(st,oi,roles,f){
    const O=this.obs(st),L=this.cands(st,O[oi],roles),c=L.find(c=>c.f===f)||L[0];if(!c)return[];const s0={...st,path:null,tr:null,not:null},r=this.best2(s0,oi,c);if(!r||r.risk<.25)return[];const w={},T=this.field(s0).T,rp=r.rel;
    for(const l of r.legs)if(!l.ph||st.eg!==0)for(const q of l.seen)w[q.oi]=(w[q.oi]||0)+l.rs/l.seen.length;
    for(const t of T){const d=Math.min(...t.pts.map(p=>Math.hypot(p[0]-rp.x,p[1]-rp.z)));if(d<t.r)w[t.oi]=(w[t.oi]||0)+r.pop*(1-d/t.r)*.5}
    const res=[];for(const i of Object.keys(w).map(Number).filter(i=>i!==oi&&O[i]&&O[i].k!=='airfield'&&O[i].k!=='main'&&!(O[i].me&&!O[i].live)).sort((a,b)=>w[b]-w[a]).slice(0,6)){const q=this.best2({...s0,dead:[...(st.dead||[]),i]},oi,c);if(!q)continue;const g=r.risk-q.risk;if(g>Math.max(.12,r.risk*.12))res.push({oi:i,gain:+g.toFixed(3),from:r.risk,to:q.risk,red:[r.red,q.red]})}
    return res.sort((a,b)=>b.gain-a.gain).slice(0,3)}
  rank(st,roles){
    const F=this.field(st),W=2.4,av=Engine.av(st),mk=JSON.stringify([this.fk,st.spawn,st.not,st.from,st.mv,roles,st.eg]);if(this.mk===mk)return this.mv;
    const G=this.net_(st,F,W),res=[],SP=this.spawns(st,F);
    this.obs(st).forEach((o,oi)=>{
      if(o.t===st.team||o.me&&!o.live||![...(o.live?['convoy','column','ship']:[]),'sam_s','sam_l','ewr','fuel','ammo','base','airfield','main','strong','cover','spaa','mlrs','tbm','coast'].includes(o.k)||st.dead&&st.dead.includes(oi))return;
      const role=Engine.roleFor(o.k),pts=this.points(st,o),far=this.isArh(st,o);let top=null;
      for(const c of this.cands(st,o,roles)){let b=1e9,bu=0;
        for(const [u] of this.relCells(F,st,o,Engine.release(c.k,{...c.w,far}))){const v=G.dist[u]+this.pop(F,u,c.k);if(v<b){b=v;bu=u}}
        if(b>=1e8)continue;const rk=G.pure[bu]*(st.eg===0?1:1.8)+this.pop(F,bu,c.k),q=pts**.6*this.fit(st,o,role,c)*Math.exp(-rk*av);if(!top||q>top.score)top={oi,risk:rk,pts,role,c,f:c.f,score:q,ir:G.pure[bu]+this.pop(F,bu,c.k)}}
      if(top){top.km=Math.min(...SP.map(([q])=>Math.hypot(q.x-o.x,q.z-o.z)))*1.25/1000;top.ppm=Engine.ppm(st,pts,this.worth(st,o,top.c),top.ir,top.km);res.push(top)}
    });
    res.sort((a,b)=>b.score-a.score);
    // die besten Ziele genau nachrechnen, damit Liste und Route dasselbe sagen
    for(const q of new Set([...res.slice(0,8),...[...res].sort((a,b)=>b.ppm-a.ppm).slice(0,8)])){const o=this.obs(st)[q.oi],r=this.best2(st,q.oi,q.c);if(r){q.risk=r.risk;q.km=Math.round(r.dIn/1000);q.ppm=Engine.ppm(st,q.pts,this.worth(st,o,q.c),Engine.inR(r),r.dIn/1000);q.score=q.pts**.6*this.fit(st,o,q.role,q.c)*Math.exp(-q.risk*av)}}
    for(const q of res)delete q.c;
    res.sort((a,b)=>b.score-a.score);this.mk=mk;return this.mv=res;
  }
  band(st,o){const C=this.data.comps[o.e[st.era]],b=[];for(const [u] of C){const a=this.data.aa[u];if(a){if(o.k==='ewr')b.push(...a.sb);else if(!/chusam|samp/.test(u)&&a.w.length||/radar_(5n63|snr|an_mpq_(33|46|53))|fcs/.test(u))b.push(...a.tb)}}return b.includes(8)?8:b.includes(6)?6:5}
  isArh(st,o){return this.data.comps[o.e[st.era]].some(([u])=>(this.data.aa[u]||{w:[]}).w.some(w=>w.k==='arh'))}
  static roleFor(k){return k==='ship'?'sea':k==='convoy'||k==='column'?'cas':k==='sam_s'||k==='sam_l'||k==='ewr'?'sead':k==='airfield'||k==='main'?'field':k==='strong'||k==='cover'||k==='spaa'||k==='mlrs'||k==='tbm'||k==='coast'?'cas':'depot'}
  points(st,o){
    const C=this.data.comps[o.e[st.era]];let p=0;
    for(const [u,n] of C)p+=n*(/radar|fcs/.test(u)&&(o.k==='sam_s'||o.k==='sam_l')?100:/launcher/.test(u)?30:/hq_11|spyder/.test(u)?30:o.k==='ewr'?30:20);
    if(o.k==='airfield'||o.k==='main')p=1000;if(o.k==='fuel'||o.k==='ammo'||o.k==='base')p+=30;if(o.k==='strong')p+=25;if(o.k==='mlrs'||o.k==='tbm')p=30;if(o.k==='coast')p=30;return p||20;
  }
  /* Komplette Route */
  route(st,oi,L,mode){
    const w={safe:2.4,alt:2,fast:.45}[mode]||1.6,F=this.field(st),m=F.m,o=this.obs(st)[oi];
    const S=this.spawns(st,F),rel=this.relOf(st,o,L),R=this.relCells(F,st,o,rel);if(!R.length)return null;
    const G=st.avoid?this.dijkstra(F,S.map(([q])=>[this.cellOf(m,q.x,q.z),0]),w,{stop:R.map(q=>q[0])}):this.net_(st,F,w);
    let best=-1,bc=1e9;for(const [u,d] of R){const c=G.dist[u]+(o.way?0:this.pop(F,u,L.k))+d/1000*.0015;if(c<bc){bc=c;best=u}}
    if(best<0||bc>=1e8)return null;
    const path=[];for(let u=best;u>=0;u=G.prev[u])path.push(u);path.reverse();
    // Abflug ab Abwurfpunkt zu einem beliebigen eigenen Platz: rueckwaerts von den Plaetzen gerechnet
    const goal=this.obs(st),start=S.map(([q,i])=>[Math.abs(this.cellOf(m,q.x,q.z)-path[0]%(N*N)),i]).sort((a,b)=>a[0]-b[0])[0][1],so=start<0?{x:st.from[0],z:st.from[1]}:goal[start];
    if(st.eg===0){const inn=this.simplify(F,path);inn[0].x=so.x;inn[0].z=so.z;const z=inn[inn.length-1];if(o.way){z.x=o.x;z.z=o.z}return this.describe(st,F,{oi,o,inn,out:[{...z}],start,home:-1,L,mode})}
    const FB=st.path?this.field({...st,path:null}):F,homes=this.spawns({...st,spawn:-2},F),B=st.avoid?this.dijkstra(F,homes.map(([q])=>[this.cellOf(m,q.x,q.z),0]),w,{rev:1,stop:[best]}):this.net_(st,FB,w,1);
    const back=[];if(B.dist[best]<1e8)for(let u=best;u>=0;u=B.prev[u])back.push(u);else back.push(best);
    const hb=back[back.length-1]%(N*N),ho=homes.map(([q,i])=>[Math.abs(this.cellOf(m,q.x,q.z)-hb),i]).sort((a,b)=>a[0]-b[0])[0][1];
    const h=goal[ho];
    const inn=this.simplify(F,path),out=this.simplify(FB,back);
    inn[0].x=so.x;inn[0].z=so.z;out[out.length-1].x=h.x;out[out.length-1].z=h.z;
    if(o.way){const z=inn[inn.length-1];z.x=out[0].x=o.x;z.z=out[0].z=o.z}
    return this.describe(st,F,{oi,o,inn,out,start,home:ho,L,mode});
  }
  /* die sicherere von zwei Planungen: normal und mit dem Blick auf Luecken in der roten Zone */
  best2(st,oi,L){const a=this.route(st,oi,L,'safe');if(!a||a.red<500||st.path)return a;const b=this.route({...st,gap:1},oi,L,'safe');return b&&b.risk<a.risk?b:a}
  /* Vergleich der eigenen Startfelder fuer dieses Ziel: einmal rueckwaerts vom Abwurfpunkt rechnen */
  starts(st,oi,L){
    const F=this.field(st),m=F.m,o=this.obs(st)[oi],src=this.relCells(F,st,o,this.relOf(st,o,L)).map(([u,d])=>[u,(o.way?0:this.pop(F,u,L.k))+d/1000*.0015]);
    if(!src.length)return[];const pu=new Map(src),SP=this.spawns({...st,spawn:null,from:null},F),G=this.dijkstra(F,src,2.4,{rev:1,stop:SP.map(([q])=>this.cellOf(m,q.x,q.z))});
    return SP.map(([q,i])=>{const c=this.cellOf(m,q.x,q.z);let km=0,u=c;if(G.dist[c]>=1e8)return null;while(G.prev[u]>=0){const v=G.prev[u],A=this.pt(m,u),B=this.pt(m,v);km+=Math.hypot(A.x-B.x,A.z-B.z)/1000;u=v}
      return{i,risk:+(G.pure[c]+pu.get(u)).toFixed(3),km:Math.round(km)}}).filter(Boolean).sort((a,b)=>a.risk-b.risk);
  }
  pt(m,u){const l=(u/(N*N))|0,c=u-l*N*N;return l===0?{x:m.lx[c],z:m.lz[c],l}:{x:(c%N+.5)*m.cell-m.def.half,z:(((c/N)|0)+.5)*m.cell-m.def.half,l}}
  segCost(F,a,b,l){const m=F.m,d=Math.hypot(b.x-a.x,b.z-a.z)||1,n=Math.max(1,Math.ceil(d/m.cell*1.5)),ux=(b.x-a.x)/d,uz=(b.z-a.z)/d,ca=ux*ux-uz*uz,cb=2*ux*uz;let s=0;for(let k=0;k<=n;k++){const X=a.x+(b.x-a.x)*k/n,Z=a.z+(b.z-a.z)*k/n,c=this.cellOf(m,X,Z);if(l===0){const ex=this.H(m,X,Z)-m.g0[c];if(ex>15)s+=(F.sam[1][c]*.3+.002)*Math.min(1,ex/60)}s+=F.tot[l][c]+F.qa[l][c]*ca+F.qb[l][c]*cb}return s/(n+1)*d/1000}
  simplify(F,path){
    const m=F.m,P=path.map(u=>this.pt(m,u)),out=[P[0]];let i=0;
    while(i<P.length-1){
      let best=i+1;const l=P[i+1].l;let acc=0;
      if(P[i+1].l!==P[i].l){i++;out.push({...P[i]});continue}
      for(let k=i+1;k<P.length&&P[k].l===l;k++){acc+=this.segCost(F,P[k-1],P[k],l);const c=this.segCost(F,P[i],P[k],l),d=Math.hypot(P[k].x-P[i].x,P[k].z-P[i].z)/1000;if(c<=acc*1.1+.012)best=k;else if(k-best>14)break;if(d>60)break}
      i=best;out.push({...P[i]})}
    // doppelte Punkte nach Ebenenwechsel entfernen
    return out.filter((p,i)=>!(i&&i<out.length-1&&Math.hypot(p.x-out[i-1].x,p.z-out[i-1].z)<1&&p.l===out[i-1].l));
  }
  /* Etappen mit sichtbaren und verdeckten Stellungen, Gesamtrisiko und Hoehenprofil */
  describe(st,F,r){
    const pop=r.o.way?0:this.pop(F,(q=>q.l*N*N+this.cellOf(F.m,q.x,q.z))(r.inn[r.inn.length-1]),r.L.k);
    const m=F.m,T=F.T,legs=[],prof=[];let dist=0,risk=0,fr=0,sr=0;
    const pol=T.map(t=>t.pts.map(p=>({h0:this.H(m,p[0],p[1])+12,p:null}))),see=(ti,pi,x,z,al)=>{const q=pol[ti][pi],t=T[ti],p=t.pts[pi];return this.see(q.p||=this.polar(m,p[0],p[1],t.r),x,z,al)};
    const go=(pts,ph)=>{for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=Math.hypot(b.x-a.x,b.z-a.z);
      if(d<1){continue}
      const la=a.l,l=b.l,n=Math.max(2,Math.ceil(d/400)),seen={},hid={},ux=(b.x-a.x)/d,uz=(b.z-a.z)/d,ca=ux*ux-uz*uz,cb=2*ux*uz;let nt=0,sea=0,val=0,rs=0,rf=0,mxg=-1e9;
      for(let k=0;k<=n;k++){const f=k/n,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f,c=this.cellOf(m,x,z),g=this.H(m,x,z);mxg=Math.max(mxg,g);
        const lw=m.wa[c]?SEA:LAND;if(m.wa[c])sea++;{const n5=[c,c-3,c+3,c-3*N,c+3*N].filter(q=>q>=0&&q<N*N);val+=n5.reduce((q,e)=>q+m.g[e],0)/n5.length-m.g0[c]}if((f<.5?la:b.l)===0&&this.net[0][c])nt++;const HL=q=>q===0?g+lw:Math.max(g+lw,this.alt(m,q,c)),l=f<.5?la:b.l,al=HL(la)+(HL(b.l)-HL(la))*f;let lock=0;
        T.forEach((t,ti)=>t.pts.forEach((p,pi)=>{const dd=Math.hypot(x-p[0],z-p[1],al-pol[ti][pi].h0);if(dd>this.reach(t,l)||dd<t.min*.8)return;const v=see(ti,pi,x,z,al),B=v?seen:hid;if(!B[ti]||B[ti]>dd)B[ti]=dd;if(v&&this.low(t,st.P,dd)>.4)lock=Math.max(lock,t.k==='sarh'||t.k==='arh'?(l===0?1:3):t.k==='gun'?1:2)}));
        rs+=(F.sam[l][c]+F.qa[l][c]*ca+F.qb[l][c]*cb)/(n+1)*d/1000;rf+=F.F.f[c]*(l?.105:.05)/(n+1)*d/1000;
        prof.push([Math.round(dist+d*f),Math.round(g),Math.round(al),lock,ph,+F.F.f[c].toFixed(2)])}
      dist+=d;risk+=rs+rf;sr+=rs;fr+=rf;
      const lst=B=>Object.entries(B).map(([ti,dd])=>({oi:T[ti].oi,k:T[ti].k,u:T[ti].u,d:Math.round(dd)})).sort((p,q)=>p.d-q.d);
      legs.push({ph,a:[a.x,a.z],b:[b.x,b.z],l,l0:la,d:Math.round(d),hdg:Math.round((Math.atan2(b.x-a.x,b.z-a.z)*180/Math.PI+360)%360),seen:lst(seen),hid:lst(hid).filter(q=>!Object.keys(seen).some(s=>T[s].oi===q.oi)),rs:+rs.toFixed(3),rf:+rf.toFixed(3),gmax:Math.round(mxg),sea:sea/(n+1)>.7?1:0,val:Math.round(val/(n+1)),net:nt/(n+1)>.2&&Object.keys(hid).some(ti=>T[ti].k==='arh'&&T[ti].r>=28000&&!seen[ti])?1:0})}};
    go(r.inn,0);const mark=dist;go(r.out,1);
    const rp=r.inn[r.inn.length-1];
    return{red:this.redKm(F,legs),gaps:this.gaps(F,legs),oi:r.oi,mode:r.mode,start:r.start,home:r.home,inn:r.inn,out:r.out,legs,prof,dist:Math.round(dist),dIn:Math.round(mark),risk:+(risk+pop).toFixed(3),pop:+pop.toFixed(3),sam:+(sr+pop).toFixed(3),air:+fr.toFixed(3),rel:{x:rp.x,z:rp.z,l:rp.l,d:Math.round(Math.hypot(rp.x-r.o.x,rp.z-r.o.z)),hdg:Math.round((Math.atan2(r.o.x-rp.x,r.o.z-rp.z)*180/Math.PI+360)%360)}};
  }
  plan(st,oi,roles,force){
    const o=this.obs(st)[oi],role=Engine.roleFor(o.k),alts=[];
    for(const c of this.cands(st,o,roles)){const r=this.best2(st,oi,c);if(r)alts.push({f:c.f,k:c.k,risk:r.risk,d:r.rel.d,l:r.rel.l,s:this.fit(st,o,role,c)*Math.exp(-r.risk*Engine.av(st)),ic:this.shoot(st,o,c),c})}
    alts.sort((a,b)=>b.s-a.s);const pick=alts.find(a=>a.f===force)||alts[0];if(!pick)return{routes:[],alts:[]};
    const L=pick.c,routes=this.variants(st,oi,L),starts=st.path?[]:this.starts(st,oi,L);for(const a of alts)delete a.c;return{routes,alts,starts,f:pick.f};
  }
  /* Teamplanung: fuer jeden Mitspieler alle brauchbaren Waffen gegen dieses Ziel mit Risiko, Weg und Abfangquote.
     bait: Punkt am Rand der Reichweite, an dem einer das Radar beschaeftigt, abseits des Angriffswegs */
  team(st,oi,list){
    const m=[];let far=null;for(const q of list){const s={...st,P:q.P,from:q.from||null,not:q.not||null,spawn:q.from?null:q.spawn??null},o=this.obs(s)[oi],role=Engine.roleFor(o.k),L=[];
      for(const c of this.cands(s,o,q.roles)){const r=this.route(s,oi,c,'safe');if(!r)continue;const i=this.shoot(s,o,c),inn=r.legs.filter(a=>a.ph===0).reduce((a,b)=>a+b.d,0);L.push({f:c.f,k:c.k,n:c.n||1,m:c.w?.m||0,risk:r.risk,d:r.rel.d,l:r.rel.l,way:Math.round(inn),p:i.p,hit:i.hit,fit:this.fit(s,o,role,c),start:r.start});if(r.rel.l===0||!far)far=r.inn[Math.max(0,r.inn.length-2)]}
      m.push({id:q.id,o:L})}
    const s0={...st,P:list[0].P,from:null},F=this.field(s0),o=this.obs(s0)[oi],g=this.guard(s0,o);let bait=null;
    /* Das Ziel selbst, sonst die staerkste Stellung, die es deckt */
    const T=F.T.filter(t=>t.k!=='gun'&&t.r>=6000&&(t.oi===oi||Math.hypot(t.pts[0][0]-o.x,t.pts[0][1]-o.z)<t.r)).sort((a,b)=>(b.oi===oi)-(a.oi===oi)||b.r-a.r)[0];
    if(T){const c=T.pts[0],own=this.spawns({...s0,spawn:null},F).map(([q])=>q).sort((a,b)=>Math.hypot(a.x-c[0],a.z-c[1])-Math.hypot(b.x-c[0],b.z-c[1]))[0],A=F.m.def.area,R=Math.min(T.r*.88,38000),b0=Math.atan2(own.x-c[0],own.z-c[1]),ai=far?Math.atan2(far.x-c[0],far.z-c[1]):b0;let bs=1e9;
      for(let a=-100;a<=100;a+=10){const w=b0+a*Math.PI/180,x=c[0]+Math.sin(w)*R,z=c[1]+Math.cos(w)*R;if(x<A[0]||x>A[2]||z<A[1]||z>A[3])continue;const sep=Math.abs(Math.atan2(Math.sin(w-ai),Math.cos(w-ai)))*180/Math.PI,u=this.cellOf(F.m,x,z),v=F.sam[1][u]*9+(sep<45?(45-sep)/25:0)+Math.abs(a)/220;if(v<bs){bs=v;bait=[Math.round(x),Math.round(z),Math.round(Math.max(1500,this.alt(F.m,1,u))),T.oi]}}}
    return{g:+g.g.toFixed(2),by:g.by.slice(0,4),bait,m}}
  /* welcher Anteil des Hinwegs verlaeuft auf dem bekannten Weg */
  along(tr,r){let on=0,al=0;for(const l of r.legs)if(!l.ph){const n=Math.max(1,Math.ceil(l.d/2000));for(let i=0;i<n;i++){const u=(i+.5)/n,x=l.a[0]+(l.b[0]-l.a[0])*u,z=l.a[1]+(l.b[1]-l.a[1])*u;al+=l.d/n;for(let j=1;j<tr.length;j++){const a=tr[j-1],b=tr[j],dx=b[0]-a[0],dz=b[1]-a[1],q=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(a[0]+dx*q-x,a[1]+dz*q-z)<3500){on+=l.d/n;break}}}}return al?+(on/al).toFixed(2):0}
  /* Strecke nochmal: Ziele nah am geflogenen Weg (st.tr), die hoechstens etwa so gefaehrlich sind wie das letzte.
     Vergleichswert ist das geplante Risiko (ref) oder das des wirklich geflogenen Wegs, je nachdem was hoeher war */
  again(st,roles,g,ref){
    const F=this.field(st),m=F.m,tr=st.tr,O=this.obs(st);let own=0;
    for(let i=1;i<tr.length;i++){const a=tr[i-1],b=tr[i],c=this.cellOf(m,(a[0]+b[0])/2,(a[1]+b[1])/2),l=b[2]||0;own+=(F.sam[l][c]+F.F.f[c]*(l?.105:.05))*Math.hypot(b[0]-a[0],b[1]-a[1])/1000}
    const lim=Math.max(ref??0,Math.min(own,2.4),.25)*1.25+.12,L=[];
    O.forEach((o,oi)=>{if(o.t===st.team||o.me&&!o.live||st.dead&&st.dead.includes(oi)||o.k==='cover'||o.k==='spaa'&&!o.live)return;let d=g?Math.hypot(o.x-g[0],o.z-g[1]):1e9;const P=o.p?this.shipPts(o.p):[[o.x,o.z]];for(const p of P)for(let i=1;i<tr.length;i++){const a=tr[i-1],b=tr[i],dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));d=Math.min(d,Math.hypot(a[0]+dx*u-p[0],a[1]+dz*u-p[1]))}if(d<15e3)L.push([d,oi,o])});
    const res=[];for(const [d,oi,o] of L.sort((a,b)=>a[0]-b[0]).slice(0,16)){const role=Engine.roleFor(o.k),pts=this.points(st,o),last=g&&Math.hypot(o.x-g[0],o.z-g[1])<800?1:0;let top=null;
      /* das letzte Ziel steht noch: dafuer darf es vom anderen Feld aus auch schwerer sein */
      for(const c of this.cands(st,o,roles).slice(0,4)){const r=this.best2(st,oi,c);if(!r||r.risk>(last?lim*1.8+.3:lim))continue;const s=pts**.6*this.fit(st,o,role,c)*Math.exp(-r.risk*Engine.av(st));if(!top||s>top.s)top={oi,d:Math.round(d),pts,risk:r.risk,start:r.start,f:c.f,s,last,on:this.along(tr,r)}}
      if(top)res.push(top)}
    return res.sort((a,b)=>b.s-a.s).slice(0,3)}
  /* Atombombe: lohnende Ziele in drei Gruppen. pts zaehlt alles im Umkreis von 3 km mit, sea ist der Anteil des Hinwegs ueber Wasser */
  nukes(st,roles){
    const c=roles.sead?.find(q=>q.k==='nuke');if(!c)return[];const s=st.from?st:{...st,spawn:null},O=this.obs(s),F=this.field(s),G=this.net_(s,F,2.4),K=o=>o.k==='airfield'||o.k==='main'?'field':['sam_s','sam_l'].includes(o.k)?'sam':['convoy','column'].includes(o.k)&&o.n>3?'army':null;
    const val=o=>['convoy','column'].includes(o.k)&&o.n?o.n*20:this.points(s,o),E=O.map((o,oi)=>({o,oi})).filter(({o,oi})=>o.t!==s.team&&!(o.me&&!o.live)&&!(s.dead&&s.dead.includes(oi))),B={field:[],sam:[],army:[]};
    for(const {o,oi} of E){const k=K(o);if(!k)continue;let pts=0,more=0;for(const q of E)if(Math.hypot(q.o.x-o.x,q.o.z-o.z)<3000){pts+=val(q.o);if(q.oi!==oi&&q.o.k!=='cover')more++}
      let b=1e9;for(const [u] of this.relCells(F,s,o,Engine.release('nuke',c.w)))b=Math.min(b,G.dist[u]+this.pop(F,u,'nuke'));if(b<1e8)B[k].push({k,oi,o,pts,more,b})}
    const out=[];for(const k in B){const L=B[k].sort((a,b)=>k==='field'?a.b-b.b:b.pts**.6*Math.exp(-b.b*.6)-a.pts**.6*Math.exp(-a.b*.6)).slice(0,4).map(q=>{const r=this.best2(s,q.oi,c);if(!r)return null;let sea=0,up=0;for(const l of r.legs)if(!l.ph){if(l.sea)sea+=l.d;up=l.l||l.l0?up+l.d:0}sea/=Math.max(1,r.dIn);
        return{k,oi:q.oi,pts:q.pts,more:q.more,risk:r.risk,sea:+sea.toFixed(2),start:r.start,km:Math.round(r.dIn/1000),pop:Math.max(1,Math.round(((r.rel.l?up:0)+r.rel.d)/1000)),s:q.pts**.6*Math.exp(-r.risk*Engine.av(s))*(k==='field'?.75+.25*sea:1)*(.3+.7*this.shoot(s,q.o,c).hit)}}).filter(Boolean);out.push(...L.sort((a,b)=>b.s-a.s).slice(0,k==='field'?3:2))}
    return out}
  variants(st,oi,L){
    /* eigene Strecke: die gezeichnete und zum Vergleich die automatische */
    if(st.path){const o=this.route(st,oi,L,'safe'),s={...st,path:null},a=this.variants(s,oi,L).sort((x,y)=>x.risk-y.risk)[0];if(o)o.mode='own';if(a)a.mode='auto';return[o,a].filter(Boolean)}
    const A=this.route(st,oi,L,'safe');if(!A)return[];
    const mid=[];[A.inn].forEach(q=>{for(let i=1;i<q.length;i++){const a=q[i-1],b=q[i],n=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.z-a.z)/(2*this.maps[st.map].def.half*.035)));for(let k=0;k<n;k++){const x=a.x+(b.x-a.x)*(k+.5)/n,z=a.z+(b.z-a.z)*(k+.5)/n;const o=this.obs(st)[oi],s=A.inn[0],R=2*this.maps[st.map].def.half*.06;if(Math.hypot(x-o.x,z-o.z)>R&&Math.hypot(x-s.x,z-s.z)>R)mid.push([Math.round(x),Math.round(z)])}}});
    const B=this.route({...st,avoid:mid.slice(0,40)},oi,L,'alt'),C=this.route(st,oi,L,'fast'),G=this.route({...st,gap:1},oi,L,'safe');if(G)G.mode='gap';
    // Risiko der Ausweichroute ohne den kuenstlichen Aufschlag: describe() nutzt nur sam/fighter-Felder
    const all=[A,G&&G.red<A.red*.75-300&&G.risk<A.risk*1.7+.35||G&&G.risk<A.risk-.05?G:null,B&&B.risk<A.risk*2+.35?B:null,C].filter(Boolean),uniq=[];
    for(const r of all)if(!uniq.some(q=>Math.abs(q.dist-r.dist)<1500&&Math.abs(q.risk-r.risk)<.03&&q.start===r.start&&q.rel.l===r.rel.l))uniq.push(r);
    return uniq;
  }
  /* Karte der fliegbaren Zonen im Tiefflug. Klassen: 0 gruen, 1 gelb, 2 rot, 3 tiefrot, 4 dauerhaft tiefrot */
  static cls(v){return v<.012?0:v<.05?1:v<.12?2:3}
  zones(st){
    const F=this.field(st),m=F.m,h=m.def.half,A=m.def.area,NN=N*N,key=this.fk+'|'+st.spawn+'|'+st.not+'|'+st.from+'|'+st.P.cv+JSON.stringify(st.mv||0);if(this.zk===key)return this.zv;
    const rate=F.sam[0],perm=new Float32Array(NN),top=new Float32Array(NN).fill(1e5),by={};
    for(const t of F.T){
      if(t.o.k==='airfield'||t.o.k==='main')this.each(m,t,st.P,[0],(c,l,v)=>{perm[c]+=v});
      // Hoechste Flughoehe, bei der diese Stellung noch nichts sieht
      if(t.k!=='gun')for(const p of t.pts){const pol=this.polar(m,p[0],p[1],t.r),R=Math.ceil(t.r/m.cell),ci=Math.floor((p[0]+h)/m.cell),cj=Math.floor((p[1]+h)/m.cell);
        for(let j=Math.max(0,cj-R);j<=Math.min(N-1,cj+R);j++)for(let i=Math.max(0,ci-R);i<=Math.min(N-1,ci+R);i++){const e0=j*N+i,x=m.lx[e0],z=m.lz[e0],dx=x-p[0],dz=z-p[1],d=Math.hypot(dx,dz);if(d>t.r)continue;
          const c=j*N+i,a=Math.round((Math.atan2(dx,dz)/(2*Math.PI)+1)*AZ)%AZ,q=Math.max(0,pol.t[a*pol.n+Math.min(pol.n-1,Math.floor(d/STEP))]-m.g0[c]);if(q<top[c])top[c]=q}}}
    const S=this.spawns(st,F).map(([o])=>[this.cellOf(m,o.x,o.z),0]);
    const G=this.dijkstra({...F,tot:F.sam.map((q,l)=>q.map(v=>v+(l?.004:.001)))},S,2.4);
    const cls=new Uint8Array(NN),own=new Uint8Array(NN);let cnt=[0,0,0,0,0];
    for(let c=0;c<NN;c++){const x=(c%N+.5)*m.cell-h,z=(((c/N)|0)+.5)*m.cell-h;if(x<A[0]||x>A[2]||z<A[1]||z>A[3]){cls[c]=9;continue}
      const r=Math.min(G.pure[c],G.dist[c+NN]<1e8?G.pure[c+NN]:99);own[c]=Engine.cls(rate[c]);let k=Math.max(own[c],G.dist[c]>=1e8||r>2.4?3:r>1.3?2:r>.6?1:0);
      if(k===3&&Engine.cls(perm[c])===3)k=4;cls[c]=k;cnt[k]++}
    // Welche Stellung sperrt am meisten? Zaehlt Felder, die ohne sie eine Stufe besser waeren
    const grp={};for(const t of F.T)(grp[t.oi]||=[]).push(t);
    const open=[];for(const oi in grp){const a=new Map();for(const t of grp[oi])this.each(m,t,st.P,[0],(c,l,v)=>a.set(c,(a.get(c)||0)+v));let n=0;a.forEach((v,c)=>{if(cls[c]!==9&&own[c]>=2&&Engine.cls(rate[c]-v)<own[c])n++});if(n)open.push({oi:+oi,km2:Math.round(n*(m.cell/1000)**2)})}
    open.sort((a,b)=>b.km2-a.km2);const all=cnt.reduce((a,b)=>a+b,0);
    this.zk=key;return this.zv={n:N,cls,own:own.map((v,c)=>cls[c]===9?9:cls[c]===4?4:v),top,g:m.g0,cnt:cnt.map(v=>v/all),open:open.slice(0,12)};
  }
  /* Ein Punkt auf der Karte: Zone, Hoehe und wer schuld ist */
  probe(st,x,z){
    const Z=this.zones(st),F=this.fv,m=F.m,c=this.cellOf(m,x,z),gh=this.H(m,x,z),l0=gh+(m.wa[c]?SEA:LAND),by={};
    for(const t of F.T){let v=0,dd=1e9,sd=0,q0=null;const nt=t.k==='arh'&&t.r>=28000&&this.net[0][c];for(const p of t.pts){const pol=this.polar(m,p[0],p[1],t.r),d=Math.hypot(x-p[0],z-p[1]);if(d<t.r&&d<dd){dd=d;q0=p;if(d>=t.min*.8&&this.see(pol,x,z,l0))sd=1;else if(d>=t.min*.8&&nt&&!sd)sd=.45}}
      if(q0){const q=dd/t.r;v=sd&&dd<this.reach(t,0)?sd*this.lam(t,0,st.P)*(q<.6?1:1-(q-.6)*1.75)*this.low(t,st.P,dd):0;const b=by[t.oi]||={oi:t.oi,v:0,d:Math.round(dd),k:t.k};b.v+=v;if(sd===.45)b.net=1}}
    const w=Object.values(by).sort((a,b)=>b.v-a.v||a.d-b.d);
    const here=w.reduce((a,b)=>a+b.v,0);
    return{here:Engine.cls(here),dip:Math.round(gh-m.g0[c]),ld:Math.round(Math.hypot(m.lx[c]-x,m.lz[c]-z)),lh:Math.round((Math.atan2(m.lx[c]-x,m.lz[c]-z)*180/Math.PI+360)%360),cls:Z.cls[c],own:Engine.cls(F.sam[0][c]),top:Math.round(Z.top[c]),wa:m.wa[c],air:F.F.f[c],by:w.filter(q=>q.v>.004).slice(0,4),hid:w.filter(q=>q.v<=.004).length};
  }
  /* Live: Gefahr an einzelnen Punkten bei der wirklichen Flughoehe. p: [x,z,Hoehe ueber NN,Hoehe ueber Grund] (eine von beiden, sonst null) */
  look(st,p){const F=this.field(st),m=F.m,A=m.def.area,h=m.def.half;
    return p.map(([x,z,H,G])=>{if(Math.abs(x)>h||Math.abs(z)>h)return{l:0,out:1,v:0};const gh=Math.max(0,this.H(m,x,z)),alt=H==null?gh+Math.max(3,G):Math.max(H,gh+3),agl=alt-gh,l=agl<350?0:alt<6500?1:2,c=this.cellOf(m,x,z);let v=0,b=null,bv=0,top=1e5;
      for(const t of F.T){let sd=0,dd=1e9,mt=1e5;const net=t.k==='arh'&&t.r>=28000&&this.net[l][c];
        for(const q of t.pts){const d=Math.hypot(x-q[0],z-q[1]);if(d>=t.r)continue;if(d<dd)dd=d;if(d<t.min*.8)continue;const pol=this.polar(m,q[0],q[1],t.r),k=Math.min(pol.n-1,Math.floor(d/STEP)),az=Math.round((Math.atan2(x-q[0],z-q[1])/(2*Math.PI)+1)*AZ)%AZ,lim=pol.t[az*pol.n+k];if(t.k!=='gun'&&d<this.reach(t,0))mt=Math.min(mt,lim-gh);if(alt>=lim)sd=1;else if(net&&!sd)sd=.45}
        if(dd>1e8)continue;top=Math.min(top,mt);if(!sd||dd>=this.reach(t,l))continue;const q=dd/t.r,w=sd*this.lam(t,l,st.P)*(q<.6?1:1-(q-.6)*1.75)*this.low(t,st.P,dd);v+=w;if(w>bv){bv=w;b=[t.oi,Math.round(dd),t.k]}}
      let le=0;for(const[lx,lz,lw,lv=0]of st.learn||[]){if(l<lv)continue;const e=.17*lw*Math.exp(-((x-lx)**2+(z-lz)**2)/(2*4500**2));v+=e;if(e>.07)le=1}
      return{l:Engine.cls(v),v,b,le,agl:Math.round(agl),gh:Math.round(gh),top:Math.round(top),wa:m.wa[c],out:x<A[0]||x>A[2]||z<A[1]||z>A[3]?1:0}})}
  heat(st,l){const F=this.field(st);return{sam:F.sam[l].slice(),air:F.F.f.slice(),lines:F.F.lines,fw:F.F.w||0,n:N}}
}
if(typeof module!=='undefined')module.exports={Engine,N,HN};
else{const E=new Engine();onmessage=e=>{const q=e.data;let r;try{
  if(q.op==='init'){E.data=q.data;for(const k in E.data.maps)E.data.maps[k].id=k;r=1}
  if(q.op==='map'){E.setMap(q.id,E.data.maps[q.id],q.rgba);r=1}
  if(q.op==='drop'){E.drop(q.id);r=1}
  if(q.op==='flights'){E.FL={id:q.id,g:q.g};if(!q.id_)return;r=1}
  if(q.op==='rank')r=E.rank(q.st,q.roles);
  if(q.op==='plan')r=E.plan(q.st,q.oi,q.roles,q.force);
  if(q.op==='chain')r=E.chain(q.st,q.oi,q.roles,q.f);
  if(q.op==='openers')r=E.openers(q.st,q.oi,q.roles,q.f);
  if(q.op==='again')r=E.again(q.st,q.roles,q.g,q.ref);
  if(q.op==='nukes')r=E.nukes(q.st,q.roles);
  if(q.op==='team')r=E.team(q.st,q.oi,q.list);
  if(q.op==='zones')r=E.zones(q.st);
  if(q.op==='probe')r=E.probe(q.st,q.x,q.z);
  if(q.op==='look')r=E.look(q.st,q.p);
  if(q.op==='heat')r=E.heat(q.st,q.l);
  postMessage({id:q.id_,r})}catch(x){postMessage({id:q.id_,err:String(x&&x.stack||x)})}}}
