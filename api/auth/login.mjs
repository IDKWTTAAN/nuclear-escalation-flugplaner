import {route,Fail,providers,pkce,origin,cookie,PK,env} from '../../server/lib.mjs';
/* Anmelden mit Discord: weiter zu Supabase, das zu Discord leitet */
export const GET=route(async req=>{if(!providers().includes('discord'))throw new Fail(404,'aus');const {v,c}=pkce(),u=new URL(env('SUPABASE_URL').replace(/\/$/,'')+'/auth/v1/authorize');
  u.search=new URLSearchParams({provider:'discord',redirect_to:origin(req)+'/api/auth/callback',code_challenge:c,code_challenge_method:'s256'});
  const h=new Headers({location:u.href,'cache-control':'no-store'});h.append(...cookie(PK,v,600));return new Response(null,{status:302,headers:h})});
