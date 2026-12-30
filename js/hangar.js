/* 3D-Halle der Garage. Wird erst geladen, wenn die Garage geoeffnet wird */
import * as T from './vendor/three.min.js';
import {build} from './models.js?v=30';
import {detail,detailOf,drop,isNear} from './detail.js?v=30';
const AI=15.5,WALL=31,HIGH=17,still=matchMedia('(prefers-reduced-motion: reduce)');
export function hangar(cv,{planes,dims,nation,onPick}){
  const phone=Math.min(innerWidth,innerHeight)<700,r=new T.WebGLRenderer({canvas:cv,antialias:devicePixelRatio<1.75,powerPreference:'high-performance'});
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.92;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;const PR=Math.min(devicePixelRatio,phone?1.5:1.75);let prNow=PR,prMove=PR;r.setPixelRatio(PR);r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;
  const sc=new T.Scene();sc.background=new T.Color('#0b1116');sc.fog=new T.Fog('#0d151b',55,150);const cam=new T.PerspectiveCamera(38,1,.2,400);
  /* Lichtquellen, die sich im Lack spiegeln */
  {const e=new T.Scene();e.background=new T.Color('#141c22');const add=(c,k,w,h,d,x,y,z)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k)}));m.position.set(x,y,z);e.add(m)};
    for(const x of[-9,0,9])add('#eaf3ff',9,1.4,.2,40,x,12,0);add('#ffc796',1.5,26,9,.3,0,5,-24);add('#4c6273',1,60,.2,60,0,-3,0);const pm=new T.PMREMGenerator(r);sc.environment=pm.fromScene(e,.03).texture;sc.environmentIntensity=.62;pm.dispose()}
  sc.add(new T.HemisphereLight('#bcd2e2','#3b3a37',.75));
  const sun=new T.DirectionalLight('#fff4e4',2.3);sun.castShadow=true;sun.shadow.mapSize.set(phone?1024:2048,phone?1024:2048);Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:60});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=5;sc.add(sun,sun.target);
  const warm=new T.DirectionalLight('#ffb684',.28);warm.position.set(0,5,-30);sc.add(warm);
  const cnv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
  const hall=new T.Group();sc.add(hall);let reach=0;
  const floorT=cnv(512,512,(g,w,h)=>{g.fillStyle='#4b5257';g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){g.fillStyle=`rgba(${Math.random()>.5?'255,255,255':'0,0,0'},${Math.random()*.035})`;const q=1+Math.random()*5;g.fillRect(Math.random()*w,Math.random()*h,q,q)}for(let i=0;i<4;i++){const x=Math.random()*w,y=Math.random()*h,q=30+Math.random()*70,m=g.createRadialGradient(x,y,0,x,y,q);m.addColorStop(0,'rgba(18,20,22,.09)');m.addColorStop(1,'rgba(18,20,22,0)');g.fillStyle=m;g.fillRect(0,0,w,h)}g.strokeStyle='rgba(16,20,23,.55)';g.lineWidth=2;g.strokeRect(0,0,w,h)});
  const wallT=cnv(256,256,(g,w,h)=>{g.fillStyle='#39454d';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=16){g.fillStyle='rgba(255,255,255,.045)';g.fillRect(x,0,5,h);g.fillStyle='rgba(0,0,0,.2)';g.fillRect(x+11,0,5,h)}});
  const skyT=cnv(1024,512,(g,w,h)=>{const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,'#1f3547');s.addColorStop(.42,'#5d6f7a');s.addColorStop(.62,'#d99a62');s.addColorStop(.72,'#f3c184');s.addColorStop(.725,'#2c3437');s.addColorStop(1,'#1c2225');g.fillStyle=s;g.fillRect(0,0,w,h);g.fillStyle='#39464b';g.beginPath();g.moveTo(0,h*.73);for(let x=0;x<=w;x+=16)g.lineTo(x,h*(.705-.02*Math.sin(x/70)-.013*Math.sin(x/23)));g.lineTo(w,h*.73);g.fill();for(let i=0;i<13;i++){for(const s of[-1,1]){const k=i/12;g.fillStyle='#ffd38a';const y=h*(.735+.26*k*k),x=w/2+s*(14+260*k*k);g.beginPath();g.arc(x,y,1.2+3*k,0,7);g.fill()}}});
  const M={wall:new T.MeshStandardMaterial({map:wallT,roughness:.8,metalness:.25}),rib:new T.MeshStandardMaterial({color:'#5c6a73',roughness:.6,metalness:.5}),lamp:new T.MeshBasicMaterial({color:'#f2f8ff'}),yel:new T.MeshStandardMaterial({color:'#d9a02c',roughness:.7,polygonOffset:true,polygonOffsetFactor:-1}),white:new T.MeshStandardMaterial({color:'#aeb7bb',roughness:.75,polygonOffset:true,polygonOffsetFactor:-1}),roof:new T.MeshStandardMaterial({color:'#222b31',roughness:.9}),red:new T.MeshStandardMaterial({color:'#9a3a30',roughness:.6})};
  const box=(m,w,h,d,x,y,z,sh)=>{const q=new T.Mesh(new T.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.receiveShadow=true;q.castShadow=!!sh;hall.add(q);return q};
  /* feste Teile gleichen Materials zu einem Netz zusammenfassen */
  function pack(){const by=new Map();for(const c of hall.children)(by.get(c.material)||by.set(c.material,[]).get(c.material)).push(c);
    for(const[m,L]of by){if(L.length<2)continue;const p=[],n=[],u=[],v=new T.Vector3();for(const c of L){c.updateMatrix();const g=c.geometry.index?c.geometry.toNonIndexed():c.geometry,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(c.matrix);p.push(v.x,v.y,v.z);v.fromBufferAttribute(N,i).transformDirection(c.matrix);n.push(v.x,v.y,v.z);u.push(U.getX(i),U.getY(i))}hall.remove(c);c.geometry.dispose();if(g!==c.geometry)g.dispose()}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));const q=new T.Mesh(g,m);q.receiveShadow=true;hall.add(q)}}
  function room(len){if(len===reach)return;reach=len;for(const c of[...hall.children]){hall.remove(c);c.geometry.dispose()}
    const front=26,L=len+front+26,mid=front-L/2;floorT.wrapS=floorT.wrapT=T.RepeatWrapping;floorT.repeat.set(WALL*2/7,L/7);wallT.wrapS=wallT.wrapT=T.RepeatWrapping;
    const f=new T.Mesh(new T.PlaneGeometry(WALL*2,L),new T.MeshStandardMaterial({map:floorT,roughness:.52,metalness:.1}));f.rotation.x=-Math.PI/2;f.position.set(0,0,mid);f.receiveShadow=true;hall.add(f);
    for(const s of[-1,1]){const g=new T.PlaneGeometry(L,HIGH-4),u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,u.getX(i)*L/5);const w=new T.Mesh(g,M.wall);w.position.set(s*WALL,(HIGH-4)/2,mid);w.rotation.y=-s*Math.PI/2;w.receiveShadow=true;hall.add(w);box(M.yel,.12,.5,L,s*(WALL-.1),1.1,mid);
      const roof=new T.Mesh(new T.PlaneGeometry(WALL+1.5,L),M.roof);roof.position.set(s*WALL/2,HIGH-2,mid);roof.rotation.x=Math.PI/2;roof.rotation.y=s*-.13;hall.add(roof)}
    for(let z=front-4;z>front-L;z-=11){for(const s of[-1,1]){box(M.rib,.5,HIGH-4,.7,s*(WALL-.3),(HIGH-4)/2,z);const b=box(M.rib,WALL+.6,.55,.5,s*WALL/2,HIGH-2.3,z);b.rotation.z=-s*.13}for(const x of[-17,0,17])box(M.lamp,1,.12,6.4,x,HIGH-3.1-Math.abs(x)*.02,z-5.5)}
    /* offenes Tor am Ende */
    const back=front-L,sk=new T.Mesh(new T.PlaneGeometry(76,38),new T.MeshBasicMaterial({map:skyT,fog:false}));sk.position.set(0,8.2,back-22);hall.add(sk);const ap=new T.Mesh(new T.PlaneGeometry(76,24),M.roof);ap.rotation.x=-Math.PI/2;ap.position.set(0,-.03,back-11);hall.add(ap);
    for(const s of[-1,1]){box(M.wall,9,HIGH,.6,s*(WALL-4),HIGH/2,back);box(M.yel,.35,HIGH-5,.7,s*(WALL-8.6),(HIGH-5)/2,back)}box(M.wall,WALL*2,5,.6,0,HIGH-2,back);
    /* Fahrbahn und Kleinkram */
    for(const s of[-1,1])box(M.yel,.16,.012,L-6,s*5.2,.006,mid);for(let z=front-6;z>back+4;z-=5)box(M.white,.14,.012,2.2,0,.006,z);
    for(let z=front-9,i=0;z>back+8;z-=22,i++)for(const s of[-1,1]){box(M.red,1.5,1.1,.75,s*(WALL-1.6),.65,z,1);box(M.rib,1.5,.06,.8,s*(WALL-1.6),1.23,z);box(i%2?M.roof:M.rib,2.4,1.5,1.3,s*(WALL-2),.75,z-6,1)}pack()}
  /* Schild am Boden */
  const plate=(n,b)=>cnv(512,96,(g,w,h)=>{g.font='600 50px BC,"Barlow Condensed",sans-serif';g.textBaseline='middle';g.fillStyle='#e9eef0';let s=50;while(g.measureText(n).width>380&&s>24){s-=2;g.font=`600 ${s}px BC,"Barlow Condensed",sans-serif`}g.fillText(n,8,h/2);g.font='600 50px BC,"Barlow Condensed",sans-serif';g.fillStyle='#ffb52e';g.textAlign='right';g.fillText(b,w-8,h/2)});
  const loader=new T.TextureLoader(),flags={};const flag=n=>flags[n]||=(()=>{const t=loader.load(`img/flags/${n}.svg`,()=>wake());t.colorSpace=T.SRGBColorSpace;return t})();
  const slots=new Map();let order=[],sel=null,mode='focus',todo=[];
  const size=u=>{const[L,S]=dims[u]||[15,10],m=Math.max(L,S);return{k:Math.min(1,25/m),m:Math.min(25,m),L,S}};
  function set(list,pick){order=list;for(const[u,s]of slots)if(!list.includes(u)){sc.remove(s.g);if(s.hi)drop(s.hi);r.shadowMap.needsUpdate=true;if(s.tag)sc.remove(s.tag);s.tag?.material.map.dispose();s.tag?.material.dispose();slots.delete(u)}
    const z=[0,0];list.forEach((u,i)=>{const side=i%2,q=size(u),need=q.m*.84+3.4;const at=z[side]-need/2;z[side]-=need;let s=slots.get(u);if(!s){s={g:new T.Group(),u};slots.set(u,s);sc.add(s.g);todo.push(u)}
      s.x=(side?-1:1)*AI;s.z=at;s.m=q.m;r.shadowMap.needsUpdate=true;s.g.position.set(s.x,0,s.z);s.tag?.position.set(s.x>0?9.4:-9.4,.02,s.z+s.m*.36);s.g.rotation.y=side?.62:-.62});
    room(Math.ceil(Math.max(24,-Math.min(...z,0))/11)*11);if(pick&&list.includes(pick))select(pick,!slots.size||!sel);else if(!list.includes(sel))sel=null,list.length?select(list[0],1):over();wake()}
  function plateFor(near,s){const t=new T.Mesh(new T.PlaneGeometry(6.4,1.2),new T.MeshBasicMaterial({map:plate(planes[near].n,brText(planes[near].br)),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}));t.rotation.set(-Math.PI/2,0,0);t.position.set(s.x>0?9.4:-9.4,.02,s.z+s.m*.36);sc.add(t);s.tag=t}
  function simple(s){const m=build(s.u,planes[s.u],dims[s.u]||[15,10],nation(s.u),flag(nation(s.u)));if(m){m.scale.setScalar(size(s.u).k);s.low=m;s.g.add(m);r.shadowMap.needsUpdate=true}}
  function make(){const near=todo.sort((a,b)=>(slots.get(a)?Math.abs(slots.get(a).z-goal.z):1e9)-(slots.get(b)?Math.abs(slots.get(b).z-goal.z):1e9)).shift(),s=slots.get(near);if(!s)return;plateFor(near,s);if(!detailOf(near))simple(s)}
  /* Detailmodelle: eins nach dem anderen, die naechsten zuerst. Shader und Texturen liegen auf der Grafikkarte, bevor das Modell sichtbar wird */
  const MAXD=phone?6:16;let loading=0;
  function lod(){if(loading||todo.length||drag)return;const by=[...slots.values()].filter(s=>detailOf(s.u)&&!s.bad).sort((a,b)=>(b.u===sel)-(a.u===sel)||Math.abs(a.z-goal.z)-Math.abs(b.z-goal.z));
    for(const s of by.slice(MAXD))if(s.hi){s.g.remove(s.hi);drop(s.hi);s.hi=null;if(!s.low)simple(s);s.low&&(s.low.visible=true)}
    const s=by.slice(0,MAXD).find(s=>!s.hi);if(!s)return;loading=1;
    (async()=>{try{const m=await detail(s.u,planes[s.u],dims[s.u]||[15,10],nation(s.u));if(!m||slots.get(s.u)!==s)return;m.scale.setScalar(size(s.u).k);const tx=new Set();m.traverse(o=>o.isMesh&&o.material.map&&tx.add(o.material.map));for(const t of tx){r.initTexture(t);await new Promise(q=>setTimeout(q))}
      await r.compileAsync(m,cam,sc).catch(()=>{});if(slots.get(s.u)!==s)return drop(m);s.hi=m;s.g.add(m);if(s.low)s.low.visible=false;r.shadowMap.needsUpdate=true}catch(e){s.bad=true;if(!s.low&&slots.get(s.u)===s)simple(s)}finally{loading=0;wake()}})()}
  const brText=b=>(1+Math.floor(b/3)+[0,.3,.7][b%3]).toFixed(1);
  /* Kamera: Blickpunkt und Kugelkoordinaten, weich nachgezogen */
  const goal={x:0,y:2,z:0,a:.5,e:.2,d:24},now={...goal};let raf=0,last=0,ema=16,frames=0,prT=0,dragT=0,gap=16,rest=0,drag=null,moved=0;
  const front=()=>cv.clientWidth/Math.max(1,cv.clientHeight);
  function select(u,snap){const s=slots.get(u);if(!s)return;const was=sel;sel=u;mode='focus';const side=s.x>0?1:-1,asp=front();goal.x=s.x*.93;goal.y=s.m*.1;goal.z=s.z;goal.d=s.m*(asp<1?1.42:asp<1.5?1.3:1.16)+2.5;goal.a=-side*(asp<1?1.12:1.3);goal.e=.17;if(snap||still.matches)Object.assign(now,goal,snap&&!still.matches?{a:goal.a+side*.5,d:goal.d*1.25,e:.32}:{});if(was!==u)onPick?.(u);wake()}
  function over(){mode='hall';sel=null;Object.assign(goal,{x:0,y:2.2,z:-4,a:0,e:.13,d:front()<1?34:27});if(still.matches)Object.assign(now,goal);onPick?.(null);wake()}
  const wake=()=>{if(!raf&&!document.hidden)raf=requestAnimationFrame(tick)};
  function resize(){const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return false;const p=r.getPixelRatio();if(cv.width!==Math.floor(w*p)||cv.height!==Math.floor(h*p)){r.setSize(w,h,false);cam.aspect=w/h;cam.fov=w/h<1?56:38;
      /* Platz fuer die Karten lassen: Motiv aus der Mitte schieben */
      cam.setViewOffset(w,h,w>980?Math.min(170,w*.12):0,w<=980?h*.13:h*.05,w,h);cam.updateProjectionMatrix()}return true}
  function tick(t){raf=0;if(!resize())return;gap=t-last;const dt=Math.min(.1,gap/1000||.016);last=t;const k=1-Math.exp(-dt*5.5);let run=0;for(const q in goal){const d=goal[q]-now[q];if(Math.abs(d)>.0015){now[q]+=d*k;run=1}else now[q]=goal[q]}
    if(todo.length){make();run=1}lod();
    const ce=Math.cos(now.e);let x=now.x+Math.sin(now.a)*ce*now.d,y=now.y+Math.sin(now.e)*now.d,z=now.z+Math.cos(now.a)*ce*now.d;x=Math.max(-WALL+1.4,Math.min(WALL-1.4,x));y=Math.max(.7,Math.min(HIGH-4.4,y));z=Math.min(24,z);cam.position.set(x,y,z);cam.lookAt(now.x,now.y,now.z);
    const lz=mode==='hall'?z-24:now.z,lx=mode==='hall'?0:now.x*.6;if(Math.abs(sun.target.position.z-lz)>5||Math.abs(sun.target.position.x-lx)>2||!run&&(sun.target.position.z!==lz||sun.target.position.x!==lx)){sun.position.set(lx+7,24,lz+9);sun.target.position.set(lx,0,lz);r.shadowMap.needsUpdate=true}
    for(const s of slots.values()){const v=Math.abs(s.z-z)<120&&(s.u===sel||Math.hypot(s.x-x,s.z-z)>s.m*.62);if(s.g.visible!==v){s.g.visible=v;r.shadowMap.needsUpdate=true}if(s.hi){const far=s.u!==sel&&Math.hypot(s.x-x,s.z-z)>s.m*(s.far?1.35:1.6);if(far!==s.far||s.hi.userData.f!==far){s.far=s.hi.userData.f=far;s.hi.userData.far(far)}}if(s.tag){s.tag.visible=v;s.tag.rotation.z=mode==='hall'?0:now.a}}
    const mov=run||drag&&t-dragT<250;if(mov){if(frames++>3){ema+=(Math.min(200,gap)-ema)*.18;if(ema>21&&prMove>PR*.45&&t-prT>260){prMove=Math.max(PR*.45,prMove*.86);prT=t;ema=16}else if(ema<11&&prMove<PR&&t-prT>1500){prMove=Math.min(PR,prMove*1.08);prT=t}}}else frames=0;
    const pr=mov?prMove:PR;if(Math.abs(pr-prNow)>.01&&(mov||!drag)){prNow=pr;r.setPixelRatio(pr);resize()}
    r.render(sc,cam);if(run)wake();else if(drag&&prNow<PR){clearTimeout(rest);rest=setTimeout(wake,280)}}
  /* Bedienung */
  const pt=new Map();let pinch=0;const P2=e=>({x:e.clientX,y:e.clientY});
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pt.set(e.pointerId,P2(e));drag=1;moved=0;cv.classList.add('grab');if(pt.size===2){const[a,b]=[...pt.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
  cv.addEventListener('pointermove',e=>{const o=pt.get(e.pointerId);if(!o){if(e.pointerType==='mouse')cv.style.cursor=hit(e)?'pointer':'';return}dragT=performance.now();const n=P2(e),dx=n.x-o.x,dy=n.y-o.y;pt.set(e.pointerId,n);moved+=Math.abs(dx)+Math.abs(dy);
    if(pt.size===2){const[a,b]=[...pt.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)zoom(pinch/d);pinch=d}else if(mode==='hall'){goal.z=lim(goal.z-dy*.09);goal.a=Math.max(-.5,Math.min(.5,goal.a-dx*.0025))}else{goal.a-=dx*.0062;goal.e=Math.max(-.02,Math.min(.95,goal.e+dy*.0045));now.a=goal.a;now.e=goal.e}wake()});
  const up=e=>{if(!pt.delete(e.pointerId))return;pinch=0;if(!pt.size){drag=null;cv.classList.remove('grab');if(moved<7&&e.type==='pointerup'){const u=hit(e);if(u&&u!==sel)select(u)}}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  const lim=z=>Math.max(-reach+6,Math.min(2,z)),zoom=f=>{if(mode==='hall')goal.z=lim(goal.z+(f-1)*26);else{const m=slots.get(sel)?.m||15;goal.d=Math.max(m*.72,Math.min(m*2.3,goal.d*f))}wake()};
  cv.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.0022))},{passive:false});
  const ray=new T.Raycaster(),v2=new T.Vector2();function hit(e){const b=cv.getBoundingClientRect();v2.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(v2,cam);let best=null,bd=1e9;const p=new T.Vector3();for(const s of slots.values()){if(!s.g.visible)continue;p.set(s.x,1.6,s.z);const d=ray.ray.distanceToPoint(p),l=p.distanceTo(cam.position);if(d<s.m*.3&&l<bd){bd=l;best=s.u}}return best}
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();dispatchEvent(new Event('nefp:no3d'))});
  document.addEventListener('visibilitychange',wake);new ResizeObserver(wake).observe(cv);
  return{set,select,over,wake,near:isNear,step(d){if(!order.length)return;const i=order.indexOf(sel);select(order[(i<0?0:i+d+order.length)%order.length])},get mode(){return mode},get busy(){return todo.length>0||loading>0||!!raf||[...slots.values()].some(s=>detailOf(s.u)&&!s.bad&&!s.hi)&&slots.size<=MAXD}}}
