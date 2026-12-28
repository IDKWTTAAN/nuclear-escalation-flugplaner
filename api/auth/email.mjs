import {route,Fail,providers,body,auth,json,signIn,ipOf} from '../../server/lib.mjs';
/* Ohne Passwort: {email} schickt einen Code, {email,code} meldet an */
export const POST=route(async req=>{if(!providers().includes('email'))throw new Fail(404,'aus');const b=await body(req,2000),email=String(b.email||'').trim().toLowerCase();
  if(!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(email)||email.length>200)throw new Fail(400,'email');
  if(!b.code){const r=await auth('/otp',{data:{email,create_user:true},ip:ipOf(req)});if(r.status===429)throw new Fail(429,'warten');if(!r.ok){console.error('otp',r.status,r.d?.error_code);throw new Fail(502,'versand')}return json({ok:1})}
  const code=String(b.code).trim();if(!/^\d{6,10}$/.test(code))throw new Fail(400,'code');
  const r=await auth('/verify',{data:{type:'email',email,token:code},ip:ipOf(req)});if(!r.ok)throw new Fail(r.status===429?429:400,r.status===429?'warten':'code');return json({ok:1},200,signIn(r.d))});
