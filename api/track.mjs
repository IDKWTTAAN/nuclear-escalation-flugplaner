import {route,rpc,body,env,visitor} from '../server/lib.mjs';
const EV=['visit','plan','live','match','login'],BOT=/bot|crawl|spider|headless|preview|lighthouse/i,no=()=>new Response(null,{status:204});
export const POST=route(async req=>{const b=await body(req,300);if(!env('TRACK_SECRET')||!EV.includes(b.e)||BOT.test(req.headers.get('user-agent')||'')||req.headers.get('sec-gpc')==='1'||req.headers.get('dnt')==='1')return no();await rpc('app_track',{p_visitor:visitor(req),p_event:b.e});return no()});
