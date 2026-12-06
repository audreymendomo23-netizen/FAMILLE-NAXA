// Import exclusively the individually reviewed, exact immutable artifact bytes.
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
const root=dirname(fileURLToPath(import.meta.url)),input=process.argv[2];
if(!input)throw Error('Artifact extraction directory required');
const policy=JSON.parse(await readFile(join(root,'capture-approval.json'),'utf8'));
const manifest=JSON.parse(await readFile(join(input,'interface-captures','manifest.json'),'utf8'));
const target=join(root,'media','interface-captures');
await mkdir(target,{recursive:true});
const current=JSON.parse(await readFile(join(target,'manifest.json'),'utf8'));
for(const [slug,sha] of Object.entries(policy.approved)){
 if(!/^[a-z0-9-]+$/.test(slug))throw Error('Invalid slug');
 const a=manifest.images[slug],src=join(input,'interface-captures',slug+'.webp'),bytes=await readFile(src);
 const meta=await sharp(bytes).metadata();
 if(!a||a.file!=='media/interface-captures/'+slug+'.webp'||a.sha256!==sha||createHash('sha256').update(bytes).digest('hex')!==sha||bytes.length!==a.bytes||bytes.length>240000||meta.format!=='webp'||meta.width!==1280||meta.height!==800||a.width!==1280||a.height!==800)throw Error('Artifact integrity mismatch '+slug);
 await copyFile(src,join(target,slug+'.webp'));
 current.images[slug]={...a,approved:true,reviewArtifact:policy.artifactId};
}
await writeFile(join(target,'manifest.json'),JSON.stringify(current,null,2)+'\n');
console.log('Approved interface screenshots imported:',Object.keys(current.images).length);
