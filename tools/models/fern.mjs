/* Fernstufe neu bauen und pruefen: Tiefenbild aus fuenf Richtungen gegen das volle Modell vergleichen und die kleinste Stufe nehmen, die noch passt */
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';import {prune,reorder,quantize} from '@gltf-transform/functions';import fs from 'fs';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const [IN,OUT,...only]=process.argv.slice(2),W=360,VIEWS=[[.5,.35],[-2.4,.3],[1.57,0],[0,0],[0,1.5]];
const raster=(P,B)=>VIEWS.map(([a,e])=>{const z=new Float32Array(W*W).fill(-1e9),ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e),k=W/(B.r*2.05);
  const T=(p,i)=>{const x=p[i]-B.c[0],y=p[i+1]-B.c[1],q=p[i+2]-B.c[2],u=ca*x-sa*q,d=sa*x+ca*q;return[(u*k)+W/2,W/2-(ce*y-se*d)*k,(se*y+ce*d)*k]};
  for(const p of P)for(let i=0;i<p.length;i+=9){const A=T(p,i),C=T(p,i+3),D=T(p,i+6),ar=(C[0]-A[0])*(D[1]-A[1])-(C[1]-A[1])*(D[0]-A[0]);if(Math.abs(ar)<1e-9)continue;
    const x0=Math.max(0,Math.floor(Math.min(A[0],C[0],D[0]))),x1=Math.min(W-1,Math.ceil(Math.max(A[0],C[0],D[0]))),y0=Math.max(0,Math.floor(Math.min(A[1],C[1],D[1]))),y1=Math.min(W-1,Math.ceil(Math.max(A[1],C[1],D[1])));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const w1=((x-A[0])*(D[1]-A[1])-(y-A[1])*(D[0]-A[0]))/ar,w2=((C[0]-A[0])*(y-A[1])-(C[1]-A[1])*(x-A[0]))/ar;if(w1<-.001||w2<-.001||w1+w2>1.001)continue;const v=A[2]+w1*(C[2]-A[2])+w2*(D[2]-A[2]);if(v>z[y*W+x])z[y*W+x]=v}}
  return z});
/* Anteil der Bildpunkte, die fehlen oder deutlich tiefer liegen (Loch) */
const diff=(a,b)=>{let m=0;a.forEach((z,v)=>{let n=0,bad=0;const y=b[v],near=(i,t)=>{for(const d of[0,1,-1,W,-W])if(Math.abs((y[i+d]??-1e9)-t)<5)return 1;return 0};for(let i=0;i<z.length;i++)if(z[i]>-1e8){n++;if(!near(i,z[i]))bad++}m=Math.max(m,bad/n)});return m};
const soup=(p,idx)=>{const A=p.getAttribute('POSITION'),o=new Float32Array(idx.length*3),e=[];for(let i=0;i<idx.length;i++){A.getElement(idx[i],e);o.set(e.slice(0,3),i*3)}return o};
for(const f of fs.readdirSync(IN).filter(f=>f.endsWith('.glb')&&(!only.length||only.includes(f.slice(0,-4))))){const D=await io.read(`${IN}/${f}`),R=D.getRoot(),B=R.listBuffers()[0],N=R.listNodes();
  /* quantize legt die Skalierung in die Knoten, die ist je Modell gleich fuer nah und fern? sonst umrechnen */
  const me=N.filter(n=>n.getMesh()&&n.getMesh().getName()!=='lo'&&n.getName()!=='lo'),lo=N.filter(n=>n.getMesh()&&!me.includes(n));if(!lo.length){console.log(f,'keine Fernstufe');continue}
  const mat=n=>n.getWorldMatrix(),app=(m,p)=>{const o=new Float32Array(p.length);for(let i=0;i<p.length;i+=3)for(let r=0;r<3;r++)o[i+r]=m[r]*p[i]+m[4+r]*p[i+1]+m[8+r]*p[i+2]+m[12+r];return o};
  const near=me.flatMap(n=>n.getMesh().listPrimitives().map(p=>({n,p,i:new Uint32Array(p.getIndices().getArray())}))),old=lo.flatMap(n=>n.getMesh().listPrimitives().map(p=>app(mat(n),soup(p,p.getIndices().getArray()))));
  const full=near.map(q=>app(mat(q.n),soup(q.p,q.i))),lim=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(const p of full)for(let i=0;i<p.length;i++){lim[i%3]=Math.min(lim[i%3],p[i]);mx[i%3]=Math.max(mx[i%3],p[i])}
  const Bx={c:lim.map((v,i)=>(v+mx[i])/2),r:Math.hypot(...mx.map((v,i)=>v-lim[i]))/2},Z=raster(full,Bx),d0=diff(Z,raster(old,Bx)),sum=near.reduce((a,q)=>a+q.i.length/3,0),t0=old.reduce((a,p)=>a+p.length/9,0);
  if(d0<.012&&!process.env.ALL){console.log(f,'bleibt',(d0*100).toFixed(1)+' %',t0);continue}
  let best=null;
  for(const q of near){const P=q.p.getAttribute('POSITION'),c=P.getCount(),a=new Float32Array(c*3),e=[];for(let i=0;i<c;i++){P.getElement(i,e);a.set(e.slice(0,3),i*3)}
    const nm=new Float32Array(c*3),uv=new Float32Array(c*2),NA=q.p.getAttribute('NORMAL'),UA=q.p.getAttribute('TEXCOORD_0');for(let i=0;i<c;i++){NA.getElement(i,e);nm.set(e.slice(0,3),i*3);if(UA){UA.getElement(i,e);uv.set(e.slice(0,2),i*2)}}
    const sc=Math.cbrt(Math.abs(det(mat(q.n))));Object.assign(q,{a,nm,uv,sc,w:Math.max(1e-9,MeshoptSimplifier.getScale(a,3)*sc),cl:{}})}
  /* Deckungsgleiche Vorder- und Rueckseiten zaehlen einmal, das Material der Fernstufe ist dann beidseitig. Doppelt haette so ein Fluegel keinen Rand und wuerde kostenlos schrumpfen */
  const dg=Bx.r*2;
  /* zuerst mit geschuetzten Texturnaehten, nur wenn das nicht reicht ohne */
  for(const uv of[1,0]){if(!uv&&best&&best.d<.012)break;for(const eps of[.0001,.0004,.0008])for(const err of[.0015,.003,.006,.01])for(const T of uv?[8000,11000,15000,21000]:[8000,11000,15000]){const flags=[];
    const L=near.map(q=>{const n=q.i.length/3;if(n<60)return q.i;const S=q.cl[eps+'|'+uv]||=weldPos(q,eps*dg/q.sc,uv);
      const r=MeshoptSimplifier.simplify(S.I,S.P,3,Math.min(S.I.length,Math.max(60,Math.floor(n*T/sum))*3),Math.min(1,err*dg/q.w),flags)[0];return pickCorners(q,S,r)});
    const t=L.reduce((a,i)=>a+i.length/3,0),good=.012;if(uv&&t>24000)continue;if(best&&best.d<good&&t>=best.t)continue;const d=diff(Z,raster(near.map((q,k)=>app(mat(q.n),soup(q.p,L[k]))),Bx));if(process.env.V)console.log('  ',eps,flags.join(),err,T,t,(d*100).toFixed(1));
    if(!best||(d<good?best.d>=good||t<best.t:best.d>=good&&d<best.d))best={d,t,L,s:[uv?'Naehte':'frei',eps,err,T].join(' ')}}}
  if(best.d>=d0){console.log(f,'nicht besser',(d0*100).toFixed(1),(best.d*100).toFixed(1));continue}
  for(const n of lo){n.getMesh()?.listPrimitives().forEach(p=>p.dispose())}const keep=lo[0],par=keep.getParentNode();
  const two=q=>{const m=q.p.getMaterial();return q.dup>q.i.length/3*.01&&!m.getDoubleSided()?m.clone().setDoubleSided(true):m};
  /* je Knoten des vollen Modells ein Fernknoten mit derselben Lage */
  const root=D.createNode('lo');R.listScenes()[0].addChild(root);for(const n of lo){n.getMesh()?.dispose();n.dispose()}
  const by=new Map();near.forEach((q,k)=>{if(!best.L[k].length)return;let m=by.get(q.n);if(!m){m=D.createMesh('lo');by.set(q.n,m);root.addChild(D.createNode('lo_').setMesh(m).setMatrix(mat(q.n)))}
    const map=new Map(),ix=Uint32Array.from(best.L[k],i=>{let v=map.get(i);if(v==null)map.set(i,v=map.size);return v}),p=D.createPrimitive().setMaterial(two(q)).setIndices(D.createAccessor().setType('SCALAR').setArray(map.size<65536?new Uint16Array(ix):ix).setBuffer(B));
    for(const s of q.p.listSemantics()){const A=q.p.getAttribute(s),z=A.getElementSize(),S=A.getArray(),a=new S.constructor(map.size*z);for(const[o,v]of map)for(let i=0;i<z;i++)a[v*z+i]=S[o*z+i];p.setAttribute(s,D.createAccessor().setType(A.getType()).setNormalized(A.getNormalized()).setArray(a).setBuffer(B))}m.addPrimitive(p)});
  await D.transform(prune({keepAttributes:true,keepLeaves:true}),reorder({encoder:MeshoptEncoder}));
  await io.write(`${OUT}/${f}`,D);console.log(f,'NEU',(d0*100).toFixed(1)+' % ->',(best.d*100).toFixed(1)+' %',t0,'->',best.t,best.s,(fs.statSync(`${IN}/${f}`).size/1024|0)+' -> '+(fs.statSync(`${OUT}/${f}`).size/1024|0)+' KB')}
/* Ecken, die praktisch aufeinander liegen, auf denselben Punkt setzen. Sonst haelt der Vereinfacher jede Flaeche fuer ein loses Teil */
function snap(a,e){const g=new Map(),o=new Float32Array(a),K=(x,y,z)=>x*73856093^y*19349663^z*83492791;for(let i=0;i<a.length;i+=3){const c=[0,1,2].map(k=>Math.floor(a[i+k]/e));let hit=-1;for(let x=-1;x<2&&hit<0;x++)for(let y=-1;y<2&&hit<0;y++)for(let z=-1;z<2&&hit<0;z++)for(const j of g.get(K(c[0]+x,c[1]+y,c[2]+z))||[])if(Math.abs(o[j]-a[i])<e&&Math.abs(o[j+1]-a[i+1])<e&&Math.abs(o[j+2]-a[i+2])<e){hit=j;break}
  if(hit>=0){o[i]=o[hit];o[i+1]=o[hit+1];o[i+2]=o[hit+2]}else{const k=K(...c);(g.get(k)||g.set(k,[]).get(k)).push(i)}}return o}
/* nur nach Ort verschmolzenes Netz, dazu je Ort alle Originalecken */
function weldPos(q,e,uv){const o=snap(q.a,e),id=new Map(),P=[],V=[],of=new Uint32Array(o.length/3);for(let i=0;i<of.length;i++){const s=o[i*3]+','+o[i*3+1]+','+o[i*3+2]+(uv?'|'+Math.round(q.uv[i*2]*1024)+','+Math.round(q.uv[i*2+1]*1024):'');let v=id.get(s);if(v==null){id.set(s,v=V.length);P.push(o[i*3],o[i*3+1],o[i*3+2]);V.push([])}of[i]=v;V[v].push(i)}
  q.dup=0;const I=[],S=new Set(),pk=j=>o[j*3]+','+o[j*3+1]+','+o[j*3+2];for(let i=0;i<q.i.length;i+=3){const t=[of[q.i[i]],of[q.i[i+1]],of[q.i[i+2]]],K=[pk(q.i[i]),pk(q.i[i+1]),pk(q.i[i+2])];if(K[0]===K[1]||K[1]===K[2]||K[0]===K[2])continue;const s=K.sort().join('|');if(S.has(s)){q.dup=(q.dup||0)+1;continue}S.add(s);I.push(...t)}
  return{P:new Float32Array(P),I:new Uint32Array(I),V}}
/* zu jeder Ecke die Originalecke mit passender Richtung und Texturstelle */
function pickCorners(q,S,r){const o=new Uint32Array(r.length),N=q.nm,U=q.uv;for(let i=0;i<r.length;i+=3){const p=[0,1,2].map(k=>r[i+k]*3),A=S.P,x=[0,1,2].map(k=>A[p[1]+k]-A[p[0]+k]),y=[0,1,2].map(k=>A[p[2]+k]-A[p[0]+k]);let n=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];const l=Math.hypot(...n)||1;n=n.map(v=>v/l);
    const C=[0,1,2].map(k=>S.V[r[i+k]].map(v=>[v,1-(N[v*3]*n[0]+N[v*3+1]*n[1]+N[v*3+2]*n[2])]).sort((a,b)=>a[1]-b[1]).slice(0,10));let b=1e9;
    for(const[a,da]of C[0])for(const[c,dc]of C[1])for(const[d,dd]of C[2]){const u=Math.abs(U[a*2]-U[c*2])+Math.abs(U[a*2+1]-U[c*2+1])+Math.abs(U[a*2]-U[d*2])+Math.abs(U[a*2+1]-U[d*2+1]),v=da+dc+dd+u*16;if(v<b){b=v;o[i]=a;o[i+1]=c;o[i+2]=d}}}return o}
function det(m){return m[0]*(m[5]*m[10]-m[6]*m[9])-m[4]*(m[1]*m[10]-m[2]*m[9])+m[8]*(m[1]*m[6]-m[2]*m[5])}
