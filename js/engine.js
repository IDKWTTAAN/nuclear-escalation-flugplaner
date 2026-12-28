/* Routen- und Bedrohungsrechner. Laeuft als Web Worker (und unter Node fuer Tests).
   Koordinaten in Metern, x = Ost, z = Nord. Drei Flugebenen: 0 tief, 1 mittel, 2 hoch. */
'use strict';
const HN=1024, N=200, DIRS=[[1,0,1],[0,1,1],[-1,0,1],[0,-1,1],[1,1,1.4142],[1,-1,1.4142],[-1,1,1.4142],[-1,-1,1.4142],[2,1,2.236],[1,2,2.236],[-2,1,2.236],[-1,2,2.236],[2,-1,2.236],[1,-2,2.236],[-2,-1,2.236],[-1,-2,2.236]];
const LOW=50, STEP=300, AZ=720;
class Engine{
  constructor(){this.maps={};this.cache={}}
  setMap(id,def,rgba){ // rgba: Hoehenraster als RGBA-Bytes
    const h=new Float32Array(HN*HN),w=new Uint8Array(HN*HN);
    for(let i=0;i<HN*HN;i++){h[i]=rgba[i*4]*256+rgba[i*4+1];w[i]=rgba[i*4+2]>127?1:0}
    this.maps[id]={def,h,w};
    const m=this.maps[id],g=new Float32Array(N*N),r=new Float32Array(N*N),wa=new Uint8Array(N*N),c=2*def.half/N,k=HN/N;
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){let mx=0,mn=1e9,ws=0,n=0;
      for(let y=Math.floor(j*k);y<Math.min(HN,(j+1)*k);y++)for(let x=Math.floor(i*k);x<Math.min(HN,(i+1)*k);x++){const v=h[y*HN+x];mx=Math.max(mx,v);mn=Math.min(mn,v);ws+=w[y*HN+x];n++}
      g[j*N+i]=(mx+mn)/2;r[j*N+i]=mx-mn;wa[j*N+i]=ws>n/2?1:0}
    m.g=g;m.r=r;m.wa=wa;m.cell=c;
  }
  H(m,x,z){const s=HN/(2*m.def.half);let i=(x+m.def.half)*s,j=(z+m.def.half)*s;i=i<0?0:i>HN-1?HN-1:i|0;j=j<0?0:j>HN-1?HN-1:j|0;return m.h[j*HN+i]}
  alt(m,l,c){const g=m.g[c];return l===0?g+LOW:l===1?Math.max(2500,g+700):Math.max(9000,g+2500)}
  /* Sichtlinientabelle: ab welcher Hoehe (ueber NN) ist ein Ziel vom Radar aus sichtbar */
  polar(m,x,z,r){
    const key=m.def.id+'|'+Math.round(x)+'|'+Math.round(z)+'|'+r;if(this.cache[key])return this.cache[key];
    const n=Math.ceil(r/STEP),t=new Float32Array(AZ*n),h0=this.H(m,x,z)+12;
    for(let a=0;a<AZ;a++){const q=a/AZ*2*Math.PI,dx=Math.sin(q)*STEP,dz=Math.cos(q)*STEP;let s=-9;
      for(let k=1;k<=n;k++){t[a*n+k-1]=h0+s*k*STEP;const v=(this.H(m,x+dx*k,z+dz*k)-h0)/(k*STEP);if(v>s)s=v}}
    if(Object.keys(this.cache).length>400)this.cache={};
    return this.cache[key]={x,z,n,t,h0};
  }
  see(p,x,z,alt){const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),k=Math.min(p.n-1,Math.floor(d/STEP));let a=Math.round((Math.atan2(dx,dz)/(2*Math.PI)+1)*AZ)%AZ;return alt>=p.t[a*p.n+k]}
  threats(st){ // gegnerische Luftabwehr als Liste einzelner Waffen
    const D=this.data,mp=D.maps[st.map],out=[];
    mp.v[st.variant].forEach((o,oi)=>{
      if(o.t===st.team||st.dead&&st.dead.includes(oi))return;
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
    if(t.k==='saclos')v*=Math.min(1.25,Math.max(.4,(t.g||15)/25));
    if(t.k==='sarh'||t.k==='arh'){ if(l===0)v*=big?.16:.24; if(P.chaff)v*=.8; if(!P.rwr)v*=1.2; if(P.lo)v*=.45 }
    if(t.k==='ir'){v*=P.flare?.5:1.1; if(P.maw)v*=.75}
    if(t.k==='saclos'&&P.maw)v*=.88;
    v*=Math.min(1.35,Math.max(.7,1100/P.v0));
    return v;
  }
  reach(t,l){ // effektive Reichweite gegen tief fliegende Ziele ist bei Weitbereich-SAMs kleiner
    return l===0&&t.r>40000?40000:t.r}
  fighters(st){ // Schaetzmodell fuer die typischen Wege der Gegnerflieger
    const m=this.maps[st.map],ob=this.data.maps[st.map].v[st.variant],S=2*m.def.half,ph=st.phase;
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
  field(st){
    const key=JSON.stringify([st.map,st.variant,st.team,st.era,st.phase,st.kills,st.dead,st.P,st.avoid]);
    if(this.fk===key)return this.fv;
    const m=this.maps[st.map],P=st.P,T=this.threats(st),F=this.fighters(st);
    const sam=[0,1,2].map(()=>new Float32Array(N*N)),tot=[0,1,2].map(()=>new Float32Array(N*N));
    for(const t of T)for(const p of t.pts){
      const pol=this.polar(m,p[0],p[1],t.r),w=1/Math.sqrt(t.pts.length),R=Math.ceil(t.r/m.cell),ci=Math.floor((p[0]+m.def.half)/m.cell),cj=Math.floor((p[1]+m.def.half)/m.cell);
      const la=[0,1,2].map(l=>this.lam(t,l,P)*w);
      for(let j=Math.max(0,cj-R);j<=Math.min(N-1,cj+R);j++)for(let i=Math.max(0,ci-R);i<=Math.min(N-1,ci+R);i++){
        const c=j*N+i,x=(i+.5)*m.cell-m.def.half,z=(j+.5)*m.cell-m.def.half,d=Math.hypot(x-p[0],z-p[1]);
        for(let l=0;l<3;l++){const a=this.alt(m,l,c),R3=this.reach(t,l),d3=Math.hypot(d,a-pol.h0);
          if(d3>R3||d3<t.min*.8)continue;if(!this.see(pol,x,z,a))continue;
          const q=d3/R3;sam[l][c]+=la[l]*(q<.6?1:1-(q-.6)*1.75)}}
    }
    const fa=P.a2a?.8:1;
    for(let c=0;c<N*N;c++){const rg=Math.min(1,m.r[c]/900);
      tot[0][c]=sam[0][c]+F.f[c]*.05*fa+(m.wa[c]?0:.004+.03*rg);
      tot[1][c]=sam[1][c]+F.f[c]*.11*fa;
      tot[2][c]=sam[2][c]+F.f[c]*.10*fa}
    if(st.avoid)for(const p of st.avoid)for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i+.5)*m.cell-m.def.half,z=(j+.5)*m.cell-m.def.half,s=m.def.half*.075,d2=(x-p[0])**2+(z-p[1])**2;if(d2<s*s*4)for(let l=0;l<3;l++)tot[l][j*N+i]+=.05*Math.exp(-d2/(2*s*s))}
    this.fk=key;return this.fv={T,F,sam,tot,m};
  }
  cellOf(m,x,z){const f=v=>Math.max(0,Math.min(N-1,Math.floor((v+m.def.half)/m.cell)));return f(z)*N+f(x)}
  /* Dijkstra ueber Zellen x Ebenen. src: [[Knoten,Kosten]] */
  dijkstra(F,src,w){
    const m=F.m,n=N*N*3,dist=new Float32Array(n).fill(1e9),prev=new Int32Array(n).fill(-1),pure=new Float32Array(n),km=m.cell/1000;
    const A=m.def.area,ax0=(A[0]+m.def.half)/m.cell,az0=(A[1]+m.def.half)/m.cell,ax1=(A[2]+m.def.half)/m.cell,az1=(A[3]+m.def.half)/m.cell;
    const B=.012/w,hp=[],hk=[]; // B: Grundkosten je km (Umweg kostet Zeit)
    const push=(k,v)=>{let i=hp.length;hp.push(v);hk.push(k);while(i>0){const p=(i-1)>>1;if(hk[p]<=k)break;hp[i]=hp[p];hk[i]=hk[p];i=p}hp[i]=v;hk[i]=k};
    const pop=()=>{const v=hp[0],lk=hk.pop(),lv=hp.pop(),L=hp.length;if(L){let i=0;for(;;){let c=2*i+1;if(c>=L)break;if(c+1<L&&hk[c+1]<hk[c])c++;if(hk[c]>=lk)break;hp[i]=hp[c];hk[i]=hk[c];i=c}hp[i]=lv;hk[i]=lk}return v};
    for(const [s,c] of src)if(c<dist[s]){dist[s]=c;push(c,s)}
    const done=new Uint8Array(n),NN=N*N;
    while(hp.length){const u=pop();if(done[u])continue;done[u]=1;const l=(u/NN)|0,c=u-l*NN,i=c%N,j=(c/N)|0,du=dist[u],tl=F.tot[l];
      for(const D of DIRS){const a=i+D[0],b=j+D[1];if(a<1||b<1||a>=N-1||b>=N-1||a<ax0||a>ax1||b<az0||b>az1)continue;
        const q=b*N+a,v=l*NN+q;if(done[v])continue;const nd=du+D[2]*km*(B+(tl[c]+tl[q])/2);if(nd<dist[v]){dist[v]=nd;prev[v]=u;pure[v]=pure[u]+D[2]*km*(tl[c]+tl[q])/2;push(nd,v)}}
      for(const k of [l-1,l+1]){if(k<0||k>2)continue;const need=k>l?(l?14:9):(l===2?9:5),nc=Math.max(2,Math.round(need/km));
        for(let q=0;q<8;q++){const D=DIRS[q],s=Math.max(1,Math.round(nc/D[2])),a=i+D[0]*s,b=j+D[1]*s;if(a<1||b<1||a>=N-1||b>=N-1||a<ax0||a>ax1||b<az0||b>az1)continue;
          const v=k*NN+b*N+a;if(done[v])continue;let t=0;for(let y=1;y<=s;y++){const e=(j+D[1]*y)*N+i+D[0]*y;t+=F.tot[y<=s/2?l:k][e]}
          const nd=du+D[2]*km*(s*B+t)+(k>l?.02:.004);if(nd<dist[v]){dist[v]=nd;prev[v]=u;pure[v]=pure[u]+D[2]*km*t;push(nd,v)}}}}
    return {dist,prev,pure};
  }
  /* Abwurf-/Startpunkte: [Ebene, minKm, maxKm, Sichtlinie noetig] */
  static release(k,w){
    const r=(w&&w.r||0)/1000,lo=(w&&w.l||0)/1000;
    switch(k){
      case'arm':return w&&w.far?[[0,6,12,1],[1,10,Math.min(32,r*.35),1],[2,15,Math.min(50,r*.45),1]]:[[0,5,11,1],[1,8,13,1]];
      case'glide':return[[0,0,8,0],[1,8,22,0],[2,20,50,0]];
      case'cruise':return[[0,10,Math.min(60,r*.5),0],[1,10,Math.min(80,r*.6),0],[2,15,Math.min(100,r*.7),0]];
      case'gps':return[[0,0,3.5,0],[1,4,11,0],[2,9,19,0]];
      case'lgb':case'tv':return[[0,0,2.5,1],[1,3,8,1],[2,7,13,1]];
      case'agm':return[[0,2,Math.max(3.5,Math.min(9,r*.4)),1],[1,3,Math.max(5,Math.min(18,r*.6)),1]];
      case'rocket':return[[0,0,2.5,1]];
      case'bomb':return[[0,0,2.5,0],[1,0,4.5,0]];
      default:return[[0,0,1.5,0]]; // Hochwiderstandsbomben, Streubomben
    }}
  relCells(F,st,o,rel){
    const m=F.m,out=[],pol=this.polar(m,o.x,o.z,60000);
    for(const [l,a,b,los] of rel){const R=Math.ceil(b*1000/m.cell)+1,cc=this.cellOf(m,o.x,o.z),ci=cc%N,cj=(cc/N)|0;
      const lo=Math.max(0,a*1000-m.cell*.6),hi=Math.max(b*1000,m.cell*1.05);
      for(let j=Math.max(1,cj-R);j<=Math.min(N-2,cj+R);j++)for(let i=Math.max(1,ci-R);i<=Math.min(N-2,ci+R);i++){
        const c=j*N+i,x=(i+.5)*m.cell-m.def.half,z=(j+.5)*m.cell-m.def.half,d=Math.hypot(x-o.x,z-o.z);
        if(d<lo||d>hi)continue;if(los&&d>1500&&!this.see(pol,x,z,this.alt(m,l,c)+(l===0?120:0)))continue;
        out.push([l*N*N+c,d])}}
    return out;
  }
  spawns(st,F){return this.data.maps[st.map].v[st.variant].map((o,i)=>[o,i]).filter(([o,i])=>o.t===st.team&&(o.k==='airfield'||o.k==='main')&&(st.spawn==null||st.spawn===i))}
  /* Bewertet alle Ziele: Risiko fuer An- und Abflug, Lohnenswertes zuerst */
  rank(st,roles){
    const F=this.field(st),W=1.6,S=this.spawns(st,F);
    const key=this.fk+'|'+st.spawn;if(this.rk!==key){this.rk=key;this.rv=this.dijkstra(F,S.map(([o])=>[this.cellOf(F.m,o.x,o.z),0]),W)}
    const G=this.rv,res=[];
    this.data.maps[st.map].v[st.variant].forEach((o,oi)=>{
      if(o.t===st.team||!['sam_s','sam_l','ewr','fuel','ammo','base','airfield','main','strong','cover','spaa','mlrs','tbm','coast'].includes(o.k)||st.dead&&st.dead.includes(oi))return;
      const role=Engine.roleFor(o.k),L=role==='sead'&&roles['sead'+this.band(st,o)]||roles[role];if(!L)return;
      let b=1e9,bu=0;
      for(const [u] of this.relCells(F,st,o,Engine.release(L.k,{...L.w,far:this.isArh(st,o)})))if(G.dist[u]<b){b=G.dist[u];bu=u}
      if(b>=1e8)return;
      const pts=this.points(st,o),rk=G.pure[bu]*1.8;res.push({oi,risk:rk,pts:pts,role,L,score:pts**.6*Math.exp(-rk*.9)});
    });
    res.sort((a,b)=>b.score-a.score);
    // die besten Ziele genau nachrechnen, damit Liste und Route dasselbe sagen
    for(const q of res.slice(0,8)){const r=this.route(st,q.oi,q.L,'safe');if(r){q.risk=r.risk;q.score=q.pts**.6*Math.exp(-q.risk*.9)}}
    for(const q of res)delete q.L;
    res.sort((a,b)=>b.score-a.score);return res;
  }
  band(st,o){const C=this.data.comps[o.e[st.era]],b=[];for(const [u] of C){const a=this.data.aa[u];if(a){if(o.k==='ewr')b.push(...a.sb);else if(!/chusam|samp/.test(u)&&a.w.length||/radar_(5n63|snr|an_mpq_(33|46|53))|fcs/.test(u))b.push(...a.tb)}}return b.includes(8)?8:b.includes(6)?6:5}
  isArh(st,o){return this.data.comps[o.e[st.era]].some(([u])=>(this.data.aa[u]||{w:[]}).w.some(w=>w.k==='arh'))}
  static roleFor(k){return k==='sam_s'||k==='sam_l'||k==='ewr'?'sead':k==='airfield'||k==='main'?'field':k==='strong'||k==='cover'||k==='spaa'||k==='mlrs'||k==='tbm'||k==='coast'?'cas':'depot'}
  points(st,o){
    const C=this.data.comps[o.e[st.era]];let p=0;
    for(const [u,n] of C)p+=n*(/radar|fcs/.test(u)&&(o.k==='sam_s'||o.k==='sam_l')?100:/launcher/.test(u)?30:/hq_11|spyder/.test(u)?30:o.k==='ewr'?30:20);
    if(o.k==='airfield'||o.k==='main')p=1000;if(o.k==='fuel'||o.k==='ammo'||o.k==='base')p+=30;if(o.k==='strong')p+=25;if(o.k==='mlrs'||o.k==='tbm')p=30;if(o.k==='coast')p=30;return p||20;
  }
  /* Komplette Route */
  route(st,oi,L,mode){
    const w={safe:2.4,alt:2,fast:.45}[mode]||1.6,F=this.field(st),m=F.m,o=this.data.maps[st.map].v[st.variant][oi];
    const S=this.spawns(st,F),G=this.dijkstra(F,S.map(([q])=>[this.cellOf(m,q.x,q.z),0]),w);
    const rel=Engine.release(L.k,{...L.w,far:this.isArh(st,o)});
    let best=-1,bc=1e9;for(const [u,d] of this.relCells(F,st,o,rel)){const c=G.dist[u]+d/1000*.0015;if(c<bc){bc=c;best=u}}
    if(best<0)return null;
    const path=[];for(let u=best;u>=0;u=G.prev[u])path.push(u);path.reverse();
    // Abflug: eigene Karte ab Abwurfpunkt, zu einem beliebigen eigenen Platz
    const homes=this.spawns({...st,spawn:null},F),B=this.dijkstra(F,[[best,0]],w);
    let hb=-1,hc=1e9,ho=null;for(const [q,i] of homes){const c=this.cellOf(m,q.x,q.z);if(B.dist[c]<hc){hc=B.dist[c];hb=c;ho=i}}
    const back=[];for(let u=hb;u>=0;u=B.prev[u])back.push(u);back.reverse();
    const start=S.map(([q,i])=>[Math.abs(this.cellOf(m,q.x,q.z)-path[0]%(N*N)),i]).sort((a,b)=>a[0]-b[0])[0][1],so=this.data.maps[st.map].v[st.variant][start],h=this.data.maps[st.map].v[st.variant][ho];
    const inn=this.simplify(F,path),out=this.simplify(F,back);
    inn[0].x=so.x;inn[0].z=so.z;out[out.length-1].x=h.x;out[out.length-1].z=h.z;
    return this.describe(st,F,{oi,o,inn,out,start,home:ho,L,mode});
  }
  pt(m,u){const l=(u/(N*N))|0,c=u-l*N*N;return{x:(c%N+.5)*m.cell-m.def.half,z:(((c/N)|0)+.5)*m.cell-m.def.half,l}}
  segCost(F,a,b,l){const m=F.m,d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(d/m.cell*1.5));let s=0;for(let k=0;k<=n;k++){const c=this.cellOf(m,a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n);s+=F.tot[l][c]}return s/(n+1)*d/1000}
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
    const m=F.m,T=F.T,legs=[],prof=[];let dist=0,risk=0,fr=0,sr=0;
    const pol=T.map(t=>t.pts.map(p=>this.polar(m,p[0],p[1],t.r)));
    const go=(pts,ph)=>{for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=Math.hypot(b.x-a.x,b.z-a.z);
      if(d<1){continue}
      const la=a.l,l=b.l,n=Math.max(2,Math.ceil(d/400)),seen={},hid={};let rs=0,rf=0,mxg=-1e9;
      for(let k=0;k<=n;k++){const f=k/n,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f,c=this.cellOf(m,x,z),g=this.H(m,x,z);mxg=Math.max(mxg,g);
        const HL=q=>q===0?g+LOW:Math.max(g+LOW,this.alt(m,q,c)),l=f<.5?la:b.l,al=HL(la)+(HL(b.l)-HL(la))*f;let lock=0;
        T.forEach((t,ti)=>t.pts.forEach((p,pi)=>{const dd=Math.hypot(x-p[0],z-p[1],al-pol[ti][pi].h0);if(dd>this.reach(t,l)||dd<t.min*.8)return;const v=this.see(pol[ti][pi],x,z,al),B=v?seen:hid;if(!B[ti]||B[ti]>dd)B[ti]=dd;if(v)lock=Math.max(lock,t.k==='sarh'||t.k==='arh'?(l===0?1:3):t.k==='gun'?1:2)}));
        rs+=F.sam[l][c]/(n+1)*d/1000;rf+=F.F.f[c]*(l?.105:.05)/(n+1)*d/1000;
        prof.push([Math.round(dist+d*f),Math.round(g),Math.round(al),lock,ph,+F.F.f[c].toFixed(2)])}
      dist+=d;risk+=rs+rf;sr+=rs;fr+=rf;
      const lst=B=>Object.entries(B).map(([ti,dd])=>({oi:T[ti].oi,k:T[ti].k,u:T[ti].u,d:Math.round(dd)})).sort((p,q)=>p.d-q.d);
      legs.push({ph,a:[a.x,a.z],b:[b.x,b.z],l,l0:la,d:Math.round(d),hdg:Math.round((Math.atan2(b.x-a.x,b.z-a.z)*180/Math.PI+360)%360),seen:lst(seen),hid:lst(hid).filter(q=>!Object.keys(seen).some(s=>T[s].oi===q.oi)),rs:+rs.toFixed(3),rf:+rf.toFixed(3),gmax:Math.round(mxg),sea:m.w[Math.floor(((a.z+b.z)/2+m.def.half)*HN/2/m.def.half)*HN+Math.floor(((a.x+b.x)/2+m.def.half)*HN/2/m.def.half)]})}};
    go(r.inn,0);const mark=dist;go(r.out,1);
    const rp=r.inn[r.inn.length-1];
    return{oi:r.oi,mode:r.mode,start:r.start,home:r.home,inn:r.inn,out:r.out,legs,prof,dist:Math.round(dist),dIn:Math.round(mark),risk:+risk.toFixed(3),sam:+sr.toFixed(3),air:+fr.toFixed(3),rel:{x:rp.x,z:rp.z,l:rp.l,d:Math.round(Math.hypot(rp.x-r.o.x,rp.z-r.o.z)),hdg:Math.round((Math.atan2(r.o.x-rp.x,r.o.z-rp.z)*180/Math.PI+360)%360)}};
  }
  plan(st,oi,L){
    const A=this.route(st,oi,L,'safe');if(!A)return[];
    const mid=[];[A.inn].forEach(q=>{for(let i=1;i<q.length;i++){const a=q[i-1],b=q[i],n=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.z-a.z)/(2*this.maps[st.map].def.half*.035)));for(let k=0;k<n;k++){const x=a.x+(b.x-a.x)*(k+.5)/n,z=a.z+(b.z-a.z)*(k+.5)/n;const o=this.data.maps[st.map].v[st.variant][oi],s=A.inn[0],R=2*this.maps[st.map].def.half*.06;if(Math.hypot(x-o.x,z-o.z)>R&&Math.hypot(x-s.x,z-s.z)>R)mid.push([Math.round(x),Math.round(z)])}}});
    const B=this.route({...st,avoid:mid.slice(0,40)},oi,L,'alt'),C=this.route(st,oi,L,'fast');
    // Risiko der Ausweichroute ohne den kuenstlichen Aufschlag: describe() nutzt nur sam/fighter-Felder
    const all=[A,B&&B.risk<A.risk*2+.35?B:null,C].filter(Boolean),uniq=[];
    for(const r of all)if(!uniq.some(q=>Math.abs(q.dist-r.dist)<1500&&Math.abs(q.risk-r.risk)<.03&&q.start===r.start&&q.rel.l===r.rel.l))uniq.push(r);
    return uniq;
  }
  heat(st,l){const F=this.field(st);return{sam:F.sam[l].slice(),air:F.F.f.slice(),lines:F.F.lines,n:N}}
}
if(typeof module!=='undefined')module.exports={Engine,N,HN};
else{const E=new Engine();onmessage=e=>{const q=e.data;let r;try{
  if(q.op==='init'){E.data=q.data;for(const k in E.data.maps)E.data.maps[k].id=k;r=1}
  if(q.op==='map'){E.setMap(q.id,E.data.maps[q.id],q.rgba);r=1}
  if(q.op==='rank')r=E.rank(q.st,q.roles);
  if(q.op==='plan')r=E.plan(q.st,q.oi,q.L);
  if(q.op==='heat')r=E.heat(q.st,q.l);
  postMessage({id:q.id_,r})}catch(x){postMessage({id:q.id_,err:String(x&&x.stack||x)})}}}
