// Disposable PostgreSQL reference adapter; NOT a production gateway.
// Direct login under isolated, unprivileged fixture roles. No role switching.
// Real deployment still requires a verified identity-to-database authorization design.
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {randomUUID,createHash} from 'node:crypto';
const literal=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const j=v=>literal(JSON.stringify(v))+'::jsonb';
const t=v=>literal(v)+'::timestamptz';
export function connect(role){
 const child=spawn('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1'],{stdio:['pipe','pipe','pipe'],env:{...process.env,PGUSER:role}});
 const lines=createInterface({input:child.stdout});let pending=null,closed=false;
 child.stderr.resume();
 const reject=()=>{closed=true;if(pending){pending.reject(Error('REFERENCE_DATABASE_ERROR'));pending=null;}};
 child.on('error',reject);child.on('exit',reject);child.stdin.on('error',reject);
 lines.on('line',line=>{if(!pending)return;if(line===pending.marker){const p=pending;pending=null;p.resolve(p.rows);}else if(line!=='')pending.rows.push(line);});
 const query=sql=>new Promise((resolve,reject)=>{if(closed||pending)return reject(Error('DATABASE_SESSION_UNAVAILABLE'));const marker='N360_'+randomUUID();pending={resolve,reject,marker,rows:[]};child.stdin.write(sql+';\n\\echo '+marker+'\n');});
 return {query,async json(sql){const rows=await query(sql);if(rows.length!==1)throw Error('INVALID_DB_RESULT');return JSON.parse(rows[0]);},close(){child.stdin.end('\\q\n');}};
}
export async function readPublishedPolicies(db,q){
return db.json("select coalesce(json_agg(json_build_object('tenantId',v.tenant_id,'policyId',v.policy_id,'version',v.version,'type',v.policy_type,'scope',v.scope,'priority',v.priority,'validFrom',to_char((date_trunc('milliseconds',lower(v.effective))+case when lower(v.effective)>date_trunc('milliseconds',lower(v.effective)) then interval '1 millisecond' else interval '0 milliseconds' end) at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"'),'validTo',case when upper_inf(v.effective) then null else to_char((date_trunc('milliseconds',upper(v.effective))+case when upper(v.effective)>date_trunc('milliseconds',upper(v.effective)) then interval '1 millisecond' else interval '0 milliseconds' end) at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"') end,'status','published','payload',v.payload)),'[]'::json) from naxa360_ref.policy_version v join naxa360_ref.publication p using(tenant_id,policy_id,version) where v.tenant_id="+literal(q.tenantId)+" and v.policy_type="+literal(q.type)+" and p.effective @> "+t(q.asOf));
}
export function createReferenceRepository({roles,projectedFacts=false}){
 const unavailable=()=>{throw Error('TRANSACTION_REQUIRED')};
 return {membership:unavailable,policies:unavailable,facts:unavailable,recordOnce:unavailable,
 async withTransaction({actorId,tenantId},fn){
  const role=Object.hasOwn(roles,actorId)?roles[actorId]:null;
  if(typeof role!=='string'||!/^n360_[a-z0-9_]+$/.test(role))throw Error('INVALID_REFERENCE_ROLE');
  const db=connect(role);try{
   // Actor/tenant lock acquired before transaction snapshot, so simultaneous retries see prior commit.
   await db.query("set statement_timeout='15s'");
   await db.query("set lock_timeout='10s'");
   await db.query('select pg_advisory_lock(hashtextextended('+literal(JSON.stringify([role,tenantId]))+',0))');
   await db.query('begin isolation level serializable');
   const scopeWhere=q=>'tenant_id='+literal(q.tenantId)+' and subject_id='+literal(q.subjectId)+' and scope='+j(q.scope)+' and policy_type='+literal(q.type)+' and as_of='+t(q.asOf);
   const lookup=async({requestId,fingerprint})=>{
    const prior=await db.json("select coalesce((select json_build_object('fingerprint',fingerprint,'snapshotId',snapshot_id) from naxa360_ref.request_ledger where tenant_id="+literal(tenantId)+" and actor=current_user and request_id="+literal(requestId)+"),'null'::json)");
    return prior===null?null:prior.fingerprint===fingerprint?{status:'REPLAYED',snapshotId:prior.snapshotId}:{status:'CONFLICT'};
   };
   const tx={
    async membership(a,tenant){if(a!==actorId||tenant!==tenantId)return null;
     const row=await db.json("select json_build_object('active',naxa360_ref.can_access("+literal(tenantId)+",'read'),'grants',coalesce((select json_agg(json_build_object('subjectId',subject_id,'scope',scope,'types',json_build_array(policy_type),'capabilities',json_build_array(capability))) from naxa360_ref.subject_grant where tenant_id="+literal(tenantId)+" and db_login=current_user and (capability='preview' or naxa360_ref.can_access("+literal(tenantId)+",'calculate'))),'[]'::json))");
     return {...row,actorId,tenantId};
    },
    async policies(q){if(q.tenantId!==tenantId)throw Error('TENANT_MISMATCH');
     return readPublishedPolicies(db,q);
    },
    async facts(q,policy){if(q.tenantId!==tenantId)throw Error('TENANT_MISMATCH');
     if(projectedFacts&&['target','commission'].includes(q.type)){
      const binding=await db.json("select coalesce((select json_build_object('metric',metric,'currency',currency,'productId',product_id,'periodStart',period_start,'periodEnd',period_end,'knownAt',known_at) from naxa360_ref.projection_binding where tenant_id="+literal(tenantId)+" and subject_id="+literal(q.subjectId)+" and scope="+j(q.scope)+" and policy_id="+literal(policy.policyId)+" and policy_version="+Number(policy.version)+" and policy_type="+literal(q.type)+" and as_of="+t(q.asOf)+"),'null'::json)");
      if(!binding)return null;
      const p=await db.json("select naxa360_ref.project_sales("+[literal(tenantId),literal(binding.productId),literal(q.subjectId),literal(binding.currency),t(binding.periodStart),t(binding.periodEnd),t(q.asOf),t(binding.knownAt)].join(',')+")");
      if(p.status==='DATA_UNAVAILABLE')return null;
      if(p.status!=='OK'||p.tenantId!==tenantId||p.commercialId!==q.subjectId||p.productId!==binding.productId||p.currency!==binding.currency||!Array.isArray(p.eventRefs)||!p.coverageId)throw Error('INVALID_PROJECTION');
      const safe=v=>{if(typeof v!=='string'||!/^\d+$/.test(v)||BigInt(v)>BigInt(Number.MAX_SAFE_INTEGER))throw Error('PROJECTION_OVERFLOW');return Number(v);};
      const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
      const factIds=['coverage:'+digest([tenantId,p.coverageId]),...p.eventRefs.map(ref=>'event:'+digest([tenantId,ref]))];
      const input=q.type==='target'?{actual:safe(binding.metric==='net_count'?p.netCount:p.netMinor)}:{eligibleMinor:safe(p.netMinor),currency:p.currency};
      return {...q,factIds,input};
     }
     const row=await db.json("select coalesce((select json_build_object('factIds',fact_ids,'input',input) from naxa360_ref.reference_fact where "+scopeWhere(q)+"),'null'::json)");return row===null?null:{...q,...row};},
    lookupRecord:lookup,
    async recordOnce(args){if(args.tenantId!==tenantId||args.actorId!==actorId)return {status:'FORBIDDEN'};
     const e=args.envelope,c=e.calculation;
     const allowed=await db.json("select to_json(naxa360_ref.can_access("+literal(tenantId)+",'calculate') and exists(select 1 from naxa360_ref.subject_grant where tenant_id="+literal(tenantId)+" and db_login=current_user and subject_id="+literal(e.subjectId)+" and scope="+j(e.scope)+" and policy_type="+literal(c.policy.type)+" and capability='record'))");
     if(!allowed)return {status:'FORBIDDEN'};
     const prior=await lookup(args);if(prior)return prior;
     const snapshotId=randomUUID();
     await db.query("insert into naxa360_ref.calculation_snapshot(tenant_id,snapshot_id,policy_id,version,as_of,engine_version,input_facts,result,subject_id,scope,policy_type) values("+[literal(tenantId),literal(snapshotId),literal(c.policyId),Number(c.policyVersion),t(c.asOf),literal(c.engineVersion),j(e.factIds),j({subjectId:e.subjectId,scope:e.scope,calculation:c}),literal(e.subjectId),j(e.scope),literal(c.policy.type)].join(',')+")");
     await db.query("insert into naxa360_ref.request_ledger(tenant_id,request_id,fingerprint,snapshot_id) values("+[literal(tenantId),literal(args.requestId),literal(args.fingerprint),literal(snapshotId)].join(',')+")");
     return {status:'CREATED',snapshotId};
    }
   };
   const response=await fn(tx);await db.query(response.status>=400?'rollback':'commit');return response;
  }finally{db.close();}
 }};
}
