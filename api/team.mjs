import {createHash} from 'node:crypto';import {route,Fail,rpc,json,body} from '../server/lib.mjs';
/* Zusammen spielen. Ohne Konto: jeder Browser hat eine zufaellige Kennung und einen geheimen Schluessel. Nur geprueft weitergeben */
const UID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,PL=/^[a-zA-Z0-9_.-]{2,80}$/,FAM=/^[a-z_]{1,12}$/,MAPS=['archipelago','city','kamchatka','islands'],ROLE=['sat','strike','sead','bait','cover'];
const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)?Math.max(a,Math.min(b,Math.round(v))):null;
const text=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g,'').trim().slice(0,n);
const state=s=>({u:PL.test(s?.u||'')?s.u:null,x:num(s?.x,-2e5,2e5),z:num(s?.z,-2e5,2e5),h:num(s?.h,-500,3e4),v:num(s?.v,0,5000),d:num(s?.d,-360,360),a:s?.a?1:0,f:num(s?.f,0,20)});
function plan(p){if(!p||typeof p!=='object'||!MAPS.includes(p.map)||!Array.isArray(p.o))return null;
  return{map:p.map,side:num(p.side,0,9),foe:p.foe==='ost'?'ost':'west',era:num(p.era,0,20),at:num(p.at,0,9e12),o:p.o.slice(0,32).filter(q=>UID.test(q?.id||'')&&ROLE.includes(q.r)).map(q=>({id:q.id,r:q.r,g:num(q.g,0,20),oi:num(q.oi,0,2000),x:num(q.x,-2e5,2e5),z:num(q.z,-2e5,2e5),t:text(q.t,40),f:FAM.test(q.f||'')?q.f:null,n:num(q.n,0,200),w:text(q.w,40),d:num(q.d,0,2e5),e:num(q.e,-600,600),bx:num(q.bx,-2e5,2e5),bz:num(q.bz,-2e5,2e5),bh:num(q.bh,0,2e4),bs:text(q.bs,40),k:num(q.k,0,3)})),
    s:Array.isArray(p.s)?p.s.slice(0,16).map(q=>({g:num(q?.g,0,20),at:num(q?.at,0,9e12),lock:q?.lock?1:0,p:num(q?.p,0,100)})):[]}}
export const POST=route(async req=>{const b=await body(req,20000);
  if(!UID.test(b.id||'')||typeof b.key!=='string'||b.key.length<20||b.key.length>80||!['sync','new','join','with','leave','lead'].includes(b.op)||!MAPS.includes(b.map))throw new Fail(400,'ungueltig');
  const arg=b.op==='join'?String(b.arg||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6):['with','lead'].includes(b.op)?(UID.test(b.arg||'')?b.arg:null):null;if(['join','with','lead'].includes(b.op)&&!arg)throw new Fail(400,'ungueltig');
  const d=await rpc('app_team',{p_id:b.id,p_key:createHash('sha256').update(b.key).digest('hex'),p_op:b.op,p_arg:arg,p_name:text(b.name,24)||'Pilot',p_map:b.map,p_side:num(b.side,0,9)??0,p_open:!!b.open,p_marks:Array.isArray(b.marks)?[...new Set(b.marks.filter(m=>/^[0-9a-f]{12}$/.test(m)))].slice(0,60):[],p_state:state(b.state),p_plan:b.plan?plan(b.plan):null});
  return json(d)});
