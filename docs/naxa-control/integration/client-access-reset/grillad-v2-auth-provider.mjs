// Server-side Auth transport. Credentials stay on the server. No hosted activation.
const uuid=/^[a-f0-9-]{36}$/i;
export function createGrilladV2AuthProvider({url,anon,service,fetcher=fetch}){
 const base=new URL(url);
 if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash||base.pathname!=='/'||!anon||!service||anon===service)throw Error('GR_V2_AUTH_CONFIG');
 async function call(path,{method='GET',key=service,token=key,body}={}){
  const r=await fetcher(new URL(path,base).href,{method,headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('GR_V2_AUTH_FAILED');
  return r.status===204?null:r.json();
 }
 const path=id=>{if(!uuid.test(id??''))throw Error('GR_V2_AUTH_ID');return '/auth/v1/admin/users/'+encodeURIComponent(id);};
 return Object.freeze({
  read:async id=>call(path(id)),
  async change(id,password,metadata){
   const result=await call(path(id),{method:'PUT',body:{password,app_metadata:metadata}});
   if(result?.id!==id||result.app_metadata?.grillad_first_use_attempt!==metadata.grillad_first_use_attempt||result.app_metadata?.must_change_password!==false)throw Error('GR_V2_AUTH_MARKER');
  },
  async verifyAndRevoke(email,password){
   if(typeof email!=='string'||!/^grillad-[a-f0-9]{48}@accounts\.grillad\.invalid$/.test(email))throw Error('GR_V2_AUTH_ALIAS');
   const proof=await call('/auth/v1/token?grant_type=password',{method:'POST',key:anon,body:{email,password}});
   if(!uuid.test(proof?.user?.id??'')||proof.user.email!==email||typeof proof.access_token!=='string'||!proof.access_token)throw Error('GR_V2_AUTH_PROOF');
   await call('/auth/v1/logout?scope=global',{method:'POST',key:anon,token:proof.access_token});
   return proof.user;
  }
 });
}
