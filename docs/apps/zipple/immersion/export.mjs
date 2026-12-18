// Node 24, from repository root. Export only unbranded procedural food geometry.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {stripTypeScriptTypes} from 'node:module'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const src=readFileSync('apps/web/zipple/src/business/DiningModels.ts','utf8')
const lib=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(src+'\nexport {aliases}')).toString('base64'))
const dir='apps/android/zipple/src/main/assets/dining'
mkdirSync(dir,{recursive:true})
const catalog={},assets=[]
for(const [key,labels] of Object.entries(lib.aliases)){
 if(!lib.modelIsFood(key))continue
 const points=[],indices=[],map=new Map()
 for(const {v,color} of lib.makeModel(key)){
  assert.equal(v.length%15,0)
  for(let i=0;i<v.length;i+=5){
   const point=[...v.slice(i,i+3).map(x=>Math.round(x*16000)),...color.map(x=>Math.round(x*255))]
   assert(point.slice(0,3).every(x=>Math.abs(x)<32767))
   assert(point.slice(3).every(x=>x>=0&&x<=255))
   const id=point.join(':')
   if(!map.has(id)){map.set(id,points.length);points.push(point)}
   indices.push(map.get(id))
  }
 }
 assert(points.length>3&&points.length<65536&&indices.length<=60000)
 const bytes=Buffer.alloc(4+points.length*9+indices.length*2)
 bytes.writeUInt16BE(points.length);bytes.writeUInt16BE(indices.length,2)
 let offset=4
 for(const p of points){
  for(let n=0;n<3;n++){bytes.writeInt16BE(p[n],offset);offset+=2}
  for(const c of p.slice(3))bytes[offset++]=c
 }
 for(const i of indices){bytes.writeUInt16BE(i,offset);offset+=2}
 const blob=gzipSync(bytes,{level:9})
 writeFileSync(dir+'/'+key+'.zmesh',blob)
 assets.push({key,triangles:indices.length/3,sha256:createHash('sha256').update(blob).digest('hex')})
 for(const label of labels)if(lib.illustrativeModel(label)===key)catalog[label]=key
}
writeFileSync(dir+'/models.json',JSON.stringify({source:'DiningModels.ts',type:'procedural illustration',catalog,assets},null,2)+'\n')
console.log(assets.length,'models',assets.reduce((s,a)=>s+a.triangles,0),'triangles')
