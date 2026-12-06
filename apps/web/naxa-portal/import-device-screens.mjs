import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import sharp from 'sharp';
const dir=process.argv[2],policy=JSON.parse(await readFile(process.argv[3]||'device-approval.json','utf8')),reg=JSON.parse(await readFile('device-showcases.json','utf8'));
if(policy.schema!==1||!Number.isSafeInteger(policy.artifactId)||!Number.isSafeInteger(policy.runId)||!Object.keys(policy.approved||{}).length)throw Error('Missing reviewed approval');
const report=JSON.parse(await readFile(join(dir,'report.json'),'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
await mkdir('media/device-screens',{recursive:true});
for(const [id,review] of Object.entries(policy.approved)){
 if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid screen id');
 const a=report.find(x=>x.id===id&&x.status==='candidate'),png=await readFile(join(dir,id+'.png')),webp=await readFile(join(dir,id+'.webp')),m=await sharp(png).metadata(),w=await sharp(webp).metadata();
 if(!a||!a.fixture||a.sha256!==review.sha256||sha(webp)!==a.sha256||sha(png)!==a.originalSha256||a.originalBytes!==png.length||a.bytes!==webp.length||m.format!=='png'||w.format!=='webp'||m.width!==w.width||m.height!==w.height||w.width!==a.width||w.height!==a.height||webp.length>240000)throw Error('Native review mismatch '+id);
 const slug=a.slug||review.slug,device=a.device||review.device,sourceRepo=a.sourceRepo||review.sourceRepo;
 if(!slug||!device||!sourceRepo)throw Error('Missing reviewed metadata');
 for(const [key,old] of Object.entries(reg.images))if(old.slug===slug&&old.device===device)delete reg.images[key];
 const file='media/device-screens/'+id+'.webp';await copyFile(join(dir,id+'.webp'),file);
 reg.images[id]={...a,slug,device,sourceRepo,file,approved:true,reviewArtifact:policy.artifactId,reviewRun:policy.runId};
}
await writeFile('device-showcases.json',JSON.stringify(reg,null,2)+'\n');
