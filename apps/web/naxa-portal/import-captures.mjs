// Import only manually reviewed native Full HD captures from an exact immutable artifact.
import {readFile,writeFile,mkdir,copyFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
const root=dirname(fileURLToPath(import.meta.url)),input=process.argv[2];
if(!input)throw Error('Artifact extraction directory required');
const policy=JSON.parse(await readFile(join(root,'capture-approval.json'),'utf8'));
if(policy.schema!==2||!Number.isSafeInteger(policy.artifactId)||policy.artifactId<=0||!Number.isSafeInteger(policy.runId)||policy.runId<=0||!Object.keys(policy.approved||{}).length)throw Error('Missing reviewed Full HD approval');
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
async function findManifests(dir,depth=0){if(depth>6)throw Error('Unexpected artifact nesting');const found=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory()){if(e.name==='interface-captures'){const files=await readdir(p);if(files.includes('manifest.json'))found.push(join(p,'manifest.json'));}else found.push(...await findManifests(p,depth+1));}}return found;}
const found=await findManifests(resolve(input));if(found.length!==1)throw Error('Expected exactly one capture manifest; found '+found.length);
const manifestDir=dirname(found[0]),originalDir=join(dirname(manifestDir),'native-originals');
const manifest=JSON.parse(await readFile(found[0],'utf8'));
if(manifest.schema!==1)throw Error('Invalid artifact manifest');
const target=join(root,'media','interface-captures');await mkdir(target,{recursive:true});
const current=JSON.parse(await readFile(join(target,'manifest.json'),'utf8'));
const checked=[];
for(const [slug,sha] of Object.entries(policy.approved)){
 if(!/^[a-z0-9-]+$/.test(slug)||!(/^[a-f0-9]{64}$/).test(sha))throw Error('Invalid approval');
 const a=manifest.images[slug],src=join(manifestDir,slug+'.webp'),bytes=await readFile(src),png=await readFile(join(originalDir,slug+'.png'));
 const meta=await sharp(bytes).metadata(),native=await sharp(png).metadata();
 if(!a||a.file!=='media/interface-captures/'+slug+'.webp'||a.sha256!==sha||sha256(bytes)!==sha||bytes.length!==a.bytes||bytes.length>240000||meta.format!=='webp'||meta.width!==1920||meta.height!==1080||a.width!==1920||a.height!==1080||a.captureResolution!=='native'||native.format!=='png'||native.width!==1920||native.height!==1080||sha256(png)!==a.originalSha256||png.length!==a.originalBytes||!Number.isInteger(a.quality)||a.quality<66||a.quality>90)throw Error('Artifact integrity / native Full HD mismatch '+slug);
 if(['jobly','loyable'].includes(slug)&&(a.kind!=='local-preview'||a.fixture!==true||a.view!==(slug==='jobly'?'offers':'owner-dashboard')))throw Error('Wrong requested interface view '+slug);
 checked.push({slug,src,a});
}
for(const {slug,src,a} of checked){await copyFile(src,join(target,slug+'.webp'));current.images[slug]={...a,approved:true,reviewArtifact:policy.artifactId,reviewRun:policy.runId};}
await writeFile(join(target,'manifest.json'),JSON.stringify(current,null,2)+'\n');
console.log('Approved native Full HD interface screenshots imported:',Object.keys(current.images).length);
