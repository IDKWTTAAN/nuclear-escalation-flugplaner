/* 3D-Halle der Garage. Wird erst geladen, wenn die Garage geoeffnet wird */
import * as T from './vendor/three.min.js';
import {build} from './models.js?v=48';
import {finish,AISLE as AI,TURN} from './finish.js?v=48';
import {detail,detailOf,drop,isNear,purge} from './detail.js?v=48';
/* Zuletzt noetige Sparstufe merken, damit die Halle beim naechsten Mal nicht erst ruckelt und sich dann anpasst */
const mem=v=>{try{if(v==null)return+localStorage.getItem('nefp-hq')||0;localStorage.setItem('nefp-hq',v)}catch(e){return 0}};
const WALL=40,HIGH=22,still=matchMedia('(prefers-reduced-motion: reduce)');
export function hangar(cv,{planes,dims,nation,onPick,playing=()=>false}){
  const phone=Math.min(innerWidth,innerHeight)<700,r=new T.WebGLRenderer({canvas:cv,antialias:devicePixelRatio<1.75&&mem()<4,powerPreference:'high-performance'});
  /* Software statt Grafikkarte? */
  const gx=r.getContext(),gi=gx.getExtension('WEBGL_debug_renderer_info'),gpu=String(gx.getParameter(gi?gi.UNMASKED_RENDERER_WEBGL:gx.RENDERER)),soft=/swiftshader|llvmpipe|software|basic render/i.test(gpu);let dead=0;
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;const PR=Math.min(devicePixelRatio,1.5);/* Stufen: voll, voll mit einfachem Hintergrund, leicht und etwas staerker verkleinert, Notstufe. Ab Stufe 3 spiegelt der Boden nicht mehr */
  const LOW=[PR,PR,Math.max(PR*.86,Math.min(PR,1)),Math.max(PR*.74,Math.min(PR,.9)),PR*.62];let prNow=PR,save=Math.max(0,mem()-1),tries=save?2:0,floor=null,slow=0;r.setPixelRatio(PR);r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;
  const sc=new T.Scene();sc.background=new T.Color('#1b2932');sc.fog=new T.Fog('#1b2932',62,165);const cam=new T.PerspectiveCamera(38,1,.2,400);
  /* Lichtquellen, die sich im Lack spiegeln */
  {const e=new T.Scene();e.background=new T.Color('#141c22');const add=(c,k,w,h,d,x,y,z)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k)}));m.position.set(x,y,z);e.add(m)};
    for(const x of[-13,-4.5,4.5,13])add('#eaf3ff',9,1.1,.2,44,x,12,0);for(const s of[-1,1])add('#9fc0d6',2.2,.3,2.2,50,s*30,9,0);add('#ffdcbd',.8,26,9,.3,0,5,-24);add('#4c6273',1,60,.2,60,0,-3,0);const pm=new T.PMREMGenerator(r);sc.environment=pm.fromScene(e,.03).texture;sc.environmentIntensity=.95;pm.dispose()}
  sc.add(new T.HemisphereLight('#bcd2e2','#3b3a37',.62));
  const sun=new T.DirectionalLight('#fff4e4',2.3);sun.castShadow=true;sun.shadow.mapSize.set(phone?1024:2048,phone?1024:2048);Object.assign(sun.shadow.camera,{left:-33,right:33,top:33,bottom:-33,near:1,far:75});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=5;sc.add(sun,sun.target);
  const warm=new T.DirectionalLight('#ffd0a8',.16);warm.position.set(0,5,-30);sc.add(warm);
  const cnv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
  const hall=new T.Group();sc.add(hall);let reach=0,built='';
  const floorT=cnv(512,512,(g,w,h)=>{g.fillStyle='#4b5257';g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){g.fillStyle=`rgba(${Math.random()>.5?'255,255,255':'0,0,0'},${Math.random()*.035})`;const q=1+Math.random()*5;g.fillRect(Math.random()*w,Math.random()*h,q,q)}for(let i=0;i<4;i++){const x=Math.random()*w,y=Math.random()*h,q=30+Math.random()*70,m=g.createRadialGradient(x,y,0,x,y,q);m.addColorStop(0,'rgba(18,20,22,.09)');m.addColorStop(1,'rgba(18,20,22,0)');g.fillStyle=m;g.fillRect(0,0,w,h)}g.strokeStyle='rgba(16,20,23,.55)';g.lineWidth=2;g.strokeRect(0,0,w,h)});
  const wallT=cnv(256,256,(g,w,h)=>{g.fillStyle='#39454d';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=16){g.fillStyle='rgba(255,255,255,.045)';g.fillRect(x,0,5,h);g.fillStyle='rgba(0,0,0,.2)';g.fillRect(x+11,0,5,h)}});
  const skyT=cnv(1024,512,(g,w,h)=>{const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,'#1f3547');s.addColorStop(.42,'#5d6f7a');s.addColorStop(.62,'#d99a62');s.addColorStop(.72,'#f3c184');s.addColorStop(.725,'#2c3437');s.addColorStop(1,'#1c2225');g.fillStyle=s;g.fillRect(0,0,w,h);g.fillStyle='#39464b';g.beginPath();g.moveTo(0,h*.73);for(let x=0;x<=w;x+=16)g.lineTo(x,h*(.705-.02*Math.sin(x/70)-.013*Math.sin(x/23)));g.lineTo(w,h*.73);g.fill();for(let i=0;i<13;i++){for(const s of[-1,1]){const k=i/12;g.fillStyle='#ffd38a';const y=h*(.735+.26*k*k),x=w/2+s*(14+260*k*k);g.beginPath();g.arc(x,y,1.2+3*k,0,7);g.fill()}}});
  const M={/* Waende und Dach ohne Spiegelung: sieht gleich aus und kostet ein Drittel */wall:new T.MeshLambertMaterial({map:wallT}),rib:new T.MeshLambertMaterial({color:'#5c6a73'}),lamp:new T.MeshBasicMaterial({color:'#f2f8ff'}),win:new T.MeshBasicMaterial({color:'#6f93a8'}),yel:new T.MeshStandardMaterial({color:'#d9a02c',roughness:.7,polygonOffset:true,polygonOffsetFactor:-1}),white:new T.MeshStandardMaterial({color:'#aeb7bb',roughness:.75,polygonOffset:true,polygonOffsetFactor:-1}),roof:new T.MeshLambertMaterial({color:'#222b31'}),red:new T.MeshLambertMaterial({color:'#9a3a30'})};
  const box=(m,w,h,d,x,y,z,sh)=>{const q=new T.Mesh(new T.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.receiveShadow=true;q.castShadow=!!sh;hall.add(q);return q};
  /* feste Teile gleichen Materials zu einem Netz zusammenfassen */
  function pack(){const by=new Map();for(const c of hall.children)(by.get(c.material)||by.set(c.material,[]).get(c.material)).push(c);
    for(const[m,L]of by){if(L.length<2)continue;const p=[],n=[],u=[],v=new T.Vector3();for(const c of L){c.updateMatrix();const g=c.geometry.index?c.geometry.toNonIndexed():c.geometry,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(c.matrix);p.push(v.x,v.y,v.z);v.fromBufferAttribute(N,i).transformDirection(c.matrix);n.push(v.x,v.y,v.z);u.push(U.getX(i),U.getY(i))}hall.remove(c);c.geometry.dispose();if(g!==c.geometry)g.dispose()}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));const q=new T.Mesh(g,m);q.receiveShadow=true;hall.add(q)}}
  function room(len,ends){const key=len+'|'+ends.map(Math.round);if(key===built)return;built=key;reach=len;for(const c of[...hall.children]){hall.remove(c);c.geometry.dispose()}
    const front=26,L=len+front+26,mid=front-L/2;floorT.wrapS=floorT.wrapT=T.RepeatWrapping;floorT.repeat.set(WALL*2/7,L/7);wallT.wrapS=wallT.wrapT=T.RepeatWrapping;
    const fs=floor?.userData.s||new T.MeshStandardMaterial({map:floorT,roughness:.52,metalness:.1}),fl=floor?.userData.l||new T.MeshLambertMaterial({map:floorT}),f=floor=new T.Mesh(new T.PlaneGeometry(WALL*2,L),fs);f.userData={s:fs,l:fl};flat=0;f.rotation.x=-Math.PI/2;f.position.set(0,0,mid);f.receiveShadow=true;hall.add(f);
    for(const s of[-1,1]){const g=new T.PlaneGeometry(L,HIGH-4),u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,u.getX(i)*L/5);const w=new T.Mesh(g,M.wall);w.position.set(s*WALL,(HIGH-4)/2,mid);w.rotation.y=-s*Math.PI/2;w.receiveShadow=true;hall.add(w);box(M.yel,.12,.5,L,s*(WALL-.1),1.1,mid);box(M.win,.1,2.1,L,s*(WALL-.06),HIGH-7.4,mid);
      const roof=new T.Mesh(new T.PlaneGeometry(WALL+1.5,L),M.roof);roof.position.set(s*WALL/2,HIGH-2,mid);roof.rotation.x=Math.PI/2;roof.rotation.y=s*-.13;hall.add(roof)}
    for(let z=front-4;z>front-L;z-=11){for(const s of[-1,1]){box(M.rib,.5,HIGH-4,.7,s*(WALL-.3),(HIGH-4)/2,z);const b=box(M.rib,WALL+.6,.55,.5,s*WALL/2,HIGH-2.3,z);b.rotation.z=-s*.13}for(const x of[-22,0,22])box(M.lamp,1.2,.12,6.4,x,HIGH-3.1-Math.abs(x)*.02,z-5.5)}
    /* offenes Tor am Ende */
    const back=front-L,sk=new T.Mesh(new T.PlaneGeometry(112,46),new T.MeshBasicMaterial({map:skyT,fog:false}));sk.position.set(0,10,back-22);hall.add(sk);const ap=new T.Mesh(new T.PlaneGeometry(112,24),M.roof);ap.rotation.x=-Math.PI/2;ap.position.set(0,-.03,back-11);hall.add(ap);
    for(const s of[-1,1]){box(M.wall,12,HIGH,.6,s*(WALL-6),HIGH/2,back);box(M.yel,.35,HIGH-5,.7,s*(WALL-11.8),(HIGH-5)/2,back)}box(M.wall,WALL*2,5,.6,0,HIGH-2,back);
    /* freie Plaetze: gemalte Ecken */
    ends.forEach((e,i)=>{const d=i?-1:1;for(let z=e-9;z>back+9;z-=21)for(const a of[-1,1])for(const b of[-1,1]){box(M.white,2.6,.012,.16,d*AI+a*7.4,.006,z+b*7.5);box(M.white,.16,.012,2.6,d*AI+a*8.7,.006,z+b*6.3)}});
    /* Fahrbahn und Kleinkram */
    for(const s of[-1,1])box(M.yel,.16,.012,L-6,s*7,.006,mid);for(let z=front-6;z>back+4;z-=5)box(M.white,.14,.012,2.2,0,.006,z);
    for(let z=front-9,i=0;z>back+8;z-=22,i++)for(const s of[-1,1]){box(M.red,1.5,1.1,.75,s*(WALL-1.6),.65,z,1);box(M.rib,1.5,.06,.8,s*(WALL-1.6),1.23,z);box(i%2?M.roof:M.rib,2.4,1.5,1.3,s*(WALL-2),.75,z-6,1)}pack()}
  const loader=new T.TextureLoader(),flags={};const flag=n=>flags[n]||=(()=>{const t=loader.load(`img/flags/${n}.svg`,()=>wake());t.colorSpace=T.SRGBColorSpace;return t})();
  const slots=new Map();let order=[],sel=null,mode='focus',todo=[];
  const size=u=>{const[L,S]=dims[u]||[15,10],m=Math.max(L,S);return{k:Math.min(1,25/m),m:Math.min(25,m),L,S}};
  function set(list,pick){order=list;for(const[u,s]of slots)if(!list.includes(u)){sc.remove(s.g);if(s.hi)drop(s.hi);r.shadowMap.needsUpdate=true;if(s.tag){sc.remove(s.tag);s.tag.material.map.dispose();s.tag.material.dispose()}slots.delete(u)}
    const z=[0,0];list.forEach((u,i)=>{const side=i%2,q=size(u),need=q.m*.84+5;const at=z[side]-need/2;z[side]-=need;let s=slots.get(u);if(!s){s={g:new T.Group(),u};slots.set(u,s);sc.add(s.g);todo.push(u)}
      s.x=(side?-1:1)*AI;s.z=at;s.m=q.m;r.shadowMap.needsUpdate=true;s.g.position.set(s.x,0,s.z);place(s);s.g.rotation.y=side?TURN:-TURN});
    stands();room(Math.ceil((Math.max(44,-Math.min(...z,0))+44)/22)*22,z);if(pick&&list.includes(pick))select(pick,!slots.size||!sel);else if(!list.includes(sel))sel=null,list.length?select(list[0],1):over();wake()}
  /* Schilder wie im Museum: Pultstaender vor jedem Flugzeug. Alle Staender zusammen sind ein Zeichenaufruf, dazu je eine beschriftete Tafel */
  const TILT=-.5,BW=2.7,BH=1.5,BY=1.32,postG=(()=>{const L=[],add=(w,h,d,x,y,z,t=0)=>{const b=new T.BoxGeometry(w,h,d).toNonIndexed();b.rotateX(t);b.translate(x,y,z);L.push(b)};add(1.5,.06,.8,0,.03,0);for(const x of[-.5,.5])add(.09,1.15,.09,x,.62,-.04);add(BW+.14,BH+.14,.07,0,BY-.03,-.05,TILT);
    const g=new T.BufferGeometry();for(const n of['position','normal']){const a=[];for(const b of L)a.push(...b.attributes[n].array);g.setAttribute(n,new T.Float32BufferAttribute(a,3))}for(const b of L)b.dispose();return g})(),postM=new T.MeshStandardMaterial({color:'#2a3136',roughness:.38,metalness:.7}),boardG=new T.PlaneGeometry(BW,BH).rotateX(TILT);
  let posts=null;const spot=s=>{const d=s.x>0?1:-1;return[s.x-d*(s.m*.3+4.6),s.z+s.m*.36,-d*.95]};
  function place(s){if(!s.tag)return;const[x,z,a]=spot(s);s.tag.position.set(x,BY,z);s.tag.rotation.y=a}
  function stands(){const n=order.length;if(!posts||posts.instanceMatrix.count<n){if(posts){sc.remove(posts);posts.dispose()}posts=new T.InstancedMesh(postG,postM,Math.max(16,n*2));posts.castShadow=posts.receiveShadow=true;posts.frustumCulled=false;sc.add(posts)}
    const o=new T.Group();order.forEach((u,i)=>{const[x,z,a]=spot(slots.get(u));o.position.set(x,0,z);o.rotation.y=a;o.updateMatrix();posts.setMatrixAt(i,o.matrix)});posts.count=n;posts.instanceMatrix.needsUpdate=true}
  function board(u,im){const p=planes[u];return cnv(512,284,(g,w,h)=>{const F='BC,"Barlow Condensed","Arial Narrow",sans-serif',fit=(t,z,min,b,mx)=>{do g.font=`${b} ${z}px ${F}`;while(g.measureText(t).width>mx&&--z>min)};
      g.fillStyle='#e7e4da';g.fillRect(0,0,w,h);g.fillStyle='#1c242a';g.fillRect(0,h-92,w,92);g.fillStyle='#ffb52e';g.fillRect(0,h-96,w,4);g.textBaseline='alphabetic';
      g.fillStyle='#1c242a';fit(p.n,84,34,700,w-52);g.fillText(p.n,26,104);if(p.f&&p.f!==p.n){g.fillStyle='#59636a';fit(p.f,34,20,500,w-52);g.fillText(p.f,26,154)}
      if(im){const fh=48,fw=Math.min(84,fh*(im.naturalWidth/im.naturalHeight||1.5));g.drawImage(im,26,h-70,fw,fh);g.strokeStyle='rgba(255,255,255,.25)';g.lineWidth=1;g.strokeRect(26,h-70,fw,fh)}
      g.textAlign='right';g.fillStyle='#ffb52e';g.font=`700 66px ${F}`;const b=brText(p.br),bw=g.measureText(b).width;g.fillText(b,w-26,h-23);g.fillStyle='#aab6bd';g.font=`500 26px ${F}`;g.fillText('BATTLE RATING',w-38-bw,h-27)})}
  const flagIm={},flagFor=n=>flagIm[n]||=new Promise(q=>{const i=new Image();i.onload=()=>q(i);i.onerror=()=>q(null);i.src=`img/flags/${n}.svg`});
  function plateFor(u,s){const t=s.tag=new T.Mesh(boardG,new T.MeshBasicMaterial({map:board(u)}));t.material.color.setScalar(.86);place(s);sc.add(t);flagFor(nation(u)).then(i=>{if(!i||s.tag!==t||slots.get(u)!==s)return;t.material.map.dispose();t.material.map=board(u,i);wake()})}
  function simple(s){const m=build(s.u,planes[s.u],dims[s.u]||[15,10],nation(s.u),flag(nation(s.u)));if(m){m.scale.setScalar(size(s.u).k);s.low=m;s.g.add(m);r.shadowMap.needsUpdate=true}}
  function make(){const near=todo.sort((a,b)=>(slots.get(a)?Math.abs(slots.get(a).z-goal.z):1e9)-(slots.get(b)?Math.abs(slots.get(b).z-goal.z):1e9)).shift(),s=slots.get(near);if(!s)return;plateFor(near,s);if(!detailOf(near))simple(s)}
  /* Detailmodelle: eins nach dem anderen, die naechsten zuerst. Shader und Texturen liegen auf der Grafikkarte, bevor das Modell sichtbar wird */
  const MAXD=phone?6:16;let loading=0;
  function lod(){if(loading||todo.length||drag)return;const by=[...slots.values()].filter(s=>detailOf(s.u)&&!s.bad).sort((a,b)=>(b.u===sel)-(a.u===sel)||Math.abs(a.z-goal.z)-Math.abs(b.z-goal.z));
    for(const s of by.slice(MAXD))if(s.hi){s.g.remove(s.hi);drop(s.hi);s.hi=null;if(!s.low)simple(s);s.low&&(s.low.visible=true)}
    const s=by.slice(0,MAXD).find(s=>!s.hi);if(!s)return;loading=1;
    (async()=>{try{const m=await detail(s.u,planes[s.u],dims[s.u]||[15,10],nation(s.u));if(!m||slots.get(s.u)!==s)return;m.scale.setScalar(size(s.u).k);const tx=new Set();m.traverse(o=>o.isMesh&&o.material.map&&tx.add(o.material.map));for(const t of tx){r.initTexture(t);/* liegt jetzt auf der Grafikkarte, die Kopie im Arbeitsspeicher (bis 9 MB je Bild) wird nicht mehr gebraucht */const im=t.source?.data;if(typeof ImageBitmap!=='undefined'&&im instanceof ImageBitmap)im.close();await new Promise(q=>setTimeout(q))}
      await r.compileAsync(m,cam,sc).catch(()=>{});if(slots.get(s.u)!==s)return drop(m);s.hi=m;s.g.add(m);if(s.low)s.low.visible=false;r.shadowMap.needsUpdate=true}catch(e){s.bad=true;if(!s.low&&slots.get(s.u)===s)simple(s)}finally{loading=0;wake()}})()}
  const brText=b=>(1+Math.floor(b/3)+[0,.3,.7][b%3]).toFixed(1);
  /* Kamera: Blickpunkt und Kugelkoordinaten, weich nachgezogen */
  const goal={x:0,y:2,z:0,a:.5,e:.2,d:24},now={...goal};let raf=0,last=0,ema=16,frames=0,prT=0,dragT=0,gap=16,rest=0,drag=null,moved=0;
  const front=()=>cv.clientWidth/Math.max(1,cv.clientHeight);
  function select(u,snap){const s=slots.get(u);if(!s)return;const was=sel;sel=u;mode='focus';const side=s.x>0?1:-1,asp=front();goal.x=s.x*.93;goal.y=s.m*.1;goal.z=s.z;goal.d=s.m*(asp<1?1.42:asp<1.5?1.3:1.16)+2.5;goal.a=-side*(asp<1?1.12:1.3);goal.e=.17;if(snap||still.matches)Object.assign(now,goal,snap&&!still.matches?{a:goal.a+side*.5,d:goal.d*1.25,e:.32}:{});if(was!==u)onPick?.(u);wake()}
  function over(){mode='hall';sel=null;Object.assign(goal,front()<1?{x:13,y:2.4,z:-14,a:-.42,e:.15,d:38}:{x:0,y:2.4,z:-4,a:0,e:.13,d:31});if(still.matches)Object.assign(now,goal);onPick?.(null);wake()}
  const wake=()=>{if(!raf&&!dead&&!document.hidden)raf=requestAnimationFrame(tick)};
  function resize(){const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return false;const p=r.getPixelRatio();if(cv.width!==Math.floor(w*p)||cv.height!==Math.floor(h*p)){r.setSize(w,h,false);cam.aspect=w/h;cam.fov=w/h<1?56:38;
      /* Platz fuer die Karten lassen: Motiv aus der Mitte schieben */
      cam.setViewOffset(w,h,w>980?Math.min(170,w*.12):0,w<=980?h*.13:h*.05,w,h);cam.updateProjectionMatrix()}return true}
  let flat=0;const floorQ=()=>{const v=save>2?1:0;if(v===flat||!floor)return;flat=v;floor.material=v?floor.userData.l:floor.userData.s};
  function tick(t){raf=0;if(dead||!resize())return;/* im Gefecht gehoert die Grafikkarte dem Spiel: hoechstens 30 Bilder je Sekunde und einfache Modelle im Hintergrund */if(playing()){if(t-last<30){wake();return}save=Math.max(save,2)}gap=t-last;const dt=Math.min(.1,gap/1000||.016);last=t;const k=1-Math.exp(-dt*5.5);let run=0;for(const q in goal){const d=goal[q]-now[q];if(Math.abs(d)>.0015){now[q]+=d*k;run=1}else now[q]=goal[q]}
    if(todo.length){make();run=1}lod();
    const ce=Math.cos(now.e);let x=now.x+Math.sin(now.a)*ce*now.d,y=now.y+Math.sin(now.e)*now.d,z=now.z+Math.cos(now.a)*ce*now.d;x=Math.max(-WALL+1.4,Math.min(WALL-1.4,x));y=Math.max(.7,Math.min(HIGH-4.4,y));z=Math.min(24,z);cam.position.set(x,y,z);cam.lookAt(now.x,now.y,now.z);
    const wait=run?9:5,lz=mode==='hall'?z-28:now.z,lx=mode==='hall'?0:now.x*.6;if(Math.abs(sun.target.position.z-lz)>wait||Math.abs(sun.target.position.x-lx)>2||!run&&(sun.target.position.z!==lz||sun.target.position.x!==lx)){sun.position.set(lx+9,31,lz+11.5);sun.target.position.set(lx,0,lz);r.shadowMap.needsUpdate=true}
    for(const s of slots.values()){const v=Math.abs(s.z-z)<(save>2?95:150)&&(s.u===sel||Math.hypot(s.x-x,s.z-z)>s.m*.62);if(s.g.visible!==v){s.g.visible=v;r.shadowMap.needsUpdate=true}if(s.hi){const far=s.u!==sel&&Math.hypot(s.x-x,s.z-z)>s.m*(save?s.far?.75:.9:s.far?1.35:1.6);if(far!==s.far||s.hi.userData.f!==far){s.far=s.hi.userData.f=far;s.hi.userData.far(far)}}if(s.tag)s.tag.visible=Math.abs(s.z-z)<90}
    /* Tempo halten, ohne sichtbar unscharf zu werden: zuerst vereinfachte Modelle im Hintergrund, dann in zwei kleinen Schritten die Aufloesung.
       Nur wenn es weit unter 25 Bildern je Sekunde bleibt, geht es tiefer. Ladepausen zaehlen nicht mit */
    const mov=run||drag&&t-dragT<250;if(mov&&!loading&&!todo.length){if(frames++>3&&gap<400){ema+=(gap-ema)*.12;if(t-prT>500){if(ema>23&&save<LOW.length-1&&(save<LOW.length-2||ema>36)){save+=ema>55&&save<2?2:1;prT=t;ema=16;tries++;mem(save)}else if(ema<18.5&&save&&t-prT>2500*Math.min(8,tries)){save--;prT=t;mem(save)}else if(ema>45&&save===LOW.length-1&&!slow){slow=1;dispatchEvent(new Event('nefp:slow3d'))}}}}else frames=0;
    floorQ();const pr=mov||playing()?LOW[save]:PR;if(Math.abs(pr-prNow)>.01&&(mov||!drag)){prNow=pr;r.setPixelRatio(pr);resize()}
    r.render(sc,cam);if(run)wake();else if(drag&&prNow<PR){clearTimeout(rest);rest=setTimeout(wake,280)}}
  /* Bedienung */
  const pt=new Map();let pinch=0;const P2=e=>({x:e.clientX,y:e.clientY});
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pt.set(e.pointerId,P2(e));drag=1;moved=0;cv.classList.add('grab');if(pt.size===2){const[a,b]=[...pt.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
  cv.addEventListener('pointermove',e=>{const o=pt.get(e.pointerId);if(!o){if(e.pointerType==='mouse')cv.style.cursor=hit(e)?'pointer':'';return}dragT=performance.now();const n=P2(e),dx=n.x-o.x,dy=n.y-o.y;pt.set(e.pointerId,n);moved+=Math.abs(dx)+Math.abs(dy);
    if(pt.size===2){const[a,b]=[...pt.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)zoom(pinch/d);pinch=d}else if(mode==='hall'){goal.z=lim(goal.z-dy*.09);goal.a=Math.max(-.6,Math.min(.6,goal.a-dx*.0025))}else{goal.a-=dx*.0062;goal.e=Math.max(-.02,Math.min(.95,goal.e+dy*.0045));now.a=goal.a;now.e=goal.e}wake()});
  const up=e=>{if(!pt.delete(e.pointerId))return;pinch=0;if(!pt.size){drag=null;cv.classList.remove('grab');if(moved<7&&e.type==='pointerup'){const u=hit(e);if(u&&u!==sel)select(u)}}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  const lim=z=>Math.max(-reach+6,Math.min(2,z)),zoom=f=>{if(mode==='hall')goal.z=lim(goal.z+(f-1)*26);else{const m=slots.get(sel)?.m||15;goal.d=Math.max(m*.72,Math.min(m*2.3,goal.d*f))}wake()};
  cv.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.0022))},{passive:false});
  const ray=new T.Raycaster(),v2=new T.Vector2();function hit(e){const b=cv.getBoundingClientRect();v2.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(v2,cam);let best=null,bd=1e9;const p=new T.Vector3();for(const s of slots.values()){if(!s.g.visible)continue;p.set(s.x,1.6,s.z);const d=ray.ray.distanceToPoint(p),l=p.distanceTo(cam.position);if(d<s.m*.3&&l<bd){bd=l;best=s.u}}return best}
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!dead)dispatchEvent(new Event('nefp:no3d'))});
  document.addEventListener('visibilitychange',wake);const ro=new ResizeObserver(wake);ro.observe(cv);
  function free(){dead=1;cancelAnimationFrame(raf);clearTimeout(rest);ro.disconnect();document.removeEventListener('visibilitychange',wake);todo=[];for(const s of slots.values()){if(s.hi)drop(s.hi);s.tag?.material.map.dispose()}slots.clear();sc.traverse(o=>{if(o.isMesh){o.geometry?.dispose();for(const m of[].concat(o.material)){m.map?.dispose();m.dispose()}}});sc.environment?.dispose();purge();r.dispose();r.forceContextLoss()}
  return{set,select,over,wake,free,soft,gpu,info:()=>({calls:r.info.render.calls,tris:r.info.render.triangles,tex:r.info.memory.textures,save,ema:Math.round(ema),pr:prNow}),near:isNear,step(d){if(!order.length)return;const i=order.indexOf(sel);select(order[(i<0?0:i+d+order.length)%order.length])},get mode(){return mode},get busy(){return todo.length>0||loading>0||!!raf||[...slots.values()].some(s=>detailOf(s.u)&&!s.bad&&!s.hi)&&slots.size<=MAXD}}}
