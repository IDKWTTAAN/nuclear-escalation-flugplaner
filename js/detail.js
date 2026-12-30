/* Detaillierte Flugzeugmodelle aus models/ (FlightGear, GPL). Werden einzeln und erst bei Bedarf geladen.
   Baureihen ohne eigene Datei bleiben beim Modell aus models.js. */
import * as T from './vendor/three.min.js';
import {typeOf,paintOf,camo} from './models.js?v=46';
import {finish} from './finish.js?v=46';
const V='?v=46',D={f16:'f16',f15:'f15',f14:'f14',f18:'f18',f18e:'f18',f4:'f4',f5:'f20',f20:'f20',f104:'f104',f106:'f106',f102:'f106',f117:'f117',f35:'f35',f86:'f86',fj4:'f86',f8:'f8',a4:'a4',a4m:'a4k',a6:'a6',a10:'a10',harrier:'harrier',av8b:'av8b',b52:'b52',
  mig17:'mig15',mig21:'mig21',mig23:'mig23',mig27:'mig23',mig29:'mig29',su25:'su25',su25t:'su25',su27:'su27',su33:'su37',yak130:'yak130',m346:'yak130',mirage3:'mirage3',kfir:'mirage3',iar93:'jaguar',j35:'f35',j7e:'mig21',mirageF1:'mirageF1',mirage2000:'mirage2000',etendard:'etendard',mystere:'mystere',rafale:'rafale',
  ef2000:'ef2000',tornado:'tornado',jaguar:'jaguar',t2:'jaguar',alphajet:'alphajet',hawk:'hawk',g91:'g91',viggen:'viggen',draken:'draken',gripen:'gripen',hunter:'hunter',lightning:'lightning',buccaneer:'buccaneer',vixen:'vixen',venom:'venom'};
/* Baumuster, die nur aehnlich sind: das zeigt die Garage an */
const NEAR=/^(kfir|iar_93|j_22|j_35|j_7e|f_102|f-5|nf_5|fj_4|mig-17|mig_27|mig_23bn|m_346|t2|f1$|md_460|fa_18[ef]|su_25(t|sm)|su_30|j_16|f_106)/;
export function detailOf(u){const s=u.toLowerCase(),k=typeOf(u);if(!k)return null;if(/^f_15(e|ex|i)/.test(s))return'f15e';if(/^tornado_(f3|adv)/.test(s))return'tornadof3';if(/^saab_aj/.test(s))return'ajviggen';if(/^su_(35|30)/.test(s))return s.startsWith('su_35')?'su27':'su37';return D[k]||null}
export const isNear=u=>NEAR.test(u.toLowerCase())&&!!detailOf(u);
/* Lackierung je Nation: [Datei, Name der zu ersetzenden Textur] */
function skinOf(u,k,nat){const s=u.toLowerCase(),pick=(m,t)=>m?[k+'-'+m,t]:null;
  if(k==='mig21')return pick(/iaf|bison/.test(s)?'india':/hungary/.test(s)||nat==='hungary'?'hungary':/finland/.test(s)?'finland':nat==='germany'?'germany':nat==='china'||/^j_7/.test(s)?'china':/f13|_s$|pfm/.test(s)?'silver':/smt|bis$/.test(s)?'ussr':null,'Default');
  if(k==='ef2000')return pick({germany:'germany',italy:'italy',britain:'britain'}[nat],'EF-Typhoon');
  if(k==='tornado')return pick(/mfg/.test(s)?'navy':{germany:'germany',italy:'italy'}[nat],'GR4');
  if(k==='f35')return pick(/raaf/.test(s)?'australia':/35i/.test(s)?'israel':/italy/.test(s)?'italy':/netherlands/.test(s)?'netherlands':null,'BF03');
  if(k==='su27')return pick(nat==='china'?'china':null,'USSRGv689IAP');if(k==='f15')return pick(nat==='israel'?'israel':null,'mainfuse48');
  if(k==='ajviggen')return pick('camo','j37_texture');if(k==='jaguar')return pick(/_is$/.test(s)?'desert':null,'RAFcamo');if(k==='mig23')return pick(/mla$|mld|ml$/.test(s)?'grey':null,'55_white_VVS');return null}
const gl=new T.GLTFLoader();gl.setMeshoptDecoder(T.MeshoptDecoder);const tl=new T.TextureLoader(),files={},skins={};
const file=k=>files[k]||=gl.loadAsync(`models/${k}.glb${V}`).then(g=>g.scene).catch(e=>{delete files[k];throw e});
const skin=n=>skins[n]||=tl.loadAsync(`models/skins/${n}.webp${V}`).then(t=>{t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;return t}).catch(e=>{delete skins[n];throw e});
/* Feinabstimmung: Baumuster mit sehr heller Textur abtoenen, vorhandene Blechstoesse nicht verdoppeln */
const TINT={f16:'#b9c2c9',f117:'#b4bac2'},LINE={f117:.2,f16:.7,f15:.7,su27:.25,mig21:.2},INNEN=/cockpit|panel|seat|bezel|gauge|wheel|tyre|tire|gear|intake|engine|nozzle|webbing|button|glass|canopy|mirror|cotton/i;
const glass=new T.MeshStandardMaterial({color:'#2b3f4a',roughness:.05,metalness:.25,transparent:true,opacity:.5,depthWrite:false});
/* fertiges Modell in Originalgroesse, steht auf y=0, Nase nach +z */
export async function detail(u,p,dim,nat){const k=detailOf(u);if(!k)return null;const sk=skinOf(u,k,nat),[src,tx]=await Promise.all([file(k),sk?skin(sk[0]).catch(()=>null):null]);
  const g=src.clone(true),own=[],swap=new Map(),lo=g.getObjectByName('lo'),hi=[...g.children].filter(o=>o!==lo);g.traverse(o=>{if(!o.isMesh)return;const m=o.material,n=m.name||'';
    if(swap.has(m)){o.material=swap.get(m);o.castShadow=o.receiveShadow=true;return}
    if(n==='glass'){o.material=glass;o.renderOrder=2;o.castShadow=false;return}
    if(n==='auto'){const pal=paintOf(u,p,nat,typeOf(u)),c=o.material=m.clone();own.push(c);swap.set(m,c);c.map=camo(pal,u.length);c.color.set('#fff');finish(c,{line:.9,rough:pal==='silver'?.27:.38,metal:pal==='silver'?.72:.1})}
    else if(tx&&n==='skin:'+n.slice(5)&&n.slice(5).replace(/\.\w+$/,'')===sk[1]){const c=o.material=m.clone();own.push(c);swap.set(m,c);c.map=tx;finish(c,{line:LINE[k]??.45})}
    /* uebrige Lackteile: einmal je Datei veredeln */
    else if(!m.userData.lack&&/^(skin:|paint)/.test(n)&&!INNEN.test(n)){m.userData.lack=1;const c=TINT[k];if(c&&n.startsWith('skin:'))m.color.multiply(new T.Color(c));finish(m,n==='paint'?{line:.7,rough:.4}:{line:LINE[k]??.45})}
    if(o.material.map)o.material.map.anisotropy=8;o.castShadow=o.receiveShadow=true});
  const b=new T.Box3();for(const o of hi)b.expandByObject(o);const z=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),kl=dim[0]/z.z,swing=/f14|tornado|mig23/.test(k),ks=swing?kl:Math.max(kl*.86,Math.min(kl*1.16,dim[1]/z.x)),ky=(kl+ks)/2;
  const w=new T.Group();g.position.set(-c.x,-b.min.y,-c.z);const f=new T.Group();f.add(g);f.scale.set(ks,ky,kl);w.add(f);w.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false});w.matrixAutoUpdate=true;
  /* nah: volles Modell, fern: die mitgelieferte Fernstufe */
  w.userData={own,far(v){for(const o of hi)o.visible=!v;if(lo)lo.visible=v}};w.userData.far(!!lo);return w}
/* alles freigeben, wenn die Halle schliesst */
export async function purge(){const F=Object.values(files),K=Object.values(skins);for(const o of[files,skins])for(const k in o)delete o[k];for(const p of F){const s=await p.catch(()=>null);s?.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();const m=o.material;if(m.map){m.map.dispose();m.map.source?.data?.close?.()}if(m!==glass)m.dispose()})}for(const p of K)(await p.catch(()=>null))?.dispose();glass.dispose()}
export const drop=w=>w.userData.own?.forEach(m=>m.dispose());
