// COTIZ documentary statement preview. No mutation or payment confirmation.
const statementColumns=['id','reference','observed_xaf','statement_date','proof_note'] as const;
function statementFail():never{throw Error('invalid_statement')}
function statementCsv(text:string):string[][]{
 text=text.replace(/^\uFEFF/,''); const first=text.split(/\r?\n/,1)[0];const delimiters=[',',';','\t'].filter(d=>first.includes(d));if(delimiters.length!==1)statementFail();
 const sep=delimiters[0],rows:string[][]=[];let row:string[]=[],field='',quoted=false,ended=false;
 function cell(){row.push(field);field='';ended=false}
 function line(){cell();if(row.some(v=>v.trim()))rows.push(row);row=[];if(rows.length>101)statementFail()}
 for(let i=0;i<text.length;i++){const ch=text[i];if(quoted){if(ch==='"'&&text[i+1]==='"'){field+='"';i++}else if(ch==='"'){quoted=false;ended=true}else field+=ch;continue}if(ch===sep){cell();continue}if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;line();continue}if(ended)statementFail();if(ch==='"'){if(field)statementFail();quoted=true}else field+=ch;if(field.length>4096)statementFail()}
 if(quoted)statementFail();if(field||row.length||ended)line();return rows;
}
function statementXmlText(s:string):string{
 return s.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g,m=>{
 const n=m.slice(1,-1);if(n[0]==='#'){const v=n[1]==='x'?parseInt(n.slice(2),16):Number(n.slice(1));if(!Number.isInteger(v)||v<32||v>0x10ffff||v>=0xd800&&v<=0xdfff)statementFail();return String.fromCodePoint(v)}
 return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"} as Record<string,string>)[n]});
}
const statementAttr=(s:string,k:string)=>{const m=s.match(new RegExp('(?:^|\\s)'+k+'="([^"]*)"'));return m?statementXmlText(m[1]):''};
const statementText=(s:string)=>Array.from(s.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g),m=>statementXmlText(m[1])).join('');
async function statementZip(bytes:Uint8Array):Promise<Map<string,string>>{
 if(bytes.length<22||bytes.length>262144)statementFail();const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let end=-1;for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){if(v.getUint32(p,true)===0x06054b50&&p+22+v.getUint16(p+20,true)===bytes.length){end=p;break}}
 if(end<0||v.getUint16(end+4,true)!==0||v.getUint16(end+6,true)!==0)statementFail();
 const count=v.getUint16(end+10,true),centralSize=v.getUint32(end+12,true),central=v.getUint32(end+16,true);if(count<1||count>128||count!==v.getUint16(end+8,true)||central+centralSize!==end)statementFail();
 const files=new Map<string,string>();const names=new Set<string>();let p=central,total=0;const decode=new TextDecoder('utf-8',{fatal:true});
 for(let i=0;i<count;i++){
  if(p+46>end||v.getUint32(p,true)!==0x02014b50)statementFail();
  const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),packed=v.getUint32(p+20,true),size=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),off=v.getUint32(p+42,true);
  if(flags&1||![0,8].includes(method)||size>1048576||packed>262144||(total+=size)>2097152||p+46+nl+extra+comment>end)statementFail();
  const name=decode.decode(bytes.subarray(p+46,p+46+nl));if(names.has(name)||name.includes('..')||name.includes('\\')||name.startsWith('/')||/vbaProject|externalLink|embeddings|oleObject/i.test(name))statementFail();names.add(name);p+=46+nl+extra+comment;
  if(off+30>central||v.getUint32(off,true)!==0x04034b50||v.getUint16(off+8,true)!==method)statementFail();
  const ln=v.getUint16(off+26,true),le=v.getUint16(off+28,true),start=off+30+ln+le;if(start+packed>central||decode.decode(bytes.subarray(off+30,off+30+ln))!==name)statementFail();
  if(!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name))continue;
  const data=bytes.slice(start,start+packed);let plain:Uint8Array;
  if(method===0){plain=data}else{
   const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const chunks:Uint8Array[]=[];let length=0;
   try{while(true){const next=await reader.read();if(next.done)break;length+=next.value.byteLength;if(length>size||length>1048576){await reader.cancel();statementFail()}chunks.push(next.value)}}finally{reader.releaseLock()}
   plain=new Uint8Array(length);let at=0;for(const chunk of chunks){plain.set(chunk,at);at+=chunk.length}
  }
  if(plain.byteLength!==size)statementFail();const xml=decode.decode(plain);if(/<!DOCTYPE|<!ENTITY/i.test(xml))statementFail();files.set(name,xml)
 }
 if(p!==end)statementFail();return files
}
async function statementXlsx(bytes:Uint8Array):Promise<string[][]>{
 const files=await statementZip(bytes),book=files.get('xl/workbook.xml')||'',rels=files.get('xl/_rels/workbook.xml.rels')||'';
 const sheets=Array.from(book.matchAll(/<sheet\s([^>]+)\/?>/g));if(sheets.length!==1||statementAttr(sheets[0][1],'state')==='hidden'||statementAttr(sheets[0][1],'state')==='veryHidden')statementFail();
 const id=statementAttr(sheets[0][1],'r:id');const matching=Array.from(rels.matchAll(/<Relationship\s([^>]+)\/?>/g)).filter(m=>statementAttr(m[1],'Id')===id);if(matching.length!==1||statementAttr(matching[0][1],'TargetMode')==='External')statementFail();
 const target=statementAttr(matching[0][1],'Target');const path=target.startsWith('/')?target.slice(1):'xl/'+target;if(!/^xl\/worksheets\/[^/]+\.xml$/.test(path))statementFail();
 const xml=files.get(path);if(!xml||/<f(?:\s|>|\/)|<mergeCell(?:\s|>|\/)/.test(xml))statementFail();
 const shared=Array.from((files.get('xl/sharedStrings.xml')||'').matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g),m=>statementText(m[1]));
 const rows:string[][]=[];const is1904=/<workbookPr\b[^>]*date1904="(?:1|true)"/.test(book);
 for(const match of xml.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)){
  const row=Array<string>(5).fill('');const seen=new Set<number>();
  for(const cell of match[1].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
   const address=statementAttr(cell[1],'r'),type=statementAttr(cell[1],'t'),inner=cell[2]||'',m=address.match(/^([A-Z]+)\d+$/);if(!m)statementFail();let col=0;for(const ch of m[1])col=col*26+ch.charCodeAt(0)-64;col--;const val=inner.match(/<v>([\s\S]*?)<\/v>/)?.[1]||'';let value='';
   if(type==='s'){if(!/^\d+$/.test(val)||Number(val)>=shared.length)statementFail();value=shared[Number(val)]}else if(type==='inlineStr'){value=statementText(inner)}else if(type===''||type==='n'||type==='str'||type==='d'){value=statementXmlText(val)}else if(val)statementFail();
   if(col>=5){if(value.trim())statementFail();continue}if(seen.has(col))statementFail();seen.add(col);row[col]=value;
  }
  if(row.some(x=>x.trim())){if(rows.length&&/^\d{1,6}$/.test(row[3])){const n=Number(row[3]);if(!is1904&&n===60)statementFail();row[3]=new Date(Date.UTC(is1904?1904:1899,is1904?0:11,is1904?1:n<60?31:30)+n*86400000).toISOString().slice(0,10)}else if(rows.length&&/^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?Z?$/.test(row[3]))row[3]=row[3].slice(0,10);rows.push(row);if(rows.length>101)statementFail()}
 }return rows
}
type CotizStatementRow={id:string;reference:string;observed_xaf:number;statement_date:string;proof_note:string};
async function cotizStatementPreview(name:string,encoded:string):Promise<CotizStatementRow[]>{
 if(encoded.length>350000||!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))statementFail();const bytes=Uint8Array.from(atob(encoded),x=>x.charCodeAt(0));if(bytes.length>262144)statementFail();
 let raw:unknown;
 if(/\.xlsx$/i.test(name))raw=await statementXlsx(bytes);else if(/\.csv$/i.test(name))raw=statementCsv(new TextDecoder('utf-8',{fatal:true}).decode(bytes));else if(/\.json$/i.test(name))raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));else statementFail();
 if(!Array.isArray(raw)||!raw.length)statementFail();
 if(Array.isArray(raw[0])){const [head,...rows]=raw;if(head.length!==5||statementColumns.some((k,i)=>String(head[i]).trim()!==k)||rows.some(r=>!Array.isArray(r)||r.length!==5))statementFail();raw=rows.map(r=>Object.fromEntries(statementColumns.map((k,i)=>[k,r[i]])))}
 if(!Array.isArray(raw)||raw.length<1||raw.length>100)statementFail();
 const ids=new Set<string>();return raw.map((value:unknown)=>{
 if(!value||typeof value!=='object'||Array.isArray(value))statementFail();const x=value as Record<string,unknown>;const id=String(x.id||'').trim().toLowerCase(),reference=String(x.reference||'').trim().toUpperCase(),n=String(x.observed_xaf??'').trim(),statement_date=String(x.statement_date||'').trim(),proof_note=String(x.proof_note||'').trim();
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)||ids.has(id)||!/^[A-Z0-9 .-]{4,80}$/.test(reference)||!/^\d{1,10}$/.test(n)||Number(n)>1000000000||!/^\d{4}-\d{2}-\d{2}$/.test(statement_date)||!Number.isFinite(Date.parse(statement_date))||new Date(statement_date).toISOString().slice(0,10)!==statement_date||proof_note.length<3||proof_note.length>250)statementFail();ids.add(id);return {id,reference,observed_xaf:Number(n),statement_date,proof_note}
 })
}
