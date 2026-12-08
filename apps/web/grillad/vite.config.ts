import {defineConfig,loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
export default defineConfig(({mode})=>{
 const env=loadEnv(mode,process.cwd(),'VITE_');
 const pagesRelease=process.env.CF_PAGES==='1'&&process.env.CF_PAGES_BRANCH==='work/grillad-foundation-20261127';
 // Explicit configuration (including a kill switch set to false) takes precedence.
 const firstUse=env.VITE_GRILLAD_FIRST_USE??(pagesRelease?'true':'false');
 return {define:{'import.meta.env.VITE_GRILLAD_FIRST_USE':JSON.stringify(firstUse)},plugins:[react(),{name:'grillad-pwa-shell',apply:'build',closeBundle(){
 const dist=resolve(process.cwd(),'dist');const assets=readdirSync(resolve(dist,'assets')).map(x=>'/assets/'+x).sort();
 const menuPhotos=readdirSync(resolve(dist,'grillad-menu')).filter(x=>/^[a-z0-9-]+-[a-f0-9]{16}\.webp$/.test(x)).map(x=>'/grillad-menu/'+x).sort();
 const files=['/index.html','/manifest.webmanifest','/grillad-placeholder.svg',...assets,...menuPhotos];const hash=createHash('sha256');
 for(const p of files)hash.update(readFileSync(resolve(dist,p.slice(1))));
 const sw=resolve(dist,'sw.js');writeFileSync(sw,readFileSync(sw,'utf8').replace('__GRILLAD_ASSETS__',JSON.stringify(files)).replace('__GRILLAD_BUILD__',hash.digest('hex').slice(0,16)));
 if(pagesRelease){const sha=process.env.CF_PAGES_COMMIT_SHA??'';writeFileSync(resolve(dist,'grillad-release.json'),JSON.stringify({commit:/^[a-f0-9]{40}$/.test(sha)?sha:null,first_use:firstUse==='true'})+'\n');}
 }}]};
});

// Request native Cloudflare Pages release of the qualified first-use profile, 2026-12-06.

// Production release of qualified guided first-use refactor, 2026-12-06.

// Publish the qualified eight-character personal-password policy, 2026-12-06.

// Native Pages release of the qualified NAXA-only account access screens, 2026-12-07.

// Release of qualified read-only assistant and NAXA-only access, 2026-12-07.
