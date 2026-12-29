import {route,Fail,env,same,rpc,json} from '../server/lib.mjs';
/* taeglich: Besucher zu Tagessummen zusammenfassen, Rohdaten loeschen. Mehrfaches Aufrufen aendert nichts, darum geht es auch ohne CRON_SECRET */
export const GET=route(async req=>{if(env('CRON_SECRET')&&!same(req.headers.get('authorization'),'Bearer '+env('CRON_SECRET')))throw new Fail(401,'nein');await rpc('app_cleanup');return json({ok:1})});
