import {route,Fail,need,rpc,json,body,auth,signOut,isAdmin} from '../server/lib.mjs';
const PL=/^[a-zA-Z0-9_.-]{2,80}$/,MAPS=['archipelago','city','kamchatka','islands'],CAT=['radar','launcher','ewr','ship','depot','aa','arty','tank','veh','air'],UID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const int=(v,m)=>Math.max(0,Math.min(m,Math.floor(Number(v))||0));
function match(q){if(!q||!UID.test(q.id)||!MAPS.includes(q.map)||!Number.isFinite(q.at)||q.at<Date.parse('2026-01-01'))return null;
  const kills={};for(const c of CAT){const n=int(q.kills?.[c],200);if(n)kills[c]=n}return{id:q.id,at:new Date(Math.min(q.at,Date.now())).toISOString(),map:q.map,plane:PL.test(q.plane||'')?q.plane:null,kills,deaths:int(q.deaths,100)}}
/* Eigene Daten lesen. Mit ?export=1 als Datei */
export const GET=route(async req=>{const u=await need(req),d=await rpc('app_me',{p_user:u.id}),h=[];if(new URL(req.url).searchParams.has('export'))h.push(['content-disposition','attachment; filename="flugplaner-daten.json"']);return json({id:u.id,email:u.email,admin:isAdmin(u),...d},200,h)});
/* {garage:[...]}, {matches:[...]}, {name,public}: einzeln oder zusammen */
export const PUT=route(async req=>{const u=await need(req),b=await body(req);
  if('name' in b||'public' in b){const name=String(b.name||'').trim().replace(/\s+/g,' ')||null;if(name&&!/^[A-Za-z0-9ÄÖÜäöüß_. -]{3,24}$/.test(name)||b.public&&!name)throw new Fail(400,'name');await rpc('app_profile',{p_user:u.id,p_name:name,p_public:!!b.public})}
  if(Array.isArray(b.garage))await rpc('app_garage',{p_user:u.id,p_planes:[...new Set(b.garage.filter(x=>typeof x==='string'&&PL.test(x)))].slice(0,600)});
  let n=0;if(Array.isArray(b.matches)){const l=b.matches.slice(0,200).map(match).filter(Boolean);if(l.length)n=await rpc('app_matches',{p_user:u.id,p_list:l})}
  return json({ok:1,n})});
/* ?nur=gefechte loescht die Punkte, sonst das ganze Konto */
export const DELETE=route(async req=>{const u=await need(req);if(new URL(req.url).searchParams.get('nur')==='gefechte'){await rpc('app_reset',{p_user:u.id});return json({ok:1})}
  const r=await auth('/admin/users/'+u.id,{method:'DELETE',secret:1});if(!r.ok&&r.status!==404)throw new Error('loeschen '+r.status);return json({ok:1},200,signOut())});
