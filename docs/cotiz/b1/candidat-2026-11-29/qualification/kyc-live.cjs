const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
exports.id='E21_KYC_REAL_PRIVATE_FILES_MFA_AUDIT_AND_REVIEW';
exports.run=async({db,apiUrl,reg,jwt,ok,adminToken,agentToken,agentId,foreignToken})=>{
 const fixture=JSON.parse(fs.readFileSync(process.env.COTIZ_B1_KYC_FIXTURE_FILE,'utf8'));
 assert.equal(new URL(fixture.url).hostname,'localhost');assert.equal(new URL(apiUrl).hostname,'127.0.0.1');
 assert(process.env.SERVICE_ROLE_KEY&&process.env.ANON_KEY);
 const ts=require(path.resolve(__dirname,'../apps/web/cotiz/node_modules/typescript'));
 const source=fs.readFileSync(path.resolve(__dirname,'../docs/cotiz/b1/gateway/index.ts'),'utf8'),js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 const env={SUPABASE_URL:apiUrl,SUPABASE_SERVICE_ROLE_KEY:process.env.SERVICE_ROLE_KEY,SUPABASE_ANON_KEY:process.env.ANON_KEY,COTIZ_ALLOWED_ORIGINS:'http://127.0.0.1:4173',COTIZ_TERMS_VERSION:'fixture-b1',COTIZ_KYC_APPROVED:'true',COTIZ_KYC_UPLOAD_APPROVED:'true',COTIZ_PRIVATE_SCANNER_URL:fixture.url,COTIZ_PRIVATE_SCANNER_TOKEN:fixture.token};
 let handler;vm.runInNewContext(js,{Deno:{env:{get:k=>env[k]},serve:f=>handler=f},Request,Response,Headers,fetch,crypto,TextEncoder,TextDecoder,Uint8Array,Array,JSON,atob,btoa,AbortSignal});
 async function call(action,payload,token){const r=await handler(new Request('http://localhost/fixture',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,payload,request_id:crypto.randomUUID()})}));return {status:r.status,data:await r.json()}}
 const member=await reg('299'),token=member.access_token,uid=jwt(token).sub;await db.query('update public.cz_b1_profiles set phone_verified=true where id=$1',[uid]);
 const dossier=await ok('kyc_draft',{},token),id=dossier.id;
 const bytes=Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n'),encoded=bytes.toString('base64'),marker=Buffer.from('COTIZ_SYNTHETIC_BLOCKED_FILE_TEST_ONLY_20261130');
 const upload={id,kind:'front',mime:'application/pdf',data:encoded};
 const count=async()=>Number((await db.query("select count(*) n from storage.objects where bucket_id='cotiz-kyc-private' and name like $1",[uid+'/%'])).rows[0].n);
 assert.equal((await call('kyc_edit',{id,address:'Synthetic address only',location_note:'Synthetic location',consent:true},token)).status,200);
 assert.notEqual((await call('kyc_submit',{id},token)).status,200);
 assert.notEqual((await call('kyc_upload',upload,foreignToken)).status,200);
 assert.equal((await call('kyc_upload',{...upload,data:Buffer.concat([bytes,marker]).toString('base64')},token)).status,400);
 assert.equal(await count(),0);
 for(const kind of ['front','back','portrait','location_plan']){const r=await call('kyc_upload',{...upload,kind},token);assert.equal(r.status,200,kind+JSON.stringify(r.data))}
 assert.equal(await count(),4);
 // Duplicate kind must not leave an orphaned object.
 assert.notEqual((await call('kyc_upload',upload,token)).status,200);assert.equal(await count(),4);
 const doc=(await db.query("select id,object_key,sha256,bytes from public.cz_b1_kyc_documents where dossier_id=$1 and kind='front'",[id])).rows[0];assert.equal(doc.sha256,crypto.createHash('sha256').update(bytes).digest('hex'));assert.equal(doc.bytes,bytes.length);
 await db.query("update public.cz_b1_agents set role='kyc' where id=$1",[agentId]);
 try{
 const read={id:doc.id,reason:'Synthetic authorized review'};
 assert.notEqual((await call('kyc_document_read',read,adminToken)).status,200,'agent must not read draft');
 assert.equal((await call('kyc_submit',{id},token)).status,200);
 assert.notEqual((await call('kyc_document_read',read,agentToken)).status,200,'AAL1 denied');
 assert.notEqual((await call('kyc_document_read',{id:doc.id,reason:''},adminToken)).status,200,'reason required');
 assert.notEqual((await call('kyc_document_read',read,foreignToken)).status,200,'another member denied');
 const opened=await call('kyc_document_read',read,adminToken);assert.equal(opened.status,200,JSON.stringify(opened.data));assert.deepEqual(Buffer.from(opened.data.data,'base64'),bytes);
 const direct=await fetch(apiUrl+'/storage/v1/object/authenticated/cotiz-kyc-private/'+doc.object_key,{headers:{apikey:process.env.ANON_KEY,Authorization:'Bearer '+foreignToken}});assert(!direct.ok);
 assert.equal(Number((await db.query("select count(*) n from public.cz_b1_audit where actor=$1 and target=$2 and action='kyc_document_read' and reason=$3",[agentId,doc.id,read.reason])).rows[0].n),1);
 await db.query('update public.cz_b1_agents set active=false where id=$1',[agentId]);try{assert.notEqual((await call('kyc_document_read',read,adminToken)).status,200)}finally{await db.query('update public.cz_b1_agents set active=true where id=$1',[agentId])}
 for(const state of ['review','complement'])assert.equal((await call('kyc_review',{id,state,reason:'Synthetic complement'},adminToken)).status,200);
 const corrected=Buffer.concat([bytes,Buffer.from('\n% corrected synthetic fixture')]);const replacement={...upload,replaces_id:doc.id,data:corrected.toString('base64')};
 assert.notEqual((await call('kyc_upload',replacement,foreignToken)).status,200);assert.equal((await call('kyc_upload',replacement,token)).status,200);assert.equal(await count(),5);assert.notEqual((await call('kyc_upload',replacement,token)).status,200);assert.equal(await count(),5);
 const active=(await db.query("select id,replaces_id,sha256 from public.cz_b1_kyc_documents where dossier_id=$1 and kind='front' and retired_at is null",[id])).rows;assert.equal(active.length,1);assert.equal(active[0].replaces_id,doc.id);assert.equal(active[0].sha256,crypto.createHash('sha256').update(corrected).digest('hex'));
 assert.notEqual((await call('kyc_document_read',read,adminToken)).status,200);assert.equal((await call('kyc_document_read',{id:active[0].id,reason:read.reason},adminToken)).status,200);assert.equal((await call('kyc_detail',{id},token)).data.documents.length,4);assert.equal((await call('kyc_submit',{id},token)).status,200);console.log('COTIZ_B1_KYC_REPLACEMENT_HISTORY_AND_STALE_DENIAL_PASS');
 for(const state of ['review','refused'])assert.equal((await call('kyc_review',{id,state,reason:'Synthetic decision'},adminToken)).status,200);
 assert.equal((await call('kyc_appeal',{id,reason:'Synthetic appeal'},token)).status,200);
 for(const state of ['review','approved'])assert.equal((await call('kyc_review',{id,state,reason:'Synthetic decision'},adminToken)).status,200);
 const profile=(await db.query('select verified from public.cz_b1_profiles where id=$1',[uid])).rows[0];assert.equal(profile.verified,true);
 console.log('COTIZ_B1_KYC_REAL_SCANNER_STORAGE_MFA_AUDIT_APPEAL_PASS');
 }finally{await db.query("update public.cz_b1_agents set role='support' where id=$1",[agentId])}
};
