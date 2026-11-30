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

// Candidate Edge gateway. Do not publish before legal, auth, session and storage gates.
const base=Deno.env.get('SUPABASE_URL')||'';
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
const origins=(Deno.env.get('COTIZ_ALLOWED_ORIGINS')||'').split(',').map(x=>x.trim()).filter(Boolean);
const consent=Deno.env.get('COTIZ_TERMS_VERSION')||'';
const request=async(path:string,method:string,body:unknown,key:string,token=key)=>{
 const r=await fetch(base+path,{method,headers:{apikey:key,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const text=await r.text(); if(!r.ok){let failure:any;try{failure=JSON.parse(text)}catch{};const allowed=['conflict','capacity exceeded','invalid capacity'];if((path.startsWith('/rest/v1/rpc/cz_b1_')||path.startsWith('/rest/v1/rpc/cz_b2_'))&&failure?.code==='P0001'&&allowed.includes(failure.message))throw new Error(failure.message);throw Object.assign(Error('upstream'),{upstreamStatus:r.status});}return text?JSON.parse(text):null;
};
// Expected GoTrue credential refusals are not application failures; no upstream details exposed.
const authToken=async(grant:'password'|'refresh_token',body:unknown)=>{
 try{return await request('/auth/v1/token?grant_type='+grant,'POST',body,anon)}
 catch(e){const status=(e as {upstreamStatus?:number})?.upstreamStatus;if(status===400||status===401||status===403)return null;throw e}
};
const admin=(path:string,method:string,body?:unknown)=>request(path,method,body,secret);
const rpc=(name:string,body:unknown)=>admin('/rest/v1/rpc/'+name,'POST',body);
const claimsOf=(token:string)=>{const part=token.split('.')[1];return JSON.parse(atob(part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length/4)*4,'=')))};
const hash=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const extended=new Set(['devices','device_revoke','shares','share_create','share_revoke','share_resolve','partners','partner_create','affiliate','organizer_queue','organizer_submit','organizer_review','join_list','join_apply','join_review','join_accept','join_withdraw','support_thread','support_inbox','support_claim','support_send','support_close','kyc_detail','kyc_edit','kyc_submit','kyc_review','kyc_appeal']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
Deno.serve(async req=>{
 const origin=req.headers.get('origin'); const headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
 if(origin&&origins.includes(origin)){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Headers']='authorization, content-type';headers['Access-Control-Allow-Methods']='POST, OPTIONS';}
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(origin&&!origins.includes(origin))return reply({error:'forbidden'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'method'},405);
 if(!base||!secret||!anon||!consent)return reply({error:'not_configured'},503);
 try{
 const raw=await req.text();if(raw.length>7500000)return reply({error:'too_large'},413);
 const {action,payload={},request_id}=JSON.parse(raw);if(typeof action!=='string'||!payload||typeof payload!=='object'||Array.isArray(payload)||!uuid.test(request_id||''))return reply({error:'invalid_request'},400);if(!['kyc_upload','b2_evidence_upload','b2_private_document_upload'].includes(action)&&raw.length>(action==='b2_statement_preview'?360000:action==='b2_statement_import'?100000:32768))return reply({error:'too_large'},413);
 if(action==='recover_request'){
 const phone=String(payload.phone||'').replace(/\s/g,''); if(!/^\+237[0-9]{9}$/.test(phone))return reply({state:'received'});
 if(await rpc('cz_b1_rate_limit',{p_bucket:'recover:'+await hash(phone)})){
 const rows=await admin('/rest/v1/cz_b1_profiles?select=id&phone=eq.'+encodeURIComponent(phone),'GET');
 if(rows?.[0]?.id)await admin('/rest/v1/cz_b1_recovery','POST',{member_id:rows[0].id});}
 return reply({state:'received'});
 }
 if(action==='refresh'){
 if(typeof payload.refresh_token!=='string'||!payload.refresh_token.trim()||payload.refresh_token.length>4096)return reply({error:'unauthorized'},401);
 const session=await authToken('refresh_token',{refresh_token:payload.refresh_token});if(!session)return reply({error:'unauthorized'},401);
 const c=claimsOf(session.access_token); if(session.user?.app_metadata?.application!=='cotiz'||!uuid.test(session.user?.id||'')||c.sub!==session.user.id||!uuid.test(c.session_id||'')||!await rpc('cz_b1_session_valid',{p_actor:session.user.id,p_session:c.session_id}))return reply({error:'unauthorized'},401);
 return reply({access_token:session.access_token,refresh_token:session.refresh_token,expires_in:session.expires_in});
 }
 if(action==='register'||action==='login'){
 const phone=String(payload.phone||'').replace(/\s/g,'');const password=String(payload.password||'');
 if(!/^\+237[0-9]{9}$/.test(phone)||password.length<12||password.length>72)return reply({error:'invalid_credentials'},400);
 if(!uuid.test(payload.device_id||''))return reply({error:'device_required'},400);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(phone)))).map(x=>x.toString(16).padStart(2,'0')).join('');
 if(!await rpc('cz_b1_rate_limit',{p_bucket:action+':'+digest}))return reply({error:'rate_limited'},429);
 const email=`${digest}@cotiz.invalid`;
 if(action==='register'){
 if(payload.accept_terms!==true||payload.terms_version!==consent||!String(payload.name||'').trim()||String(payload.name).length>150)return reply({error:'invalid_registration'},400);
 const user=await admin('/auth/v1/admin/users','POST',{email,password,email_confirm:true,app_metadata:{application:'cotiz'}});
 try{await admin('/rest/v1/cz_b1_profiles','POST',{id:user.id,phone,name:String(payload.name).trim(),consent_version:consent});}
 catch(e){await admin('/auth/v1/admin/users/'+user.id,'DELETE').catch(()=>{});throw e;}
 }
 const session=await authToken('password',{email,password});if(!session)return reply({error:'invalid_credentials'},401);
 if(session.user?.app_metadata?.application!=='cotiz')return reply({error:'invalid_credentials'},401);
 const claims=claimsOf(session.access_token);if(claims.sub!==session.user.id||!uuid.test(session.user.id||'')||!uuid.test(claims.session_id)||!uuid.test(payload.device_id||''))return reply({error:'device_required'},400);
 await admin('/rest/v1/cz_b1_devices','POST',{session_id:claims.session_id,member_id:session.user.id,device_id:payload.device_id,label:String(payload.device_label||'COTIZ').slice(0,100)});
 return reply({access_token:session.access_token,refresh_token:session.refresh_token,expires_in:session.expires_in});
 }
 const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];if(!token)return reply({error:'unauthorized'},401);
 const user=await request('/auth/v1/user','GET',undefined,anon,token);
 if(user.app_metadata?.application!=='cotiz' || !uuid.test(user.id))return reply({error:'forbidden'},403);
 const encoded=token.split('.')[1];const claims=JSON.parse(atob(encoded.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(encoded.length/4)*4,'=')));
 if(claims.sub!==user.id||!uuid.test(claims.session_id||''))return reply({error:'unauthorized'},401);
 if(!await rpc('cz_b1_session_valid',{p_actor:user.id,p_session:claims.session_id}))return reply({error:'unauthorized'},401);
 if(action==='logout'){await rpc('cz_b1_extended',{p_actor:user.id,p_aal:claims.aal||'aal1',p_session:claims.session_id,p_action:'device_revoke',p_payload:{id:claims.session_id},p_request:request_id});await request('/auth/v1/logout?scope=local','POST',{},anon,token);return reply({state:'signed_out'});}
 if(action.startsWith('kyc_')&&action!=='kyc_draft'&&Deno.env.get('COTIZ_KYC_APPROVED')!=='true')return reply({error:'kyc_not_enabled'},403);
 if(action==='kyc_document_read'){
 if(Deno.env.get('COTIZ_KYC_UPLOAD_APPROVED')!=='true')return reply({error:'upload_not_enabled'},403);
 const id=String(payload.id||''),reason=String(payload.reason||'');if(!uuid.test(id)||reason.length>250)return reply({error:'invalid_request'},400);
 const d=await rpc('cz_b1_document_read',{p_actor:user.id,p_session:claims.session_id,p_aal:claims.aal||'aal1',p_document:id,p_reason:reason,p_request:request_id});
 const r=await fetch(base+'/storage/v1/object/authenticated/cotiz-kyc-private/'+d.key,{headers:{apikey:secret,Authorization:'Bearer '+secret}});if(!r.ok)return reply({error:'document_unavailable'},404);
 const data=new Uint8Array(await r.arrayBuffer());const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(x=>x.toString(16).padStart(2,'0')).join('');
 if(data.length!==d.bytes||sha!==d.sha256)return reply({error:'integrity_failure'},409);
 let binary='';for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384));return reply({id,mime:d.mime,data:btoa(binary),bytes:d.bytes});
 }
 if(action==='kyc_upload'){
 const id=String(payload.id||''),kind=String(payload.kind||''),mime=String(payload.mime||''),replaces=payload.replaces_id==null?null:String(payload.replaces_id);if(replaces!==null&&!uuid.test(replaces))return reply({error:'invalid_document'},400);
 if(!uuid.test(id)||!['front','back','portrait','location_plan'].includes(kind)||!['image/jpeg','image/png','application/pdf'].includes(mime))return reply({error:'invalid_document'},400);
 const dossier=(await admin('/rest/v1/cz_b1_kyc?select=id,member_id,state&id=eq.'+id,'GET'))?.[0];
 if(!dossier||dossier.member_id!==user.id||!['draft','complement'].includes(dossier.state))return reply({error:'forbidden'},403);
 // External malware scanning must be approved and wired before this candidate is activated.
 if(Deno.env.get('COTIZ_KYC_UPLOAD_APPROVED')!=='true')return reply({error:'upload_not_enabled'},403);
 const data=Uint8Array.from(atob(String(payload.data||'')),c=>c.charCodeAt(0));
 const magic=mime==='image/jpeg'?data[0]===255&&data[1]===216&&data[2]===255:mime==='image/png'?data.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':new TextDecoder().decode(data.slice(0,5))==='%PDF-';
 if(!magic||data.length>5242880)return reply({error:'invalid_document'},400);
 // Fail closed unless a configured private scanner returns an explicit clean verdict.
 const scanUrl=Deno.env.get('COTIZ_PRIVATE_SCANNER_URL')||'',scanToken=Deno.env.get('COTIZ_PRIVATE_SCANNER_TOKEN')||'';
 if(!scanUrl.startsWith('https://')||!scanToken)return reply({error:'scanner_unavailable'},503);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(x=>x.toString(16).padStart(2,'0')).join('');
 let verdict:any;try{const scan=await fetch(scanUrl,{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+scanToken,'Content-Type':mime},body:data});if(!scan.ok)return reply({error:scan.status===422?'document_refused':'scanner_unavailable'},scan.status===422?400:503);verdict=await scan.json()}catch{return reply({error:'scanner_unavailable'},503)}
 if(verdict?.clean!==true||verdict?.engine!=='clamav'||verdict?.sha256!==digest||verdict?.bytes!==data.length)return reply({error:'document_refused'},400);
 const objectKey=`${user.id}/${id}/${crypto.randomUUID()}`;
 const uploaded=await fetch(base+'/storage/v1/object/cotiz-kyc-private/'+objectKey,{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':mime},body:data});if(!uploaded.ok)throw Error('storage');
 try{await rpc('cz_b1_document_attach',{p_actor:user.id,p_session:claims.session_id,p_dossier:id,p_kind:kind,p_key:objectKey,p_request:request_id,p_mime:mime,p_bytes:data.length,p_sha:digest,p_replaces:replaces});}catch(e){await fetch(base+'/storage/v1/object/cotiz-kyc-private',{method:'DELETE',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[objectKey]})}).catch(()=>{});throw e;}
 return reply({state:'acknowledged'});
 }
 if(['b2_evidence_upload','b2_evidence_download','b2_evidence_download_json','b2_private_document_upload','b2_private_document_download'].includes(action)){
 if(Deno.env.get('COTIZ_B2_PROOF_APPROVED')!=='true')return reply({error:'proof_not_enabled'},403);
 const gid=String(payload.group_id||''),id=String(payload.id||'');if(!uuid.test(gid)||!uuid.test(id))return reply({error:'invalid_request'},400);
 const privateDoc=action.startsWith('b2_private_document_');if(privateDoc&&!['case','turn'].includes(String(payload.kind)))return reply({error:'invalid_request'},400);const rpcName=privateDoc?'cz_b2_private_document_access':'cz_b2_evidence_access';const args={p_actor:user.id,p_session:claims.session_id,p_group:gid,p_id:id,p_request:request_id,...(privateDoc?{p_kind:String(payload.kind)}:{})};
 const digestBytes=async(d:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(d)))).map(x=>x.toString(16).padStart(2,'0')).join('');
 if(['b2_evidence_download','b2_evidence_download_json','b2_private_document_download'].includes(action)){
 const e=await rpc(rpcName,{...args,p_mode:'read'});
 const r=await fetch(base+'/storage/v1/object/authenticated/cotiz-b2-proof-private/'+e.key,{headers:{apikey:secret,Authorization:'Bearer '+secret}});
 if(!r.ok)return reply({error:'document_unavailable'},404);
 const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length!==e.bytes||await digestBytes(bytes)!==e.sha256)return reply({error:'integrity_failure'},409);
 if(action!=='b2_evidence_download'){let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));return reply({id,mime:e.mime,data:btoa(binary),bytes:e.bytes});}
 return new Response(bytes,{headers:{...headers,'Content-Type':e.mime,'Content-Disposition':'attachment','X-Content-Type-Options':'nosniff'}});
 }
 const mime=String(payload.mime||'');if(!['image/jpeg','image/png','application/pdf'].includes(mime))return reply({error:'invalid_document'},400);
 const bytes=Uint8Array.from(atob(String(payload.data||'')),c=>c.charCodeAt(0));
 const magic=mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:mime==='image/png'?bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':new TextDecoder().decode(bytes.slice(0,5))==='%PDF-';
 if(!magic||bytes.length>5242880)return reply({error:'invalid_document'},400);
 const meta={...args,p_mime:mime,p_bytes:bytes.length,p_sha:await digestBytes(bytes)};
 const allowed=await rpc(rpcName,{...meta,p_mode:'prepare'});
 if(allowed.state==='acknowledged')return reply({state:'acknowledged',id:allowed.id});
 const scanUrl=Deno.env.get('COTIZ_PRIVATE_SCANNER_URL')||'',scanToken=Deno.env.get('COTIZ_PRIVATE_SCANNER_TOKEN')||'';
 if(!scanUrl.startsWith('https://')||!scanToken)return reply({error:'scanner_unavailable'},503);
 let verdict:any;try{const scan=await fetch(scanUrl,{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+scanToken,'Content-Type':mime},body:bytes});if(!scan.ok)return reply({error:scan.status===422?'document_refused':'scanner_unavailable'},scan.status===422?400:503);verdict=await scan.json()}catch{return reply({error:'scanner_unavailable'},503)}
 if(verdict?.clean!==true||verdict?.engine!=='clamav'||verdict?.sha256!==meta.p_sha||verdict?.bytes!==bytes.length)return reply({error:'document_refused'},400);
 const key=gid+'/'+id+'/'+crypto.randomUUID();
 const up=await fetch(base+'/storage/v1/object/cotiz-b2-proof-private/'+key,{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':mime},body:bytes});if(!up.ok)throw Error('storage');
 // If SQL fails, remove only this newly written object; never delete a previous receipt.
 const cleanup=async()=>{await fetch(base+'/storage/v1/object/cotiz-b2-proof-private',{method:'DELETE',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[key]})}).catch(()=>{});};
 try{const result=await rpc(rpcName,{...meta,p_mode:'attach',p_key:key});if(result.key!==key)await cleanup();return reply({state:'acknowledged',id:result.id});}catch(e){await cleanup();throw e;}
 }
 if(action.startsWith('b3_')){
 // Disabled by default. This is a candidate route, not authorization to activate B3.
 if(Deno.env.get('COTIZ_B3_BUSINESS_APPROVED')!=='true')return reply({error:'b3_not_enabled'},403);
 const routes:Record<string,string>={"meeting":"cz_b3_action","notice":"cz_b3_action","attendance":"cz_b3_action","quorum":"cz_b3_action","election":"cz_b3_action","election_open":"cz_b3_action","election_close":"cz_b3_action","election_round2":"cz_b3_action","candidate_add":"cz_b3_action","candidate_qualify":"cz_b3_action","candidacy":"cz_b3_action","withdraw":"cz_b3_action","handover":"cz_b3_action","minutes":"cz_b3_action","rules":"cz_b3_action","discipline_case":"cz_b3_action","trust_correction":"cz_b3_action","trust_appeal":"cz_b3_action","share":"cz_b3_action","revoke":"cz_b3_action","case_report":"cz_b3_action","ballot":"cz_b3_action","mandate_propose":"cz_b3_mandate_change","mandate_acceptance":"cz_b3_mandate_change","mandate_approve":"cz_b3_mandate_change","mandate_apply":"cz_b3_mandate_change","result_observation":"cz_b3_complete","runoff_observation":"cz_b3_complete","election_appeal":"cz_b3_complete","case_read":"cz_b3_complete","case_assign":"cz_b3_complete","case_response":"cz_b3_complete","case_mediation":"cz_b3_complete","case_decision":"cz_b3_complete","case_appeal":"cz_b3_complete","case_appeal_decision":"cz_b3_complete","case_finalize":"cz_b3_complete","handover_propose":"cz_b3_complete","handover_consent":"cz_b3_complete","handover_approve":"cz_b3_complete","handover_apply":"cz_b3_complete","handover_minutes":"cz_b3_complete","minutes_publish":"cz_b3_complete","document_read":"cz_b3_complete","trust_read":"cz_b3_complete","trust_correct":"cz_b3_complete","trust_resolve":"cz_b3_complete","certificate":"cz_b3_complete","certificate_read":"cz_b3_complete","verification":"cz_b3_complete","attendance_facts":"cz_b3_verified_participation","commitment_facts":"cz_b3_verified_participation","evidence_withdraw":"cz_b3_evidence","page_read":"cz_b3_page_read"};
 const op=action.slice(3);if(!Object.hasOwn(routes,op)||!uuid.test(String(payload.group_id||'')))return reply({error:'invalid_request'},400);
 return reply(await rpc(routes[op],{p_actor:user.id,p_session:claims.session_id,p_action:op,p_payload:payload,p_request:request_id}));
 }
 if(action.startsWith('b2_')){
 if(action==='b2_statement_preview'){
  if(!uuid.test(String(payload.group_id||''))||!uuid.test(String(payload.cycle_id||'')))return reply({error:'invalid_request'},400);
  const snapshot=await rpc('cz_b2_action',{p_actor:user.id,p_session:claims.session_id,p_action:'b2_snapshot',p_payload:{group_id:payload.group_id},p_request:request_id});
  if(!snapshot.controller||!snapshot.cycles?.some((x:any)=>x.id===payload.cycle_id&&x.state==='open'))return reply({error:'forbidden'},403);
  try{const entries=await cotizStatementPreview(String(payload.file_name||''),String(payload.file_data||''));const obligations=new Set((snapshot.obligations||[]).filter((x:any)=>x.cycle_id===payload.cycle_id).map((x:any)=>x.id));const allowed=new Set((snapshot.declarations||[]).filter((x:any)=>obligations.has(x.obligation_id)&&x.state==='confirmed'&&x.actor!==user.id&&x.verifier!==user.id).map((x:any)=>x.id));if(entries.some(x=>!allowed.has(x.id)))return reply({error:'invalid_statement'},400);return reply({entries})}catch{return reply({error:'invalid_statement'},400)}
 }
 const fields:Record<string,string[]>={b2_draw_freeze:['reason'],b2_draw_cancel_request:['reason'],b2_draw_cancel_confirm:[],b2_draw_record:['draw_method','meeting_date','reason','adopted','draw_order'],b2_draw_rectify:['draw_method','meeting_date','reason','adopted','draw_order'],b2_draw_approve:[],b2_draw_contest:['reason'],b2_draw_resolve:['id','reason'],b2_goal_withdraw_request:['id','reason'],b2_goal_withdraw_review:['id','state','reason'],b2_goal_withdraw_cancel:['id','reason'],b2_decision_vote_individual:['votes'],b2_turn_incident_report:['id','incident_kind','reason'],b2_turn_incident_review:['id','state','reason'],b2_case_committee_appeal:['id','members'],b2_private_document_withdraw:['id','reason'],b2_case_committee_publish:['id','members'],b2_case_committee_vote:['id','state','amount_xaf'],b2_case_committee_finalize:['id'],b2_goal_add_participant:['id','member_id','partner_role'],b2_goal_participant_decide:['id','state'],b2_conditional_close_request:['reason'],b2_conditional_close_review:['id','state'],b2_cash_delegate_request:['cashbox_id','member_id','reason'],b2_cash_delegate_accept:['id','state'],b2_cash_delegate_review:['id','state'],b2_restitution_request:['id','amount_xaf','reason','effect'],b2_restitution_review:['id','state','reason'],b2_case_summary:['id'],b2_receipt_register:['from_date','through_date'],b2_calendar_holiday:[],b2_statement_import:['entries'],b2_sms_debit:['id','method','sms_text','consent','capture_source'],b2_sms_credit:['id','method','sms_text','consent','capture_source'],b2_sms_reconcile:['id','reason'],b2_receiver_notice_read:['id','revision'],b2_reminder_read:['id','stage'],b2_extra_obligation:["member_id","obligation_kind","label","amount_xaf","due"],b2_expiry_policy:["expiry_days"],b2_expire:["id","reason"],b2_reminder_policy:["reminder_days"],b2_cash_create:["label","cash_kind","member_id"],b2_cash_propose:["cashbox_id","movement_kind","direction","amount_xaf","source_id","reason"],b2_cash_review:["cashbox_id","id","state","reason"],b2_cash_count:["cashbox_id","observed_xaf","source_id","reason"],b2_cash_count_review:["cashbox_id","id","reason"],b2_cash_period_request:["cashbox_id","period_kind","due","reason"],b2_cash_period_review:["cashbox_id","id","reason"],b2_cash_period_cancel:["cashbox_id","id","reason"],b2_solidarity_remit:["id","amount_xaf"],b2_solidarity_ack:["id"],b2_solidarity_appeal:["id"],b2_solidarity_appeal_review:["id","amount_xaf"],b2_goal_partner_offer:["id","member_id","partner_role"],b2_goal_partner_decide:["id","state"],b2_guarantor_release:["id","member_id"],b2_declare_grouped:['allocations','amount_xaf','method','reference'],b2_cycle_close_cancel:['reason'],b2_turn_plan_reopen:['reason'],b2_turn_plan_edit:['id','position','reason'],b2_decision_publish:[],b2_decision_vote:['state'],b2_decision_finalize:[],b2_substitute_request:['id','member_id','reason'],b2_substitute_decide:['id','state'],b2_substitute_review:['id','state'],b2_turn_plan_approve:[],b2_swap_propose:["first_turn","second_turn","reason"],b2_swap_decide:["id","state"],b2_swap_approve:["id"],b2_cycle_close_request:[],b2_discrepancy_plan:["id","reason","due","severity","assignee"],b2_discrepancy_resolve:["id","reason","observed_xaf"],b2_schedule_add:["id","due","amount_xaf","member_id"],b2_guarantor_offer:["id","member_id"],b2_guarantor_decide:["id","state"],b2_schedule_declare:["id","amount_xaf"],b2_schedule_review:["id","state"],b2_snapshot:[],b2_receipt:['id'],b2_cycle_create:['label','mode','amount_xaf','due','recurrence'],b2_cycle_next:['label'],b2_calendar_exception:['due','reason'],b2_parts_set:['member_id','parts','unit_override_xaf','due_override'],b2_cycle_open:[],b2_declare:['obligation_id','amount_xaf','method','reference'],b2_proof:['id','reason'],b2_confirm:['id','reason'],b2_contest:['id','reason'],b2_contest_reopen:['id','reason'],b2_reject:['id','reason'],b2_reverse:['id','reason'],b2_reconcile:['id','observed_xaf','reason'],b2_turn_designate:['member_id','position','part_no'],b2_turn_defer_request:['id','due','reason'],b2_turn_defer_review:['id','state','reason'],b2_turn_remit:['id','reason'],b2_turn_ack:['id'],b2_case_create:['kind','label','amount_xaf','due','reviewer','second_reviewer','category','duration_months','contract_version','loan_conditions','loan_cost_xaf','loan_commission_xaf','recovery_terms','solidarity_category','goal_access_rule','goal_withdrawal_rule'],b2_case_submit:['id'],b2_case_review:['id','state','amount_xaf'],b2_case_close:['id'],b2_cycle_close:[]};
 if(!Object.hasOwn(fields,action))return reply({error:'invalid_request'},400);
 const clean:Record<string,unknown>={group_id:payload.group_id};
 if(!['b2_snapshot','b2_receipt','b2_receipt_register','b2_case_summary','b2_cycle_create'].includes(action))clean.cycle_id=payload.cycle_id;
 for(const key of fields[action])if(Object.hasOwn(payload,key))clean[key]=payload[key];
 if(action==='b2_sms_debit'||action==='b2_sms_credit'){
 const raw=String(clean.sms_text||''),channel=String(clean.method||'');if(clean.consent!=='yes'||raw.length<12||raw.length>8000||!['mtn_momo','orange_money'].includes(channel))return reply({error:'invalid_sms'},400);
 const txt=raw.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u00a0/g,' ').toLowerCase().replace(/\s+/g,' ').trim();
 let amountText='',ref='',payer='',merchant='',date='',direction='';
 if(channel==='orange_money'){
 const debit=txt.match(/paiement de (.+?) reussi par ([0-9]{8,15})\s+[^.]*[.]?\s*id transaction:\s*([a-z0-9.]+),\s*montant:\s*([0-9][0-9 .,]*)\s*fcfa/);
 const credit=txt.match(/payment de ([0-9]{8,15})\s+.+?\s+par ([0-9]{8,15})\s+.+?\s+reussi[.]?\s+informations detaillees:\s*id transaction:\s*([a-z0-9.]+),\s*montant transaction:\s*([0-9][0-9 .,]*)\s*fcfa/);
 if(debit){direction='debit';payer=debit[2];ref=debit[3];amountText=debit[4]}else if(credit){direction='credit';merchant=credit[1];payer=credit[2];ref=credit[3];amountText=credit[4]}
 }else{
 const debit=txt.match(/(?:votre paiement|your payment) de? ?([0-9][0-9 .,]*)\s*(?:xaf|fcfa)\s+(?:a|to)\s+.+?\(([0-9]{8,15})\)\s+(?:a ete finalise a|was (?:successfully )?completed at|was successful at)\s+(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/);
 const credit=txt.match(/(?:vous avez recu|you have received) ([0-9][0-9 .,]*)\s*(?:xaf|fcfa)\s+(?:de|from)\s+.+?\(([0-9]{8,15})\)\s+(?:sur votre compte mobile money|to your mobile money account)\s+(?:a|at)\s+(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/);
 const tx=txt.match(/(?:identifiant de transaction financiere|financial transaction id)\s*:\s*([a-z0-9-]+)/);
 if(debit){direction='debit';merchant=debit[2];amountText=debit[1];date=debit[3];ref=tx?.[1]||''}else if(credit){direction='credit';payer=credit[2];amountText=credit[1];date=credit[3];ref=tx?.[1]||''}
 }
 const norm=(v:string)=>v.length===9?'237'+v:v;
 const amount=Number(amountText.replace(/[^0-9]/g,'')),at=date?new Date(date.replace(' ','T')+'+01:00'):null;
 if(direction!==(action==='b2_sms_debit'?'debit':'credit')||!Number.isSafeInteger(amount)||amount<=0||amount>1000000000||!/^[A-Z0-9.-]{5,80}$/.test(ref.toUpperCase())||at&&!Number.isFinite(at.getTime()))return reply({error:'invalid_sms'},400);
 const deviceSelection=clean.capture_source==='device';if(deviceSelection&&Deno.env.get('COTIZ_SMS_CAPTURE_APPROVED')!=='true')return reply({error:'sms_capture_disabled'},403);delete clean.capture_source;delete clean.sms_text;delete clean.consent;clean.amount_xaf=amount;clean.reference_hash=await hash(ref.toUpperCase());clean.sms_hash=await hash(raw);clean.provenance=deviceSelection?'voluntary_device_selection':'voluntary_share';clean.payer_hash=payer?await hash(norm(payer)):null;clean.merchant_hash=merchant?await hash(norm(merchant)):null;clean.occurred_at=at?at.toISOString():null;
 }
 if(action==='b2_case_create'&&clean.kind==='solidarity'){clean.label='Demande confidentielle';delete clean.category;delete clean.duration_months;delete clean.contract_version;delete clean.goal_access_rule;delete clean.goal_withdrawal_rule;for(const key of ['loan_conditions','loan_cost_xaf','loan_commission_xaf','recovery_terms'])delete clean[key];}
 if(action==='b2_case_review'&&clean.amount_xaf==='')delete clean.amount_xaf;
 if(action==='b2_decision_vote_individual'){let votes=clean.votes;if(typeof votes==='string'){try{votes=JSON.parse(votes)}catch{return reply({error:'invalid_ballot'},400)}}if(!Array.isArray(votes)||votes.length<1||votes.length>100||votes.some(x=>!x||!uuid.test(String(x.id||''))||!['yes','no','abstain'].includes(x.state))||new Set(votes.map(x=>x.id)).size!==votes.length)return reply({error:'invalid_ballot'},400);clean.votes=votes.map(x=>({id:x.id,state:x.state})).sort((a,b)=>a.id.localeCompare(b.id));}
 if(['b2_case_committee_publish','b2_case_committee_appeal'].includes(action)){let members=clean.members;if(typeof members==='string'){try{members=JSON.parse(members)}catch{return reply({error:'invalid_members'},400)}}if(!Array.isArray(members)||members.length<2||members.length>50||members.some(x=>typeof x!=='string'||!uuid.test(x))||new Set(members).size!==members.length)return reply({error:'invalid_members'},400);clean.members=members.sort();}
 if(action==='b2_statement_import'){
 let entries=clean.entries;if(typeof entries==='string'){try{entries=JSON.parse(entries)}catch{return reply({error:'invalid_statement'},400)}}
 if(!Array.isArray(entries)||entries.length<1||entries.length>100)return reply({error:'invalid_statement'},400);
 const rows=[];for(const x of entries){if(!x||typeof x!=='object'||!uuid.test(String(x.id||''))||!/^\d{1,10}$/.test(String(x.observed_xaf??'').trim())||!Number.isSafeInteger(Number(x.observed_xaf))||Number(x.observed_xaf)<0||Number(x.observed_xaf)>1000000000||!/^\d{4}-\d{2}-\d{2}$/.test(String(x.statement_date||''))||String(x.proof_note||'').trim().length<3||String(x.proof_note||'').length>250)return reply({error:'invalid_statement'},400);const ref=String(x.reference||'').trim().toUpperCase();if(!/^[A-Z0-9 .-]{4,80}$/.test(ref))return reply({error:'invalid_statement'},400);rows.push({id:x.id,observed_xaf:Number(x.observed_xaf),statement_date:x.statement_date,proof_note:String(x.proof_note).trim(),reference_hash:await hash(ref)})}clean.entries=rows.sort((a,b)=>a.id.localeCompare(b.id));
 }
 if(action==='b2_declare_grouped'){
 let allocations=clean.allocations;if(typeof allocations==='string'){try{allocations=JSON.parse(allocations)}catch{return reply({error:'invalid_allocations'},400)}}
 if(!Array.isArray(allocations)||allocations.length<2||allocations.length>100||allocations.some(x=>!x||typeof x!=='object'||!uuid.test(String(x.obligation_id||''))||!Number.isSafeInteger(Number(x.amount_xaf))||Number(x.amount_xaf)<=0||Number(x.amount_xaf)>1000000000))return reply({error:'invalid_allocations'},400);
 clean.allocations=allocations.map(x=>({obligation_id:x.obligation_id,amount_xaf:Number(x.amount_xaf)})).sort((x,y)=>x.obligation_id.localeCompare(y.obligation_id));
 }
 if(action==='b2_declare'||action==='b2_declare_grouped'){
 const ref=String(clean.reference||'').trim().toUpperCase();
 if(!/^[A-Z0-9 .-]{4,80}$/.test(ref))return reply({error:'invalid_reference'},400);
 clean.reference_hash=await hash(ref);clean.reference_mask='••••'+ref.slice(-4);delete clean.reference;
 }
 const result=await rpc('cz_b2_action',{p_actor:user.id,p_session:claims.session_id,p_action:action,p_payload:clean,p_request:request_id});if(action==='b2_snapshot')return reply({...result,sms_capture_enabled:Deno.env.get('COTIZ_SMS_CAPTURE_APPROVED')==='true',proof_enabled:Deno.env.get('COTIZ_B2_PROOF_APPROVED')==='true'&&String(Deno.env.get('COTIZ_PRIVATE_SCANNER_URL')||'').startsWith('https://')&&!!Deno.env.get('COTIZ_PRIVATE_SCANNER_TOKEN')});return reply(result);
 }
 if(action.startsWith('invite_link_')){
 const permitted=['invite_link_create','invite_link_list','invite_link_resolve','invite_link_accept','invite_link_revoke'];if(!permitted.includes(action))return reply({error:'invalid_request'},400);
 let p:Record<string,unknown>={};
 if(action==='invite_link_create'||action==='invite_link_resolve'||action==='invite_link_accept'){const raw=payload.token;if(typeof raw!=='string'||!(/^[0-9a-f]{64}$/).test(raw))return reply({error:'invalid_request'},400);p.hash=await hash(raw);}
 if(action==='invite_link_create'){p.group_id=payload.group_id;p.expires_at=payload.expires_at;}
 if(action==='invite_link_list')p.group_id=payload.group_id;
 if(action==='invite_link_accept'){p.version=payload.version;p.accept_rules=payload.accept_rules===true;}
 if(action==='invite_link_revoke')p.id=payload.id;
 return reply(await rpc('cz_b1_invitation_link',{p_actor:user.id,p_session:claims.session_id,p_action:action,p_payload:p,p_request:request_id}));
 }
 if(action==='share_resolve')payload.hash=await hash(String(payload.token||''));
 if(extended.has(action)){const result=await rpc('cz_b1_extended',{p_actor:user.id,p_aal:claims.aal||'aal1',p_session:claims.session_id,p_action:action,p_payload:payload,p_request:request_id});return reply(result);}
 const result=await rpc('cz_b1_action' ,{p_actor:user.id,p_aal:claims.aal||'aal1',p_action:action,p_payload:payload,p_request:request_id});return reply(result);
 }catch(e){const message=e instanceof Error?e.message:'';if(message==='conflict')return reply({error:'conflict'},409);if(message==='capacity exceeded')return reply({error:'capacity_exceeded'},409);if(message==='invalid capacity')return reply({error:'invalid_capacity'},409);return reply({error:'request_refused'},400);}
});
