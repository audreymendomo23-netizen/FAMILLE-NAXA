import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createFormStudioHandler} from './form-studio-http.mjs';
import {executeFormStudio} from './form-studio-reference.mjs';
import {ingestCollectReference} from './collect-reference.mjs';
import {importXlsFormRows,validateFields} from './form-schema.mjs';
const sql=q=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
sql("create role n360_form_ci login password 'disposable-ci-only'; grant n360_form_studio to n360_form_ci; insert into naxa360_ref.collect_studio_access values('A','author','n360_form_ci','read'),('A','author','n360_form_ci','author'),('A','author','n360_form_ci','approve'),('A','approver','n360_form_ci','approve'); update naxa360_ref.collect_device set active=true where tenant_id='A'");
const asOf='2026-12-05T00:00:00.000Z';
const run=(action,data,actorId='author',tenantId='A')=>executeFormStudio({role:'n360_form_ci',tenantId,actorId,asOf,command:{action,data}});
const survey=[{type:'select_one visit',name:'kind',label:'Type',required:'yes'},{type:'text',name:'reason',label:'Motif',required:'yes',max_length:100,relevant:"${kind} = 'other'"},{type:'geopoint',name:'gps',label:'Position',required:'no',max_accuracy_meters:100}];
const choices=[{list_name:'visit',name:'other',label:'Autre'},{list_name:'visit',name:'normal',label:'Normal'}];
const form={formId:'studio',version:1,productId:'P',validFrom:asOf,validTo:'2027-01-01T00:00:00.000Z',maxOfflineDays:7,survey,choices};
let n=0;async function check(name,f){await f();n++;console.log('PASS',name)}
await check('strict import and conditional GPS fields',()=>{const {fields}=importXlsFormRows({survey,choices});assert.equal(validateFields(fields,{kind:'normal'}),true);assert.equal(validateFields(fields,{kind:'other'}),false);assert.equal(validateFields(fields,{kind:'normal',reason:'hidden'}),false);assert.equal(validateFields(fields,{kind:'other',reason:'ok',gps:{latitude:4,longitude:9,accuracyMeters:101}}),false);assert.throws(()=>importXlsFormRows({survey:[{...survey[0],calculation:'1+1'}],choices}),/INVALID_FORM/)});
await check('draft isolated from runtime and simulated',async()=>{assert.equal((await run('import',form)).status,'DRAFT');assert.equal(sql("select count(*) from naxa360_ref.collect_form where form_id='studio'"),'0');assert.equal((await run('simulate',{formId:'studio',version:1,payload:{kind:'other'}})).status,'INVALID_FIELDS')});
await check('self approval and foreign tenant refused',async()=>{await assert.rejects(()=>run('publish',{formId:'studio',version:1}),/SELF_APPROVAL/);await assert.rejects(()=>run('list',{},'author','B'),/FORBIDDEN/)});
await check('independent publication and replay',async()=>{assert.equal((await run('publish',{formId:'studio',version:1},'approver')).status,'PUBLISHED');assert.equal((await run('publish',{formId:'studio',version:1},'approver')).replayed,true)});
await check('real collect runtime consumes publication and conditions',async()=>{const principal={tenantId:'A',actorId:'alice',deviceId:'phone'},event={...principal,appId:'naxa360',schemaVersion:1,eventId:'studio-1',deviceSequence:200,formId:'studio',formVersion:1,productId:'P',occurredAt:asOf,payload:{kind:'other'}};
 const ingest=e=>ingestCollectReference({role:'n360_collect_a',principal,event:e,asOf});assert.equal((await ingest(event)).reason,'INVALID_FIELDS');assert.equal((await ingest({...event,payload:{kind:'other',reason:'valid'}})).status,'ACKNOWLEDGED')});
await check('HTTP boundary and replay of identical drafts',async()=>{
 const h=createFormStudioHandler({authenticate:async token=>token==='author-token'?{subject:'author',tenantId:'A'}:token==='approver-token'?{subject:'approver',tenantId:'A'}:null,roleFor:async()=> 'n360_form_ci',clock:()=>new Date(asOf)});
 const call=async(command=null,token='author-token',tenant='A')=>{const r=await h(new Request('https://reference.test/v1/tenants/'+tenant+'/form-studio',{method:command?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(command?{body:JSON.stringify(command)}:{})}));return {code:r.status,...await r.json()}};
 assert.equal((await call(null,'bad')).code,401);assert.equal((await call(null,'author-token','B')).code,403);assert.deepEqual((await call()).capabilities,['approve','author','read']);
 const d={...form,formId:'http-studio'};assert.equal((await call({action:'import',data:d})).status,'DRAFT');assert.equal((await call({action:'import',data:d})).replayed,true);
 assert.equal((await call({action:'publish',data:{formId:'http-studio',version:1}})).code,403);
 assert.equal((await call({action:'publish',data:{formId:'http-studio',version:1}},'approver-token')).status,'PUBLISHED');
});
console.log('NAXA360_FORM_STUDIO_PASS '+n);
