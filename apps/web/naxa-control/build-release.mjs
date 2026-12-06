// Native Cloudflare Pages production rebuild requested 2026-12-06; build logic unchanged.
import {pagesStaffProfile} from './src/release-profile.mjs';
import {writeFile} from 'node:fs/promises';
const flags=pagesStaffProfile(process.env);
if(flags)Object.assign(process.env,flags);
const {build}=await import('vite');
await build();
if(flags){
 const sha=process.env.CF_PAGES_COMMIT_SHA??'';
 await writeFile(new URL('./dist/control-release.json',import.meta.url),JSON.stringify({version:1,profile:'loyable-staff',commit:/^[a-f0-9]{40}$/.test(sha)?sha:null,staff_governance:true,password_only:flags.VITE_CONTROL_PASSWORD_ONLY==='true',staff_default:flags.VITE_CONTROL_STAFF_DEFAULT==='true',financial_reads:flags.VITE_CONTROL_FINANCIAL_READS==='true',inventory:flags.VITE_CONTROL_INTEGRATION_READS==='true',native_clients:flags.VITE_CONTROL_NATIVE_CLIENTS==='true'})+'\n');
}
