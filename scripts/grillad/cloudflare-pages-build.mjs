// GRILLAD only: static candidate, no deployment or provider credentials.
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
export function validate(env){
 for(const [k,v] of Object.entries(env)){
  if(!k.startsWith('VITE_'))continue;
  if(/SECRET|SERVICE_ROLE|PRIVATE_KEY|PASSWORD|TOKEN/i.test(k)||/^sb_secret_/i.test(v??''))throw Error('PRIVATE_WEB_CONFIG');
  if(/^[\w-]+\.[\w-]+\.[\w-]+$/.test(v??'')){
   let claims;try{claims=JSON.parse(Buffer.from(v.split('.')[1],'base64url').toString())}catch{}
   if(claims?.role==='service_role')throw Error('PRIVATE_WEB_CONFIG');
  }
 }
 const replay=env.VITE_GRILLAD_HOSTED_REPLAY==='1';
 const pinnedReplay='https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/grillad-replay';
 if(replay&&(env.GITHUB_ACTIONS!=='true'||env.GITHUB_REPOSITORY!=='audreymendomo23-netizen/FAMILLE-NAXA'||env.GITHUB_REF!=='refs/heads/work/grillad-foundation-20261127'||env.VITE_GRILLAD_API_URL!==pinnedReplay))throw Error('GRILLAD_REPLAY_CI_ONLY');
 if(env.VITE_GRILLAD_API_URL){
  const u=new URL(env.VITE_GRILLAD_API_URL);
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.port||!u.hostname.endsWith('.supabase.co')||(!replay&&u.pathname!=='/functions/v1/grillad'))throw Error('GRILLAD_API_SCOPE');
 }
 if(env.GRILLAD_RELEASE==='1')throw Error('GRILLAD_RELEASE_BLOCKED_UNTIL_REAL_AUTH_AND_BACKEND');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 validate(process.env);
 const r=spawnSync('npm',['run','build','--workspace','@famille/grillad-web'],{stdio:'inherit',shell:false});
 if(r.error)throw r.error;process.exitCode=r.status??1;
}
