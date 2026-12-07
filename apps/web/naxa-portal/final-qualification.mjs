import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root='dist',origin=process.env.NAXA_PREVIEW_ORIGIN;
assert.match(origin,/^https:\/\/[0-9a-f]{8}\.naxa-portal\.pages\.dev$/);
await mkdir('final-proof',{recursive:true});
const readJSON=async name=>JSON.parse(await readFile(join(root,name),'utf8'));
const routes=await readJSON('routes.json'),captures=(await readJSON('media/interface-capture-manifest.json')).images,display=await readJSON('media/display-manifest.json');
assert.equal(routes.length,192);
assert.equal(Object.keys(captures).length,8);
assert.equal(captures.jobly.view,'offers');
assert.equal(captures.loyable.view,'owner-dashboard');
assert.equal(captures.jobly.fixture,true);
assert.equal(captures.loyable.fixture,true);
const devices=(await readJSON('media/device-showcase-manifest.json')).images;
const compositions={};
for(const slug of ['jobly','naxa','loyable']){
 const group=Object.values(devices).filter(a=>a.slug===slug);
 const views=Object.fromEntries(group.map(a=>[a.device,{file:a.file,route:a.route,sha256:a.sha256,revision:a.revision,fixture:a.fixture,reviewRun:a.reviewRun}]));
 if(!views.desktop&&captures[slug]){const a=captures[slug];views.desktop={file:a.file,route:a.view,sha256:a.sha256,revision:a.revision,fixture:a.fixture,reviewRun:a.reviewRun};}
 assert.deepEqual(Object.keys(views).sort(),['android','desktop','tablet'],slug+' device coverage');
 assert.equal(new Set(Object.values(views).map(a=>a.file)).size,3,slug+' unique assets');
 assert.equal(new Set(Object.values(views).map(a=>a.sha256)).size,3,slug+' unique hashes');
 assert.ok(Object.values(views).every(a=>a.fixture===true),slug+' editorial fixture provenance');
 for(const view of Object.values(views))assert.equal(createHash('sha256').update(await readFile(join(root,view.file))).digest('hex'),view.sha256,slug+' exact approved screen');
 for(const prefix of ['', 'en/','ar/']){
  const html=await readFile(join(root,prefix,'index.html'),'utf8');
  for(const view of Object.values(views))assert.ok(html.includes('data-original-src="/'+view.file+'"'),slug+' '+prefix+' home screen');
 }
 compositions[slug]=views;
}

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const tasks=new Map();
for(const route of routes){if(route.endsWith('/404.html')||route==='/404.html')continue;tasks.set(route,join(root,route.replace(/^\//,'')+'index.html'));}
for(const a of Object.values(captures))tasks.set('/'+a.file,join(root,a.file));
for(const a of Object.values(devices))tasks.set('/'+a.file,join(root,a.file));
for(const a of Object.values(display.images))tasks.set('/'+a.file,join(root,a.file));
for(const p of ['/style.css','/portal.mjs','/motion.css','/motion.mjs','/sitemap.xml','/robots.txt','/media/interface-capture-manifest.json','/media/device-showcase-manifest.json'])tasks.set(p,join(root,p.slice(1)));
const rows=[];const work=[...tasks.entries()];
async function worker(){while(work.length){const [path,file]=work.shift();try{const expected=await readFile(file),r=await fetch(origin+path,{cache:'no-store',redirect:'follow',signal:AbortSignal.timeout(20000)}),served=Buffer.from(await r.arrayBuffer());const hash=digest(served),expectedHash=digest(expected);const checks={status:r.status===200,origin:new URL(r.url).origin===origin,bytes:hash===expectedHash};if(path.endsWith('/')){checks.noindex=/noindex/i.test(r.headers.get('x-robots-tag')||'')&&/noindex,nofollow/.test(served.toString());checks.csp=/frame-ancestors 'none'/.test(r.headers.get('content-security-policy')||'');}rows.push({path,status:r.status,checks,sha256:hash,expectedSha256:expectedHash,ok:Object.values(checks).every(Boolean)});}catch(e){rows.push({path,ok:false,error:String(e.message).slice(0,200)});}}}
await Promise.all(Array.from({length:8},worker));
const drift=[];for(const path of [...new Set(['/','/en/','/ar/','/solutions/jobly/','/solutions/naxa/','/solutions/loyable/','/media/interface-capture-manifest.json','/media/device-showcase-manifest.json',...Object.values(compositions).flatMap(views=>Object.values(views).map(a=>'/'+a.file))])]){try{const r=await fetch('https://naxa-portal.pages.dev'+path,{redirect:'follow',cache:'no-store',signal:AbortSignal.timeout(12000)});const hash=digest(Buffer.from(await r.arrayBuffer()));drift.push({path,status:r.status,productionSha256:hash,previewSha256:rows.find(x=>x.path===path)?.sha256,identical:r.ok&&hash===rows.find(x=>x.path===path)?.sha256});}catch(e){drift.push({path,identical:false,error:String(e.message).slice(0,200)});}}
const summary={revision:process.env.GITHUB_SHA,preview:origin,checks:rows.length,passed:rows.filter(x=>x.ok).length,failed:rows.filter(x=>!x.ok).length,verifiedCaptures:Object.keys(captures),verifiedDeviceAssets:Object.keys(devices),verifiedCompositions:Object.keys(compositions),verifiedCompositionViews:9,stableOriginMatches:drift.every(x=>x.identical),productionChangedByThisWorkflow:false};
await writeFile('final-proof/hosted-detail.json',JSON.stringify({summary,rows,compositions,productionComparison:drift},null,2));
await writeFile('final-proof/hosted-summary.json',JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary,null,2));
assert.equal(summary.failed,0,'Hosted file qualification failed');
