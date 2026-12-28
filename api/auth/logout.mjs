import {route,auth,token,signOut,json} from '../../server/lib.mjs';
export const POST=route(async req=>{const t=token(req);if(t)await auth('/logout?scope=local',{token:t}).catch(()=>{});return json({ok:1},200,signOut())});
