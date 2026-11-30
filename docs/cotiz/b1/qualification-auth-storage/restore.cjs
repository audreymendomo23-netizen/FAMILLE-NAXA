// Only synthetic data in fresh local Supabase. Never upload backup/key as artifact.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process'),{Client}=require('pg');
const dir=process.env.COTIZ_RESTORE_LAB,mode=process.argv[2],base=process.env.API_URL,db=new Client({connectionString:process.env.DB_URL});
assert.equal(process.env.GITHUB_ACTIONS,'true');assert(dir.startsWith(process.env.RUNNER_TEMP+'/cotiz-b1-x03.'));
for(const v of [base,process.env.DB_URL])assert(['127.0.0.1','localhost'].includes(new URL(v).hostname));
assert.equal(process.env.COTIZ_DB_CONTAINER,'supabase_db_cotiz-b1-x03-ci');
const secret=process.env.SERVICE_ROLE_KEY,anon=process.env.ANON_KEY,hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const password='Cotiz-restore-fixture-2026!',phones=['+237000001701','+237000001702','+237000001703'],buckets=['cotiz-avatar-private','cotiz-kyc-private'];
const aad=Buffer.from('COTIZ:B1:X03:LOCAL:V1');
async function req(route,{method='GET',token=secret,key=secret,body,mime='application/json'}={}){
 return fetch(base+route,{method,headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':mime},...(body===undefined?{}:{body:Buffer.isBuffer(body)?body:JSON.stringify(body)})});
}
async function json(route,opts){const res=await req(route,opts);assert(res.ok,route.split('?')[0]+' HTTP '+res.status);return res.json()}
async function gateway(action,payload,token){return req('/functions/v1/cotiz-b1',{method:'POST',token:token||anon,key:anon,body:{action,payload,request_id:crypto.randomUUID()}})}
async function ok(action,payload,token){let r=await gateway(action,payload,token);assert(r.ok,action+' HTTP '+r.status);return r.json()}
const claims=t=>JSON.parse(Buffer.from(t.split('.')[1],'base64url'));
const id=()=>crypto.randomUUID();
const login=(phone)=>ok('login',{phone,password,device_id:id()});
async function reg(phone){return ok('register',{phone,password,name:'Synthetic restore fixture',device_id:id(),accept_terms:true,terms_version:'fixture-b1'})}
function pgcmd(command,args,input){return execFileSync('docker',['exec','-i',process.env.COTIZ_DB_CONTAINER,command,...(args.includes('--list')?[]:['-U','postgres','-d','postgres']),...args],{input,maxBuffer:32*1024*1024,stdio:['pipe','pipe','pipe']})}
const q=(sql,p=[])=>db.query(sql,p);
async function rows(table,ids){assert(['users','identities','mfa_factors'].includes(table));let field=table==='users'?'id':'user_id';return (await q('select to_jsonb(t) row from auth.'+table+' t where '+field+'=any($1::uuid[]) order by id',[ids])).rows.map(x=>x.row)}
async function restoreRows(table,rs){assert(['users','identities','mfa_factors'].includes(table));const cols=(await q("select column_name from information_schema.columns where table_schema='auth' and table_name=$1 and is_generated='NEVER' and is_identity='NO' order by ordinal_position",[table])).rows.map(x=>'"'+x.column_name.replace(/"/g,'""')+'"').join(',');assert(cols);for(const r of rs)await q('insert into auth.'+table+' ('+cols+') select '+cols+' from jsonb_populate_record(null::auth.'+table+',$1::jsonb)',[JSON.stringify(r)])}
function totp(secret){let bits=0,v=0,a=[];for(const c of secret.toUpperCase().replace(/=+$/,'')){v=(v<<5)|'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c);bits+=5;if(bits>=8){bits-=8;a.push((v>>>bits)&255)}}const n=Buffer.alloc(8);n.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const h=crypto.createHmac('sha1',Buffer.from(a)).update(n).digest();return String((h.readUInt32BE(h[h.length-1]&15)&0x7fffffff)%1000000).padStart(6,'0')}
async function mfa(token,factor,seed){const opts={method:'POST',token,key:anon};const challenge=await json('/auth/v1/factors/'+factor+'/challenge',{...opts,body:{}});return json('/auth/v1/factors/'+factor+'/verify',{...opts,body:{challenge_id:challenge.id,code:totp(seed)}})}
function seal(obj){const key=crypto.randomBytes(32),iv=crypto.randomBytes(12),plain=Buffer.from(JSON.stringify(obj)),c=crypto.createCipheriv('aes-256-gcm',key,iv);c.setAAD(aad);const encrypted=Buffer.concat([c.update(plain),c.final()]);const tag=c.getAuthTag();fs.writeFileSync(path.join(dir,'key.bin'),key,{mode:0o600});fs.writeFileSync(path.join(dir,'backup.gcm'),Buffer.concat([iv,tag,encrypted]),{mode:0o600});key.fill(0);plain.fill(0)}
function open(bytes){const key=fs.readFileSync(path.join(dir,'key.bin'));try{const d=crypto.createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));d.setAAD(aad);d.setAuthTag(bytes.subarray(12,28));return JSON.parse(Buffer.concat([d.update(bytes.subarray(28)),d.final()]))}finally{key.fill(0)}}
async function getObject(bucket,key,token=secret,api=secret){return req('/storage/v1/object/authenticated/'+bucket+'/'+key,{token,key:api})}
async function putObject(bucket,key,bytes,mime){let res=await req('/storage/v1/object/'+bucket+'/'+key,{method:'POST',body:bytes,mime});assert(res.ok,'upload '+bucket+' HTTP '+res.status)}
async function absent(bucket,key){assert(!(await getObject(bucket,key)).ok)}
async function snapshotObjects(){const objects=(await q('select bucket_id,name,metadata from storage.objects where bucket_id=any($1::text[]) order by bucket_id,name',[buckets])).rows;const result=[];for(const x of objects){const res=await getObject(x.bucket_id,x.name);assert(res.ok);const bytes=Buffer.from(await res.arrayBuffer());const mime=x.metadata.mimetype;assert(mime);result.push({bucket:x.bucket_id,key:x.name,mime,sha:hash(bytes),size:bytes.length,data:bytes.toString('base64')})}return result}
async function assertBindings(items){
 const actual=(await q("select 'cotiz-avatar-private' bucket,avatar_key key from public.cz_b1_profiles where avatar_key is not null union all select 'cotiz-kyc-private',object_key from public.cz_b1_kyc_documents")).rows.map(x=>x.bucket+'/'+x.key).sort();assert.deepEqual(actual,items.map(x=>x.bucket+'/'+x.key).sort());
 for(const x of items.filter(x=>x.bucket==='cotiz-kyc-private')){const row=(await q('select sha256,bytes,mime from public.cz_b1_kyc_documents where object_key=$1',[x.key])).rows[0];assert.equal(row.sha256,x.sha);assert.equal(row.bytes,x.size);assert.equal(row.mime,x.mime)}
}
async function checkAccess(fixture,member,outsider){
 const p={p_actor:claims(member.access_token).sub,p_session:claims(member.access_token).session_id,p_aal:'aal1',p_document:fixture.currentDoc,p_reason:'',p_request:id()};
 const read=await json('/rest/v1/rpc/cz_b1_document_read',{method:'POST',body:p});assert.equal(read.key,fixture.kycKey);
 for(const body of [{...p,p_document:fixture.oldDoc,p_request:id()},{...p,p_actor:claims(outsider.access_token).sub,p_session:claims(outsider.access_token).session_id,p_request:id()}])assert(!(await req('/rest/v1/rpc/cz_b1_document_read',{method:'POST',body})).ok);
 assert(!(await req('/rest/v1/rpc/cz_b1_document_read',{method:'POST',token:member.access_token,key:anon,body:p})).ok);
 const rows=await q('select id,replaces_id,retired_at from public.cz_b1_kyc_documents where dossier_id=$1 order by created_at,id',[fixture.kyc]);assert.equal(rows.rows.length,2);assert(rows.rows.find(x=>x.id===fixture.oldDoc).retired_at);assert.equal(rows.rows.find(x=>x.id===fixture.currentDoc).replaces_id,fixture.oldDoc);
 for(const key of [fixture.kycKey,fixture.oldKey]){assert(!(await getObject('cotiz-kyc-private',key,member.access_token,anon)).ok);assert(!(await getObject('cotiz-kyc-private',key,anon,anon)).ok)}
}
async function backup(){
 const [owner,member,outsider]=await Promise.all(phones.map(reg));const ids=[owner,member,outsider].map(x=>claims(x.access_token).sub),[o,m,x]=ids;
 const foreign=await json('/auth/v1/admin/users',{method:'POST',body:{email:'foreign-fixture@example.invalid',password,email_confirm:true,app_metadata:{application:'other'}}});
 await q('update public.cz_b1_profiles set verified=true,phone_verified=true where id=any($1::uuid[])',[ids]);await q('update public.cz_b1_profiles set organizer=true where id=$1',[o]);await q("insert into public.cz_b1_agents(id,role) values($1,'groups')",[o]);
 const factor=await json('/auth/v1/factors',{method:'POST',key:anon,token:owner.access_token,body:{factor_type:'totp',friendly_name:'restore fixture'}});const elevated=await mfa(owner.access_token,factor.id,factor.totp.secret);assert.equal(claims(elevated.access_token).aal,'aal2');
 const kyc=id(),oldDoc=id(),currentDoc=id(),avatarKey=o+'/'+id(),oldKey=m+'/'+kyc+'/'+id(),kycKey=m+'/'+kyc+'/'+id();
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lE0AAAAASUVORK5CYII=','base64'),pdf=Buffer.from('%PDF-1.4\n% synthetic replacement restore fixture only\n%%EOF\n');
 await putObject(buckets[0],avatarKey,png,'image/png');await putObject(buckets[1],oldKey,png,'image/png');await putObject(buckets[1],kycKey,pdf,'application/pdf');
 await q('update public.cz_b1_profiles set avatar_key=$2 where id=$1',[o,avatarKey]);await q('insert into public.cz_b1_kyc(id,member_id) values($1,$2)',[kyc,m]);
 await q("insert into public.cz_b1_kyc_documents(id,dossier_id,kind,object_key,mime,bytes,sha256,retired_at) values($1,$2,'front',$3,'image/png',$4,$5,now())",[oldDoc,kyc,oldKey,png.length,hash(png)]);
 await q("insert into public.cz_b1_kyc_documents(id,dossier_id,kind,object_key,mime,bytes,sha256,replaces_id) values($1,$2,'front',$3,'application/pdf',$4,$5,$6)",[currentDoc,kyc,kycKey,pdf.length,hash(pdf),oldDoc]);
 await json('/storage/v1/bucket',{method:'POST',body:{id:'foreign-fixture-private',name:'foreign-fixture-private',public:false}});await putObject('foreign-fixture-private','other.bin',Buffer.from('other synthetic app'),'application/octet-stream');
 await q('create table public.other_app_restore_sentinel(id int)');await q('insert into public.other_app_restore_sentinel values(1)');
 const items=await snapshotObjects();assert.equal(items.length,3);await assertBindings(items);
 const users=await rows('users',ids),identities=await rows('identities',ids),factors=await rows('mfa_factors',ids);assert.equal(users.length,3);assert.equal(identities.length,3);assert.equal(factors.length,1);assert(users.every(x=>x.raw_app_meta_data.application==='cotiz'&&x.encrypted_password));assert(!users.some(x=>x.id===foreign.id));
 await checkAccess({kyc,oldDoc,currentDoc,oldKey,kycKey},member,outsider);
 const dump=pgcmd('pg_dump',['--format=custom','--data-only','--table=public.cz_b1_*','--no-owner','--no-acl']);const toc=pgcmd('pg_restore',['--list'],dump).toString();assert.equal((toc.match(/TABLE DATA public cz_b[12]_/g)||[]).length,21);assert(!/other_app_restore_sentinel|TABLE DATA auth |TABLE DATA storage /.test(toc));
 const fixture={kyc,oldDoc,currentDoc,oldKey,kycKey,ids,foreign:foreign.id,factor:factor.id,seed:factor.totp.secret,oldToken:member.access_token,oldRefresh:member.refresh_token};
 seal({version:1,scope:'COTIZ only',users,identities,factors,items,dump:dump.toString('base64'),dumpSha:hash(dump),fixture});
 const archive=fs.readFileSync(path.join(dir,'backup.gcm'));const tampered=Buffer.from(archive);tampered[tampered.length-1]^=1;assert.throws(()=>open(tampered));assert.equal(open(archive).scope,'COTIZ only');console.log('COTIZ_B1_X03_ENCRYPTED_SCOPE_AND_TAMPER_PASS');
}
async function restore(){
 const b=open(fs.readFileSync(path.join(dir,'backup.gcm')));assert.equal(b.version,1);assert.equal(b.scope,'COTIZ only');assert.equal((await q('select count(*)::int n from public.cz_b1_profiles')).rows[0].n,0);assert.equal((await q('select count(*)::int n from auth.users where id=any($1::uuid[])',[b.fixture.ids])).rows[0].n,0);for(const x of b.items)await absent(x.bucket,x.key);console.log('COTIZ_B1_X03_FRESH_TARGET_EMPTY_PASS');
 await q('begin');try{await restoreRows('users',b.users);await restoreRows('identities',b.identities);await restoreRows('mfa_factors',b.factors);await q('commit')}catch(e){await q('rollback');throw e}
 const dump=Buffer.from(b.dump,'base64');assert.equal(hash(dump),b.dumpSha);pgcmd('pg_restore',['--data-only','--exit-on-error','--no-owner','--no-acl'],dump);
 for(const [table,expected] of [['users',b.users],['identities',b.identities],['mfa_factors',b.factors]])assert.deepEqual(await rows(table,b.fixture.ids),expected,table+' rows differ before relogin');
 // Restore private file bytes by Storage API, never by inserting storage.objects metadata.
 for(const x of b.items){assert(buckets.includes(x.bucket));const bytes=Buffer.from(x.data,'base64');assert.equal(bytes.length,x.size);assert.equal(hash(bytes),x.sha);await putObject(x.bucket,x.key,bytes,x.mime)}
 const got=await snapshotObjects();assert.deepEqual(got,b.items);await assertBindings(got);
 const configs=(await q('select id,public from storage.buckets where id=any($1::text[]) order by id',[buckets])).rows;assert.equal(configs.length,2);assert(configs.every(x=>!x.public));assert.equal((await q('select count(*)::int n from auth.users where id=$1',[b.fixture.foreign])).rows[0].n,0);assert.equal((await q("select to_regclass('public.other_app_restore_sentinel') as t")).rows[0].t,null);assert.equal((await q("select count(*)::int n from storage.buckets where id='foreign-fixture-private'")).rows[0].n,0);
 // Sessions/refresh tokens deliberately never restored; historic device registry retained but revoked.
 await q('update public.cz_b1_devices set revoked_at=coalesce(revoked_at,now()) where member_id=any($1::uuid[])',[b.fixture.ids]);
 assert.equal((await q('select count(*)::int n from auth.sessions where user_id=any($1::uuid[])',[b.fixture.ids])).rows[0].n,0);
 assert(!(await gateway('me',{},b.fixture.oldToken)).ok);assert(!(await req('/auth/v1/token?grant_type=refresh_token',{method:'POST',key:anon,token:anon,body:{refresh_token:b.fixture.oldRefresh}})).ok);
 const [owner,member,outsider]=await Promise.all(phones.map(login));assert.deepEqual([owner,member,outsider].map(x=>claims(x.access_token).sub),b.fixture.ids);
 const elevated=await mfa(owner.access_token,b.fixture.factor,b.fixture.seed);assert.equal(claims(elevated.access_token).aal,'aal2');assert((await gateway('admin_queue',{},elevated.access_token)).ok);
 await checkAccess(b.fixture,member,outsider);
 for(const x of b.items){assert(!(await getObject(x.bucket,x.key,member.access_token,anon)).ok);assert(!(await getObject(x.bucket,x.key,anon,anon)).ok)}
 console.log('COTIZ_B1_X03_REAL_AUTH_PASSWORD_UUID_MFA_REVOKED_SESSIONS_PASS');console.log('COTIZ_B1_X03_REAL_STORAGE_TWO_PRIVATE_BUCKETS_KYC_HISTORY_HASH_ACL_PASS');console.log('COTIZ_B1_X03_AUTH_STORAGE_RESTORE_PASS');
}
(async()=>{try{await db.connect();assert.equal((await q("select current_database() d,current_setting('server_version_num')::int v")).rows[0].d,'postgres');if(mode==='backup')await backup();else if(mode==='restore')await restore();else throw Error('mode')}catch(e){console.error('X03 failure: '+String(e.message).slice(0,300));process.exitCode=1}finally{await db.end()}})();
