import sharp from 'sharp';
import {readdir,readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=path.resolve('../../..'),base='7 famille naxa/Les logos/Les logos',out=path.resolve('existing-visual-proof');
await mkdir(out,{recursive:true});const records=[];
for(const [slug,folder] of [['kiosko','Kiosko (Call-box)'],['campus237','Campus237'],['naxa-hotel','NAXA Hotel']]){
 const files=(await readdir(path.join(root,base,folder))).filter(f=>/\.(jfif|jpeg|jpg|png|webp)$/i.test(f)).sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));
 const columns=4,w=300,h=220,rows=Math.ceil(files.length/columns),tiles=[];
 for(const [i,file] of files.entries()){
  const source=path.join(base,folder,file),bytes=await readFile(path.join(root,source)),meta=await sharp(bytes).metadata();
  const id=slug+'-'+String(i+1).padStart(2,'0'),sha=createHash('sha256').update(bytes).digest('hex');
  const thumb=await sharp(bytes).resize(w-12,h-44,{fit:'contain',background:'#f1f1f1',withoutEnlargement:true}).jpeg({quality:85}).toBuffer();
  const dim=await sharp(thumb).metadata(),left=(i%columns)*w,top=Math.floor(i/columns)*h;
  tiles.push({input:thumb,left:left+Math.floor((w-dim.width)/2),top:top+4});
  tiles.push({input:Buffer.from('<svg width="'+w+'" height="36"><rect width="100%" height="100%" fill="#fff"/><text x="6" y="14" font-family="sans-serif" font-size="12">'+id+'</text><text x="6" y="29" font-family="sans-serif" font-size="12">'+meta.width+' x '+meta.height+' | '+bytes.length+' B</text></svg>'),left,top:top+h-36});
  records.push({id,slug,source,sha256:sha,width:meta.width,height:meta.height,bytes:bytes.length,format:meta.format});await writeFile(path.join(out,id+'.jpg'),bytes);
 }
 await sharp({create:{width:columns*w,height:rows*h,channels:3,background:'#ffffff'}}).composite(tiles).jpeg({quality:90}).toFile(path.join(out,slug+'-contact.jpg'));
}
await writeFile(path.join(out,'inventory.json'),JSON.stringify(records,null,2)+'\n');console.log(JSON.stringify(records));