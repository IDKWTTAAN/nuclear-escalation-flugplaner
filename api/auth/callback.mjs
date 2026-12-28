import {route,auth,cookies,cookie,PK,signIn} from '../../server/lib.mjs';
export const GET=route(async req=>{const code=new URL(req.url).searchParams.get('code'),v=cookies(req)[PK];let set=[],to='/?konto=fehler';
  if(code&&v){const r=await auth('/token?grant_type=pkce',{data:{auth_code:code,code_verifier:v}});if(r.ok){set=signIn(r.d);to='/?konto=ok'}}
  const h=new Headers({location:to,'cache-control':'no-store'});for(const c of[...set,cookie(PK,'',0)])h.append(...c);return new Response(null,{status:302,headers:h})});
