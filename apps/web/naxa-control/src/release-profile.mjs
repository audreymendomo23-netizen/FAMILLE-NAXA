// Release flags for the single existing My NAXA Pages project. Never include credentials in evidence.
export function pagesStaffProfile(env){
 const productionBranch=env.CF_PAGES_BRANCH==='work/naxa-control-20261203';
 const previewBranch=env.CF_PAGES_BRANCH==='work/naxa-control-staff-preview';
 if(env.CF_PAGES!=='1'||(!productionBranch&&!previewBranch))return null;
 let url;try{url=new URL(env.CF_PAGES_URL)}catch{return null}
 if(url.protocol!=='https:'||url.port||url.username||url.password||!(url.hostname==='naxa-control.pages.dev'||url.hostname.endsWith('.naxa-control.pages.dev')))return null;
 // Explicit false is the release rollback switch; leave the existing LOYABLE build untouched.
 if(env.VITE_CONTROL_DUAL_WORKSPACE==='false')return null;
 if(env.VITE_CONTROL_RELEASE_MODE!=='admin-initial'||env.VITE_CONTROL_CLIENT_PROVISION!=='true'||env.VITE_CONTROL_LOYABLE_PASSWORD_ONLY==='false'||env.VITE_ADMIN_SUPABASE_URL!=='https://idupfjbkwjcavyisxteo.supabase.co'||!env.VITE_ADMIN_PUBLIC_KEY)throw Error('CONTROL_PAGES_BASELINE_REQUIRED');
 if(env.VITE_ADMIN_PUBLIC_KEY.startsWith('sb_secret_'))throw Error('CONTROL_PUBLIC_KEY_REQUIRED');
 if(!env.VITE_ADMIN_PUBLIC_KEY.startsWith('sb_publishable_')){
  let role;try{role=JSON.parse(Buffer.from(env.VITE_ADMIN_PUBLIC_KEY.split('.')[1],'base64url').toString('utf8')).role}catch{}
  if(role!=='anon')throw Error('CONTROL_PUBLIC_KEY_REQUIRED');
 }
 // Opt-in to one immutable preview origin only. Never enable the production alias.
 const preview=previewBranch&&env.CONTROL_SCOPED_STAFF_PREVIEW==='true'&&/^https:\/\/[a-f0-9]{6,64}\.naxa-control\.pages\.dev$/.test(url.origin)&&(!env.CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN||env.CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN===url.origin);
 // Inventory and central native provisioning are installed. Product availability remains decided by the authenticated server.
 return {VITE_CONTROL_SCOPED_STAFF_CANDIDATE:preview?'true':'false',VITE_CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN:preview?url.origin:'',VITE_CONTROL_PASSWORD_ONLY:'true',VITE_CONTROL_DUAL_WORKSPACE:'true',VITE_CONTROL_STAFF_DEFAULT:'true',VITE_CONTROL_FINANCIAL_READS:'true',VITE_CONTROL_MANAGED_PASSWORDS:'true',VITE_CONTROL_STAFF_WORKSPACE:'true',VITE_CONTROL_REGIONAL_WORKSPACE:'true',VITE_CONTROL_STAFF_GOVERNANCE:'true',VITE_CONTROL_INTEGRATION_READS:'true',VITE_CONTROL_NATIVE_CLIENTS:'true',VITE_CONTROL_LOYABLE_PASSWORD_ONLY:'true'};
}
