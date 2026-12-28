import {route,Fail,need,isAdmin,rpc,json} from '../server/lib.mjs';
/* Nutzerzahlen, nur fuer Adressen in ADMIN_EMAILS */
export const GET=route(async req=>{const u=await need(req);if(!isAdmin(u))throw new Fail(403,'kein_zugriff');return json(await rpc('app_stats'))});
