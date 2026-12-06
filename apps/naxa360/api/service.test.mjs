import assert from 'node:assert/strict';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {createCalculationHandler} from './service.mjs';
const at='2026-12-06T00:00:00.000Z', secret='synthetic-ci-only-not-a-production-key';
const sign=s=>s+'.'+createHmac('sha256',secret).update(s).digest('hex');
async function authenticate(token){const [subject,sig,...rest]=token.split('.');if(rest.length||!subject||!sig||!/^[a-f0-9]{64}$/.test(sig))return null;const expected=Buffer.from(sign(subject).split('.')[1],'hex');return timingSafeEqual(expected,Buffer.from(sig,'hex'))?{subject}:null;}
const scope={organizationId:'org',assignmentId:'sales'};
const grant=(subjectId,capabilities=['preview','record'],types=['target'])=>({subjectId,scope,types,capabilities});
const memberships=[{actorId:'alice',tenantId:'A',active:true,grants:[grant('alice')]},{actorId:'bob',tenantId:'B',active:true,grants:[grant('bob')]},{actorId:'reader',tenantId:'A',active:true,grants:[grant('alice',['preview'])]},{actorId:'revoked',tenantId:'A',active:false,grants:[grant('alice')]}];
const policy=(tenantId,target)=>({tenantId,policyId:'target',version:1,type:'target',scope:{},priority:0,validFrom:'2026-01-01T00:00:00.000Z',validTo:null,status:'published',payload:{target,direction:'higher'}});
let policies=[policy('A',100),policy('B',200)], overrideFacts, leakPolicy=false, failWrite=false;
const ledger=new Map();let calls=0,reads=0;
const repository={
 async membership(actorId,tenantId){return memberships.find(m=>m.actorId===actorId&&m.tenantId===tenantId);},
 async policies(q){reads++;return leakPolicy?policies:policies.filter(p=>p.tenantId===q.tenantId);},
 async facts(q){return overrideFacts===undefined?{...q,factIds:['verified-synthetic-1'],input:{actual:80}}:overrideFacts;},
 async recordOnce({tenantId,actorId,requestId,fingerprint,envelope}){calls++;if(failWrite)throw Error('internal credentials');if(!memberships.some(m=>m.tenantId===tenantId&&m.actorId===actorId&&m.active))return {status:'FORBIDDEN'};const key=JSON.stringify([tenantId,actorId,requestId]),old=ledger.get(key);if(old)return old.fingerprint===fingerprint?{status:'REPLAYED',snapshotId:old.snapshotId}:{status:'CONFLICT'};const snapshotId='s'+(ledger.size+1);ledger.set(key,structuredClone({fingerprint,envelope,snapshotId}));return {status:'CREATED',snapshotId};}
};
const handle=createCalculationHandler({authenticate,repository,clock:()=>new Date(at)});
const body={type:'target',scope,subjectId:'alice',asOf:at};
async function req({tenant='A',mode='preview',actor='alice',token=sign(actor),data=body,method='POST',content='application/json',path,raw}={}){const r=await handle(new Request('https://example.test'+(path??'/v1/tenants/'+tenant+'/calculations/'+mode),{method,headers:{...(token?{authorization:'Bearer '+token}:{}),'content-type':content},...(method==='POST'?{body:raw??JSON.stringify(data)}:{})}));assert.equal(r.headers.get('cache-control'),'no-store');return {code:r.status,...await r.json()};}
let n=0;async function check(label,f){await f();n++;console.log('PASS',label);}
await check('A target 80%',async()=>assert.equal((await req()).calculation.achievementBps,'8000'));
await check('B target 40%',async()=>assert.equal((await req({tenant:'B',actor:'bob',data:{...body,subjectId:'bob'}})).calculation.achievementBps,'4000'));
await check('no bearer',async()=>assert.equal((await req({token:''})).code,401));
await check('forged token',async()=>assert.equal((await req({token:'alice.'+'0'.repeat(64)})).code,401));
await check('tenant swap',async()=>{const before=reads;assert.equal((await req({tenant:'B'})).code,403);assert.equal(reads,before);});
await check('revoked membership',async()=>assert.equal((await req({actor:'revoked'})).code,403));
await check('subject swap',async()=>assert.equal((await req({data:{...body,subjectId:'bob'}})).code,403));
await check('scope escalation',async()=>assert.equal((await req({data:{...body,scope:{organizationId:'org'}}})).code,403));
await check('ungranted KPI type',async()=>assert.equal((await req({data:{...body,type:'commission'}})).code,403));
await check('body tenant injection',async()=>assert.equal((await req({data:{...body,tenantId:'B'}})).code,400));
await check('body fact injection',async()=>assert.equal((await req({data:{...body,actual:999}})).code,400));
await check('body role injection',async()=>assert.equal((await req({data:{...body,role:'director'}})).code,400));
await check('invalid date',async()=>assert.equal((await req({data:{...body,asOf:'2026-02-30T00:00:00.000Z'}})).code,400));
await check('future asOf',async()=>assert.equal((await req({data:{...body,asOf:'2027-01-01T00:00:00.000Z'}})).code,400));
await check('missing config explicit',async()=>{const p=policies;policies=[];assert.equal((await req()).status,'CONFIGURATION_REQUIRED');policies=p;});
await check('foreign policy fails closed',async()=>{leakPolicy=true;assert.equal((await req()).code,503);leakPolicy=false;});
await check('missing facts explicit',async()=>{overrideFacts=null;assert.equal((await req()).status,'DATA_UNAVAILABLE');overrideFacts=undefined;});
await check('foreign facts fail closed',async()=>{overrideFacts={tenantId:'B',subjectId:'alice',scope,type:'target',asOf:at,factIds:['x'],input:{actual:80}};assert.equal((await req()).code,503);overrideFacts=undefined;});
await check('duplicate facts rejected',async()=>{overrideFacts={tenantId:'A',subjectId:'alice',scope,type:'target',asOf:at,factIds:['x','x'],input:{actual:80}};assert.equal((await req()).code,503);overrideFacts=undefined;});
await check('preview only user cannot record',async()=>assert.equal((await req({actor:'reader',mode:'record',data:{...body,requestId:'r1'}})).code,403));
await check('preview only permitted',async()=>assert.equal((await req({actor:'reader'})).code,200));
await check('record from trusted facts',async()=>{const x=await req({mode:'record',data:{...body,requestId:'r1'}});assert.equal(x.code,201);assert.equal(ledger.size,1);assert.equal([...ledger.values()][0].envelope.calculation.result.achievementBps,'8000');});
await check('idempotent replay',async()=>{const x=await req({mode:'record',data:{...body,requestId:'r1'}});assert.equal(x.status,'REPLAYED');assert.equal(x.snapshotId,'s1');assert.equal(ledger.size,1);});
await check('idempotency conflict',async()=>assert.equal((await req({mode:'record',data:{...body,asOf:'2026-12-05T00:00:00.000Z',requestId:'r1'}})).code,409));
await check('same requestId independent tenant',async()=>{const x=await req({tenant:'B',actor:'bob',mode:'record',data:{...body,subjectId:'bob',requestId:'r1'}});assert.equal(x.code,201);assert.equal(ledger.size,2);});
await check('simultaneous duplicate recording',async()=>{const data={...body,requestId:'r2'};const x=await Promise.all([req({mode:'record',data}),req({mode:'record',data})]);assert.deepEqual(x.map(a=>a.code).sort(),[200,201]);assert.equal(ledger.size,3);});
await check('write failure redacts internal error',async()=>{failWrite=true;const x=await req({mode:'record',data:{...body,requestId:'r3'}});assert.deepEqual(x,{code:503,status:'SERVICE_UNAVAILABLE'});failWrite=false;});
await check('invalid method',async()=>assert.equal((await req({method:'GET'})).code,405));
await check('unknown route',async()=>assert.equal((await req({path:'/admin'})).code,404));
await check('bad content type',async()=>assert.equal((await req({content:'text/plain'})).code,415));
await check('invalid JSON',async()=>assert.equal((await req({raw:'{'})).code,400));
await check('body limit',async()=>assert.equal((await req({raw:' '.repeat(17000)})).code,413));
console.log('NAXA360_API_PASS '+n);
