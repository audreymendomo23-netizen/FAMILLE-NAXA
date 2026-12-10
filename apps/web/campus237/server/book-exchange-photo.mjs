import {inflateSync,deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const sig=Buffer.from([137,80,78,71,13,10,26,10]);
function crc(b){let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function chunk(type,data){const tag=Buffer.from(type),head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(data.length);tail.writeUInt32BE(crc(Buffer.concat([tag,data])));return Buffer.concat([head,tag,data,tail])}
// Strict, bounded PNG thumbnails only. Decode/recompress pixels, discard all ancillary metadata.
// Privacy and content review are still required before publication.
export function normalizeBookPhoto(base64,{hd=false}={}){
 const maxSide=hd?1280:120,maxBytes=hd?2097152:45000,maxEncoded=hd?2800000:80000,maxChunk=hd?2097152:60000;
 if(typeof base64!=='string'||base64.length>maxEncoded||!(/^[A-Za-z0-9+/]+={0,2}$/).test(base64))return null;
 try{
  const src=Buffer.from(base64,'base64');if(src.toString('base64')!==base64||src.length<45||!src.subarray(0,8).equals(sig))return null;
  let pos=8,header=null,parts=[],ended=false,closedData=false;
  while(pos<src.length){if(pos+12>src.length)return null;const n=src.readUInt32BE(pos);if(n>maxChunk||pos+n+12>src.length)return null;const tag=src.toString('ascii',pos+4,pos+8),data=src.subarray(pos+8,pos+8+n);if(crc(src.subarray(pos+4,pos+8+n))!==src.readUInt32BE(pos+8+n))return null;pos+=n+12;
   if(!header&&tag!=='IHDR')return null;
   if(tag==='IHDR'){if(header||n!==13)return null;header=Buffer.from(data);const w=header.readUInt32BE(0),h=header.readUInt32BE(4);if(w<1||h<1||w>maxSide||h>maxSide||header[8]!==8||![2,6].includes(header[9])||header[10]||header[11]||header[12])return null}
   else if(tag==='IDAT'){if(closedData)return null;parts.push(data)}
   else if(tag==='IEND'){if(n||pos!==src.length||!parts.length)return null;ended=true;break}
   else {if(parts.length)closedData=true;if(!/^[a-z][A-Za-z]{3}$/.test(tag)||['acTL','fcTL','fdAT','tRNS'].includes(tag))return null}
  }
  if(!ended)return null;const width=header.readUInt32BE(0),height=header.readUInt32BE(4),stride=width*(header[9]===6?4:3)+1,raw=inflateSync(Buffer.concat(parts),{maxOutputLength:stride*height});if(raw.length!==stride*height)return null;
  for(let i=0;i<raw.length;i+=stride)if(raw[i]>4)return null;
  const clean=Buffer.concat([sig,chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);if(clean.length>maxBytes)return null;
  return {mime:'image/png',base64:clean.toString('base64'),sha256:createHash('sha256').update(clean).digest('hex'),width,height};
 }catch{return null}
}
