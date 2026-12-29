/* Gemeinsames fuer alle Vercel-Funktionen. Ohne Zusatzpakete */
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
const E=k=>(process.env[k]||'').trim();
export const env=E,ready=()=>!!(E('SUPABASE_URL')&&E('SUPABASE_PUBLISHABLE_KEY')&&E('SUPABASE_SECRET_KEY'));
export const providers=()=>(E('AUTH_PROVIDERS')||'discord').split(',').map(s=>s.trim()).filter(p=>['discord','email'].includes(p));
export class Fail extends Error{constructor(status,code){super(code);this.status=status}}
export const json=(d,status=200,headers=[])=>{const h=new Headers({'content-type':'application/json; charset=utf-8','cache-control':'no-store'});for(const [k,v] of headers)h.append(k,v);return new Response(JSON.stringify(d),{status,headers:h})};
/* faengt Fehler ab und prueft bei aendernden Aufrufen, dass sie von der eigenen Seite kommen */
const fresh=new WeakMap();
/* verlaengerte Sitzung immer mitschicken, auch bei Fehlern, sonst waere man abgemeldet */
const keep=(req,r)=>{if(fresh.has(req)&&!r.headers.getSetCookie().some(c=>c.startsWith(AT+'=')))for(const c of fresh.get(req))r.headers.append(...c);return r};
export const route=fn=>async req=>keep(req,await guarded(fn,req));
const guarded=async(fn,req)=>{try{
  if(!['GET','HEAD'].includes(req.method)){const o=req.headers.get('origin');if(!o||new URL(o).host!==host(req))throw new Fail(403,'fremde_seite')}
  if(!ready())throw new Fail(503,'nicht_eingerichtet');return await fn(req)}
  catch(e){if(e instanceof Fail)return json({error:e.message},e.status);console.error(e);return json({error:'server'},500)}};
export const host=req=>req.headers.get('x-forwarded-host')||req.headers.get('host')||new URL(req.url).host;
export const origin=req=>{const h=host(req);return(/^(localhost|127\.0\.0\.1)(:|$)/.test(h)?'http://':'https://')+h};
export async function body(req,max=200000){const t=await req.text();if(t.length>max)throw new Fail(413,'zu_gross');try{const d=JSON.parse(t);if(d&&typeof d==='object')return d}catch(e){}throw new Fail(400,'ungueltig')}

/* ---------- Supabase ---------- */
const head=(key,token)=>({apikey:key,'content-type':'application/json',...(token?{authorization:'Bearer '+token}:key.startsWith('eyJ')?{authorization:'Bearer '+key}:{})});
const call=(path,o)=>fetch(E('SUPABASE_URL').replace(/\/$/,'')+path,{...o,signal:AbortSignal.timeout(9000)});
export async function rpc(fn,args={}){const r=await call('/rest/v1/rpc/'+fn,{method:'POST',headers:head(E('SUPABASE_SECRET_KEY')),body:JSON.stringify(args)});const t=await r.text();
  if(!r.ok){let c='';try{c=JSON.parse(t).code}catch(e){}if(c==='23505')throw new Fail(409,'vergeben');if(/^2[23]/.test(c))throw new Fail(400,'ungueltig');throw new Error(`${fn}: ${r.status} ${t.slice(0,300)}`)}return t?JSON.parse(t):null}
export async function auth(path,{method='POST',data,token,secret,ip}={}){const r=await call('/auth/v1'+path,{method,headers:{...head(E(secret?'SUPABASE_SECRET_KEY':'SUPABASE_PUBLISHABLE_KEY'),token),...(ip?{'x-forwarded-for':ip}:{})},body:data?JSON.stringify(data):undefined});let d=null;try{d=await r.json()}catch(e){}return{ok:r.ok,status:r.status,d}}

/* ---------- Sitzung in HttpOnly-Cookies ---------- */
const AT='__Host-nefp-a',RT='__Host-nefp-r';export const PK='__Host-nefp-p';
export const cookies=req=>Object.fromEntries((req.headers.get('cookie')||'').split(/;\s*/).map(c=>{const i=c.indexOf('=');return[c.slice(0,i),c.slice(i+1)]}));
export const cookie=(n,v,age)=>['set-cookie',`${n}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`];
export const signIn=s=>[cookie(AT,s.access_token,Math.max(60,s.expires_in||3600)),cookie(RT,s.refresh_token,60*60*24*60)];
export const signOut=()=>[cookie(AT,'',0),cookie(RT,'',0)];
export const token=req=>cookies(req)[AT];
/* {id,email} oder null, wenn nicht angemeldet */
export async function user(req){const c=cookies(req);
  if(c[AT]){const r=await auth('/user',{method:'GET',token:c[AT]});if(r.ok)return{id:r.d.id,email:r.d.email};if(r.status>=500)throw new Error('auth '+r.status)}
  if(!c[RT])return null;const r=await auth('/token?grant_type=refresh_token',{data:{refresh_token:c[RT]}});if(!r.ok){if(r.status>=500||r.status===429)throw new Error('auth '+r.status);return null}
  fresh.set(req,signIn(r.d));return{id:r.d.user.id,email:r.d.user.email}}
export async function need(req){const u=await user(req);if(!u)throw new Fail(401,'nicht_angemeldet');return u}
export const isAdmin=u=>!!u.email&&E('ADMIN_EMAILS').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean).includes(u.email.toLowerCase());

export const pkce=()=>{const v=randomBytes(40).toString('base64url');return{v,c:createHash('sha256').update(v).digest('base64url')}};
export const ipOf=req=>(req.headers.get('x-real-ip')||(req.headers.get('x-forwarded-for')||'').split(',')[0]||'').trim();
/* Ohne TRACK_SECRET wird der Schluessel aus dem geheimen Supabase-Schluessel abgeleitet */
const trackKey=()=>E('TRACK_SECRET')||createHmac('sha256',E('SUPABASE_SECRET_KEY')).update('besucherzaehlung').digest('hex');
/* Besucherkennung: gilt nur einen Tag, IP und Browser lassen sich daraus nicht zuruecklesen */
export const visitor=req=>createHmac('sha256',trackKey()).update([new Date().toISOString().slice(0,10),ipOf(req),req.headers.get('user-agent')||''].join('|')).digest('hex').slice(0,32);
export const same=(a,b)=>{const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&x.length>0&&timingSafeEqual(x,y)};
