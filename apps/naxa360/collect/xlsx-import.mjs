// Bounded, local XLSX decoder for the existing strict XLSForm subset.
// No formula evaluation, network, macros, embedded objects, or arbitrary XML processing.
import {importXlsFormRows} from './form-schema.mjs';
const MAX=2*1024*1024,EXPANDED=8*1024*1024,PART=2*1024*1024;
const fail=()=>{throw Error('INVALID_XLSX')},need=x=>{if(!x)fail()};
const utf8=new TextDecoder('utf-8',{fatal:true});
const decode=b=>utf8.decode(b);
const crc32=b=>{let c=0xffffffff;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0};
const safePath=n=>/^[A-Za-z0-9_.\-/\[\]]{1,240}$/.test(n)&&!n.startsWith('/')&&n.split('/').every(x=>x&&x!=='.'&&x!=='..');
async function unzip(bytes){
 need(bytes instanceof Uint8Array&&bytes.length>=22&&bytes.length<=MAX);
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=o=>dv.getUint16(o,true),u32=o=>dv.getUint32(o,true);
 let e=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){e=i;break}}
 need(e>=0&&u16(e+4)===0&&u16(e+6)===0&&u16(e+8)===u16(e+10));
 const count=u16(e+10),length=u32(e+12),start=u32(e+16);need(count>0&&count<=128&&start+length===e);
 let offset=start,total=0;const entries=new Map(),ranges=[];
 for(let i=0;i<count;i++){
  need(offset+46<=e&&u32(offset)===0x02014b50);
  const flags=u16(offset+8),method=u16(offset+10),crc=u32(offset+16),size=u32(offset+20),out=u32(offset+24),nl=u16(offset+28),xl=u16(offset+30),cl=u16(offset+32),local=u32(offset+42);
  need((flags&~0x0806)===0&&[0,8].includes(method)&&u16(offset+34)===0&&size<=MAX&&out<=PART&&offset+46+nl+xl+cl<=e&&local+30<=start);
  const name=decode(bytes.subarray(offset+46,offset+46+nl));need(safePath(name)&&!entries.has(name)&&!/(?:vbaProject|externalLinks|embeddings|activeX|connections|customXml)/i.test(name));
  total+=out;need(total<=EXPANDED);
  need(u32(local)===0x04034b50&&u16(local+6)===flags&&u16(local+8)===method&&u32(local+14)===crc&&u32(local+18)===size&&u32(local+22)===out);
  const lnl=u16(local+26),lxl=u16(local+28),data=local+30+lnl+lxl;need(data+size<=start&&decode(bytes.subarray(local+30,local+30+lnl))===name);
  ranges.push([local,data+size]);entries.set(name,{data,size,out,method,crc});offset+=46+nl+xl+cl;
 }
 need(offset===e);ranges.sort((a,b)=>a[0]-b[0]);for(let i=1;i<ranges.length;i++)need(ranges[i-1][1]<=ranges[i][0]);
 const cache=new Map();
 async function read(name){
  if(cache.has(name))return cache.get(name);const p=entries.get(name);need(p);const src=bytes.subarray(p.data,p.data+p.size);let result;
  if(p.method===0){need(src.length===p.out);result=src}
  else{
   const reader=new Blob([src]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   const chunks=[];let n=0;try{while(true){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>p.out||n>PART){await reader.cancel();fail()}chunks.push(r.value)}}finally{reader.releaseLock()}
   need(n===p.out);result=new Uint8Array(n);let at=0;for(const part of chunks){result.set(part,at);at+=part.length}
  }
  need(crc32(result)===p.crc);const s=decode(result);cache.set(name,s);return s;
 }
 return {entries,read};
}
const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships',PKG='http://schemas.openxmlformats.org/package/2006/relationships';
function xml(s,ns,root){
 need(!/<!DOCTYPE|<!ENTITY/i.test(s));const d=new DOMParser().parseFromString(s,'application/xml');
 need(d.documentElement.localName===root&&d.documentElement.namespaceURI===ns&&!d.getElementsByTagName('parsererror').length&&!d.doctype);return d.documentElement;
}
const all=(n,ns,k)=>Array.from(n.getElementsByTagNameNS(ns,k));
const children=(n,ns,k)=>Array.from(n.children).filter(x=>x.namespaceURI===ns&&x.localName===k);
function relationshipMap(s){
 const x=xml(s,PKG,'Relationships'),m=new Map();
 for(const r of Array.from(x.children)){need(r.namespaceURI===PKG&&r.localName==='Relationship'&&!r.hasAttribute('TargetMode'));const id=r.getAttribute('Id'),target=r.getAttribute('Target'),type=r.getAttribute('Type');need(id&&target&&type&&!m.has(id)&&!target.includes(':')&&!target.includes('\\')&&!target.includes('%')&&!target.includes('?')&&!target.includes('#'));m.set(id,{target,type})}
 return m;
}
function sheetPath(target){const p=target.startsWith('/')?target.slice(1):'xl/'+target;need(safePath(p)&&/^xl\/worksheets\/[A-Za-z0-9_.-]+\.xml$/.test(p));return p}
const textValue=n=>all(n,NS,'t').map(t=>t.textContent).join('');
function sheetRows(s,strings,kind){
 const x=xml(s,NS,'worksheet');need(!['f','mergeCell','hyperlink','drawing','oleObject','conditionalFormatting','dataValidation','extLst'].some(k=>all(x,NS,k).length));
 const data=children(x,NS,'sheetData');need(data.length===1);
 const rows=children(data[0],NS,'row');need(rows.length<=(kind==='survey'?201:1001));
 const table=[];let previous=0;
 for(const row of rows){
  const rn=Number(row.getAttribute('r'));need(Number.isSafeInteger(rn)&&rn>previous&&rn<=1001);previous=rn;
  const cells=new Map();
  for(const cell of children(row,NS,'c')){
   const match=/^([A-Z]{1,2})([1-9][0-9]*)$/.exec(cell.getAttribute('r')??'');need(match&&Number(match[2])===rn);
   const idx=[...match[1]].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;need(idx<32&&!cells.has(idx));
   const typ=cell.getAttribute('t')??'n',v=children(cell,NS,'v'),inline=children(cell,NS,'is');let value;
   need(v.length<=1&&inline.length<=1);
   if(typ==='inlineStr'){need(inline.length===1&&!v.length);value=textValue(inline[0])}
   else if(typ==='s'){need(v.length===1&&!inline.length&&/^(0|[1-9]\d*)$/.test(v[0].textContent));const n=Number(v[0].textContent);need(Number.isSafeInteger(n)&&n<strings.length);value=strings[n]}
   else if(typ==='n'){need(!inline.length);if(v.length&&v[0].textContent!==''){need(/^-?\d+(?:\.\d+)?$/.test(v[0].textContent));value=Number(v[0].textContent);need(Number.isFinite(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER)}}
   else fail();
   if(typeof value==='string')need(value.length<=16000);
   cells.set(idx,value);
  }
  if([...cells.values()].some(v=>v!==undefined&&v!==''))table.push({rn,cells});
 }
 if(kind==='choices'&&!table.length)return [];
 need(table.length&&table[0].rn===1);
 const allowed=kind==='survey'?['type','name','label','required','relevant','min','max','max_length','max_accuracy_meters']:['list_name','name','label'];
 const headers=new Map();for(const [i,v] of table[0].cells){if(v===undefined||v==='')continue;need(typeof v==='string'&&allowed.includes(v)&&![...headers.values()].includes(v));headers.set(i,v)}
 need((kind==='survey'?['type','name','label']:allowed).every(k=>[...headers.values()].includes(k)));
 return table.slice(1).map(({cells})=>{const result={};for(const [i,v] of cells){if(v===undefined||v==='')continue;const k=headers.get(i);need(k);result[k]=v}return result});
}
export async function importXlsx(bytes){
 try{
  const z=await unzip(bytes);
  const content=await z.read('[Content_Types].xml');need(content.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml')&&!/macroEnabled|vbaProject|externalLink/i.test(content));
  // Every relationship file is checked, even if not needed for decoding.
  for(const n of z.entries.keys())if(n.endsWith('.rels'))relationshipMap(await z.read(n));
  const workbook=xml(await z.read('xl/workbook.xml'),NS,'workbook'),rel=relationshipMap(await z.read('xl/_rels/workbook.xml.rels'));
  need(!all(workbook,NS,'definedName').length&&!all(workbook,NS,'externalReference').length);
  const sheets=all(workbook,NS,'sheet'),byName=new Map(),seen=new Set();need(sheets.length>=1&&sheets.length<=2);
  for(const s of sheets){const name=s.getAttribute('name'),r=rel.get(s.getAttributeNS(REL,'id'));need(['survey','choices'].includes(name)&&!byName.has(name)&&r?.type===REL+'/worksheet'&&(!s.hasAttribute('state')||s.getAttribute('state')==='visible'));const path=sheetPath(r.target);need(!seen.has(path));seen.add(path);byName.set(name,path)}
  need(byName.has('survey'));
  let strings=[];const ss=[...rel.values()].filter(r=>r.type===REL+'/sharedStrings');need(ss.length<=1);
  if(ss.length){need(['sharedStrings.xml','/xl/sharedStrings.xml'].includes(ss[0].target));strings=children(xml(await z.read('xl/sharedStrings.xml'),NS,'sst'),NS,'si').map(textValue);need(strings.length<=32000&&strings.every(s=>s.length<=16000))}
  const survey=sheetRows(await z.read(byName.get('survey')),strings,'survey'),choices=byName.has('choices')?sheetRows(await z.read(byName.get('choices')),strings,'choices'):[];
  return importXlsFormRows({survey,choices});
 }catch{throw Error('INVALID_XLSX')}
}
