import {route,Fail,rpc,json,body,visitor} from '../server/lib.mjs';
/* Gemeinsame Zaehlung aller Fluege (js/flights.js). Nur Summen je Rasterfeld, jede Zahl wird geprueft und begrenzt */
const MAPS=['archipelago','city','kamchatka','islands'],LIM=[60,60,12,12,200,30,200];
export const GET=route(async req=>{const m=new URL(req.url).searchParams.get('map');if(!MAPS.includes(m))throw new Fail(400,'ungueltig');const r=json(await rpc('app_flights',{p_map:m}));r.headers.set('cache-control','public, max-age=300, s-maxage=900, stale-while-revalidate=3600');return r});
export const POST=route(async req=>{const b=await body(req,120000),n=v=>typeof v==='number'&&Number.isFinite(v);
  if(!MAPS.includes(b.map)||![0,1].includes(b.side)||!Array.isArray(b.c)||!b.c.length||b.c.length>600)throw new Fail(400,'ungueltig');const seen=new Set;
  const c=b.c.map(a=>{if(!Array.isArray(a)||a.length!==12||!a.every(n)||!Number.isInteger(a[0])||a[0]<0||a[0]>2303||seen.has(a[0]))throw new Fail(400,'ungueltig');seen.add(a[0]);const v=LIM.map((l,i)=>Math.max(0,Math.min(l,Math.round(a[i+1])))),d=(x,k)=>Math.max(-k,Math.min(k,+x.toFixed(2)));return[a[0],...v,d(a[8],v[6]),d(a[9],v[6]),d(a[10],v[4]),d(a[11],v[4])]});
  const ok=await rpc('app_flights_add',{p_visitor:visitor(req),p_map:b.map,p_side:b.side,p_matches:n(b.m)?Math.max(0,Math.min(5,Math.round(b.m))):0,p_cells:c});if(!ok)throw new Fail(429,'warten');return json({ok:1})});
