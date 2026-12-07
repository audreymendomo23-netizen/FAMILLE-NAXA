// Native Cloudflare Pages release: qualified My NAXA password-only production profile.
import {pagesStaffProfile} from './src/release-profile.mjs';
import {readFile,writeFile} from 'node:fs/promises';
const preview=process.env.CF_PAGES==='1'&&process.env.CF_PAGES_BRANCH==='work/my-naxa-pwa-hotfix-20261207';
// This exact preview branch is only for the installed-app launch check.
// Real credentials and payment actions stay exclusively on the authorized production origin.
if(preview)Object.assign(process.env,{VITE_ADMIN_SUPABASE_URL:'',VITE_ADMIN_PUBLIC_KEY:'',VITE_CONTROL_GOOGLE_LOGIN:'false',VITE_CONTROL_CLIENT_PROVISION:'false',VITE_CONTROL_NATIVE_CLIENTS:'false',VITE_CONTROL_RELEASE_MODE:'admin-initial'});
const flags=pagesStaffProfile(process.env);
if(flags)Object.assign(process.env,flags);
const {build}=await import('vite');
await build();
const {renderPwaIcons}=await import('./src/pwa-icons.mjs');
for(const icon of renderPwaIcons(await readFile(new URL('./public/icon.svg',import.meta.url),'utf8'))){
 await writeFile(new URL('./dist/'+icon.name,import.meta.url),icon.bytes);
}
if(preview){
 const sha=process.env.CF_PAGES_COMMIT_SHA??'';
 await writeFile(new URL('./dist/control-release.json',import.meta.url),JSON.stringify({version:1,profile:'pwa-preview',commit:/^[a-f0-9]{40}$/.test(sha)?sha:null,authentication:false,payments:false})+'\n');
}
if(flags){
 const sha=process.env.CF_PAGES_COMMIT_SHA??'';
 await writeFile(new URL('./dist/control-release.json',import.meta.url),JSON.stringify({version:1,profile:'loyable-staff',commit:/^[a-f0-9]{40}$/.test(sha)?sha:null,staff_governance:true,password_only:flags.VITE_CONTROL_PASSWORD_ONLY==='true',staff_default:flags.VITE_CONTROL_STAFF_DEFAULT==='true',financial_reads:flags.VITE_CONTROL_FINANCIAL_READS==='true',inventory:flags.VITE_CONTROL_INTEGRATION_READS==='true',native_clients:flags.VITE_CONTROL_NATIVE_CLIENTS==='true'})+'\n');
}
