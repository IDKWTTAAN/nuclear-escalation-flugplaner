/* Lokaler Testserver: Seite, alle /api-Funktionen und ein nachgebautes Supabase (PGlite). Kein echtes Konto noetig.
   npm i --prefix /tmp/pg @electric-sql/pglite; PGLITE=/tmp/pg node tests/dev.mjs */
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {createHash,randomUUID} from 'node:crypto';import {pathToFileURL} from 'node:url';import {createRequire} from 'node:module';
const ROOT=path.resolve(import.meta.dirname,'..'),PORT=+(process.env.PORT||8130),req_=createRequire(path.join(process.env.PGLITE||ROOT,'x.js'));const {PGlite}=await import(pathToFileURL(req_.resolve('@electric-sql/pglite')));
export const db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text);grant usage on schema public to service_role,anon,authenticated;`);
for(const f of fs.readdirSync(ROOT+'/supabase/migrations').sort())await db.exec(fs.readFileSync(`${ROOT}/supabase/migrations/${f}`,'utf8'));
/* --- Supabase-Ersatz --- */
const AT=new Map(),RT=new Map(),CODE=new Map(),PKCE=new Map(),SEC='sb_secret_test',PUB='sb_publishable_test';export const log=[];
const ses=async email=>{let u=(await db.query('select * from auth.users where email=$1',[email])).rows[0];if(!u){u={id:randomUUID(),email};await db.query('insert into auth.users values($1,$2)',[u.id,email])}const a='at-'+randomUUID(),r='rt-'+randomUUID();AT.set(a,u);RT.set(r,u);return{access_token:a,refresh_token:r,expires_in:3600,user:u}};
const sb=http.createServer(async(q,s)=>{let b='';for await(const c of q)b+=c;const d=b?JSON.parse(b):{},u=new URL(q.url,'http://x'),p=u.pathname,send=(c,o,h={})=>{s.writeHead(c,{'content-type':'application/json',...h});s.end(o===undefined?'':JSON.stringify(o))},key=q.headers.apikey,tok=(q.headers.authorization||'').slice(7);
  if(/^sb_/.test(tok))return send(401,{message:'key is no JWT'});
  if(p.startsWith('/rest/v1/rpc/')){const f=p.split('/').pop(),role=key===SEC?'service_role':'anon',n=Object.keys(d);try{const r=await db.transaction(async t=>{await t.exec(`set local role ${role}`);return t.query(`select public.${f}(${n.map((k,i)=>`${k}=>$${i+1}`).join(',')}) as r`,n.map(k=>d[k]))});return send(200,r.rows[0].r)}catch(e){return send(400,{code:e.code,message:e.message})}}
  if(p==='/auth/v1/user'){const x=AT.get(tok);return x?send(200,x):send(403,{})}
  if(p==='/auth/v1/otp'){CODE.set(d.email,'123456');return send(200,{})}
  if(p==='/auth/v1/verify')return CODE.get(d.email)===d.token?(CODE.delete(d.email),send(200,await ses(d.email))):send(403,{error_code:'otp_expired'});
  if(p==='/auth/v1/authorize'){const c=randomUUID();PKCE.set(c,u.searchParams.get('code_challenge'));return send(302,undefined,{location:u.searchParams.get('redirect_to')+'?code='+c})}
  if(p==='/auth/v1/token'){if(u.searchParams.get('grant_type')==='pkce'){const c=PKCE.get(d.auth_code);PKCE.delete(d.auth_code);return c&&c===createHash('sha256').update(d.code_verifier).digest('base64url')?send(200,await ses('discord@example.com')):send(400,{})}const x=RT.get(d.refresh_token);if(!x)return send(400,{});RT.delete(d.refresh_token);return send(200,await ses(x.email))}
  if(p==='/auth/v1/logout'){AT.delete(tok);return send(204)}
  if(p.startsWith('/auth/v1/admin/users/')&&q.method==='DELETE'){if(key!==SEC)return send(403,{});const id=p.split('/').pop();for(const m of[AT,RT])for(const[k,v]of m)if(v.id===id)m.delete(k);await db.query('delete from auth.users where id=$1',[id]);return send(200,{})}
  if(p==='/test/expire'){AT.clear();return send(200,{})}
  if(p==='/test/sql')return send(200,(await db.query(d.q)).rows);
  send(404,{})}).listen(PORT+1);
Object.assign(process.env,{SUPABASE_URL:`http://localhost:${PORT+1}`,SUPABASE_PUBLISHABLE_KEY:PUB,SUPABASE_SECRET_KEY:SEC,TRACK_SECRET:'t',CRON_SECRET:'c',AUTH_PROVIDERS:'discord,email',ADMIN_EMAILS:'chef@example.com'});
/* --- Vercel-Ersatz --- */
const MT={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
http.createServer(async(q,s)=>{const u=new URL(q.url,`http://localhost:${PORT}`);if(u.pathname.startsWith('/api/')){const f=`${ROOT}${u.pathname}.mjs`;if(!fs.existsSync(f)){s.writeHead(404);return s.end()}const m=await import(pathToFileURL(f)),h=m[q.method];if(!h){s.writeHead(405);return s.end()}const c=[];for await(const x of q)c.push(x);
    const r=await h(new Request(u,{method:q.method,headers:{...q.headers,'x-real-ip':q.headers['x-test-ip']||'1.2.3.4'},body:['GET','HEAD'].includes(q.method)?undefined:Buffer.concat(c)}));const o={};r.headers.forEach((v,k)=>{if(k!=='set-cookie')o[k]=v});const sc=r.headers.getSetCookie();if(sc.length)o['set-cookie']=sc;s.writeHead(r.status,o);return s.end(Buffer.from(await r.arrayBuffer()))}
  const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':MT[f.split('.').pop()]||'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(PORT,()=>console.log('http://localhost:'+PORT));
