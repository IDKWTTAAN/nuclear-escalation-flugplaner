import {route,rpc,json} from '../server/lib.mjs';
export const GET=route(async req=>{const t=new URL(req.url).searchParams.get('zeit'),d=await rpc('app_board',{p_days:t==='woche'?7:t==='monat'?30:null});const r=json(d);r.headers.set('cache-control','public, max-age=0, s-maxage=60, stale-while-revalidate=300');return r});
