// Reprise du moteur generique KIOSKO/BOOTIK/GRILLAD, blob lu sur fba1e0e3. Aucun domaine KIOSKO importe.
// Provenance: apps/web/bootik/src/xlsx-export.mjs @ aee4a8df9b6a788bb933186fd2dfe2844bb32084
// Generic OOXML engine reused from GRILLAD d4a0ecdf2f01a3a14a4aa476229837c9966ac101; no GRILLAD business mapping.
// Minimal OOXML workbook, no external library or formulas.
const te=new TextEncoder(),enc=s=>te.encode(s);
const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/package/2006/relationships',off='http://schemas.openxmlformats.org/officeDocument/2006/relationships',p='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
function files(rows){if(rows.length>10000||rows.some(r=>r.length>26))throw Error('Rapport trop volumineux');const sheet=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{const ref=String.fromCharCode(65+j)+(i+1);return typeof v==='number'&&Number.isSafeInteger(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>'}).join('')+'</row>').join('');return [
 ['[Content_Types].xml',p+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'],
 ['_rels/.rels',p+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+off+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
 ['xl/workbook.xml',p+'<workbook xmlns="'+ns+'" xmlns:r="'+off+'"><sheets><sheet name="Rapport" sheetId="1" r:id="rId1"/></sheets></workbook>'],
 ['xl/_rels/workbook.xml.rels',p+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+off+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
 ['xl/worksheets/sheet1.xml',p+'<worksheet xmlns="'+ns+'"><sheetData>'+sheet+'</sheetData></worksheet>']
 ]}
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?(0xedb88320^(n>>>1)):(n>>>1);return n>>>0});
function crc(b){let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function head(n,fill){const a=new Uint8Array(n),d=new DataView(a.buffer);fill((p,v)=>d.setUint16(p,v,true),(p,v)=>d.setUint32(p,v,true));return a}
function concat(parts){const a=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){a.set(p,i);i+=p.length}return a}
export function xlsxBytes(rows){const chunks=[],central=[];let offset=0;for(const [name,text]of files(rows)){const n=enc(name),data=enc(text),c=crc(data),local=head(30,(u16,u32)=>{u32(0,0x04034b50);u16(4,20);u16(12,0x21);u32(14,c);u32(18,data.length);u32(22,data.length);u16(26,n.length)});chunks.push(local,n,data);central.push(head(46,(u16,u32)=>{u32(0,0x02014b50);u16(4,20);u16(6,20);u16(14,0x21);u32(16,c);u32(20,data.length);u32(24,data.length);u16(28,n.length);u32(42,offset)}),n);offset+=local.length+n.length+data.length}const dir=concat(central);const end=head(22,(u16,u32)=>{u32(0,0x06054b50);u16(8,central.length/2);u16(10,central.length/2);u32(12,dir.length);u32(16,offset)});return concat([...chunks,dir,end])}
