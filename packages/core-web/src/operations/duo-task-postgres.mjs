import {openDuoTaskLab,runDuoTaskCycle} from './duo-workspace-task-lab.mjs';
import {resolveIdentity} from './duo-identity-postgres.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const schema='duo_tasks_candidate.',where='app_id=$1 AND organization_id=$2 AND site_id=$3';
const roleOrder={'naxa-hotel':['manager','housekeeping','governor','maintenance','accountant'],campus237:['director','academic_supervisor','teacher','admissions','librarian']};
const deny=reason=>({status:'rejected',reason});
const empty=()=>({tasks:[],events:[],reminders:[],briefings:[]});
const validScope=s=>Object.hasOwn(roleOrder,s?.appId)&&uuid(s.organizationId)&&uuid(s.siteId);
const permission=s=>s.appId==='naxa-hotel'?'hotel.tasks.read':'campus.tasks.read';
const scopeKey=s=>[s.appId,s.organizationId,s.siteId];
const setScope=(db,k)=>db.query("SELECT set_config('duo.tasks.app',$1,true),set_config('duo.tasks.org',$2,true),set_config('duo.tasks.site',$3,true)",k);
// Reuses the existing qualified engine. PostgreSQL is the only durable ledger.
// Bounded per-site snapshots are an initial industrial candidate, not the final high-volume storage model.
export function createDuoTaskPostgres({pool,authorize,clock=Date.now}={}){
 authorize??=(db,a)=>resolveIdentity(db,a.claims,{...a.scope,action:permission(a.scope)},clock());
 if(typeof pool?.connect!=='function'||typeof authorize!=='function')throw Error('TASK_CONFIGURATION');
 const transact=async(a,operation,write=false,page=null)=>{
  const s=a?.scope;if(!validScope(s)||!uuid(a?.session?.userId)||!uuid(a?.session?.deviceId)||a.session.expiresAt<=clock())return deny('SESSION');
  const k=scopeKey(s);
  for(let attempt=0;attempt<3;attempt++){
   const db=await pool.connect();let lab,begun=false,broken=false;
   try{
    await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');begun=true;
    const auth=await authorize(db,a),role=roleOrder[s.appId].find(r=>auth?.roles?.includes(r)&&a.eligible?.get(permission(s))?.roles?.includes(r));
    if(!role||auth.userId!==a.session.userId||auth.deviceId!==a.session.deviceId||!Number.isSafeInteger(auth.expiresAt)||auth.expiresAt<=clock()){await db.query('ROLLBACK');begun=false;return deny('SESSION')}
    await db.query('SET LOCAL ROLE duo_tasks_runtime');await setScope(db,k);
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['duo-tasks:'+JSON.stringify(k)]);
    let row,initial;
    if(page){
     const leadKinds=role==='manager'||role==='director'?null:role==='academic_supervisor'?['lesson_recovery']:[];
     const args=[...k,page.cursor??'00000000-0000-0000-0000-000000000000',auth.userId,leadKinds,page.limit+1];
     const selected=page.taskId?(await db.query('SELECT id::text,record FROM '+schema+"task_index WHERE "+where+" AND state<>'completed' AND id=$4::uuid AND ($6::text[] IS NULL OR kind=ANY($6::text[]) OR assignee_id=$5::uuid)",[...k,page.taskId,auth.userId,leadKinds])).rows:(await db.query('SELECT id::text,record FROM '+schema+"task_index WHERE "+where+" AND state<>'completed' AND id>$4::uuid AND ($6::text[] IS NULL OR kind=ANY($6::text[]) OR assignee_id=$5::uuid) ORDER BY id LIMIT $7",args)).rows;
     page.next=selected.length>page.limit?selected[page.limit-1].id:null;
     initial={...empty(),tasks:selected.slice(0,page.limit).map(x=>x.record)};
    }else{
     row=(await db.query('SELECT revision::text AS revision,snapshot FROM '+schema+'ledgers WHERE '+where,k)).rows[0];
     initial=row?.snapshot??empty();
    }
    if(Object.keys(initial).sort().join(',')!=='briefings,events,reminders,tasks'||Object.values(initial).some(rows=>!Array.isArray(rows)||rows.length>10000||rows.some(x=>x.app!==k[0]||x.org!==k[1]||x.site!==k[2])))throw Error('SNAPSHOT_SCOPE');
    const refs=(await db.query('SELECT kind,id::text,body FROM '+schema+'references WHERE '+where+' LIMIT 10001',k)).rows;if(refs.length>10000)throw Error('REFERENCE_LIMIT');
    const by=new Map(refs.map(x=>[x.kind+':'+x.id,x.body]));
    lab=openDuoTaskLab({filename:':memory:',initialSnapshot:initial,clock,resolveSource:(s,id)=>by.get('source:'+id),resolveStaff:(s,id)=>by.get('staff:'+id),resolveCompletion:(s,id)=>by.get('evidence:'+id)});
    const ctx={scope:s,actor:{...s,id:auth.userId,role,verified:true}};
    const result=await operation(lab,ctx,refs);
    if(result?.status==='rejected'){await db.query('ROLLBACK');begun=false;return result}
    if(write){
     const snapshot=lab.exportSnapshot();if(Object.values(snapshot).some(rows=>rows.length>10000)||Buffer.byteLength(JSON.stringify(snapshot))>16000000)throw Error('SNAPSHOT_LIMIT');
     if(row){const q=await db.query('UPDATE '+schema+'ledgers SET snapshot=$4::jsonb,revision=revision+1 WHERE '+where+' AND revision=$5',[...k,JSON.stringify(snapshot),row.revision]);if(q.rowCount!==1)throw Error('STALE_LEDGER')}
     else await db.query('INSERT INTO '+schema+'ledgers(app_id,organization_id,site_id,snapshot) VALUES($1,$2,$3,$4::jsonb)',[...k,JSON.stringify(snapshot)]);
     const previous=new Map(initial.tasks.map(x=>[x.id,x.body]));
     for(const record of snapshot.tasks){if(previous.get(record.id)===record.body)continue;const t=JSON.parse(record.body);
      await db.query('INSERT INTO '+schema+'task_index(app_id,organization_id,site_id,id,kind,state,assignee_id,version,due_at,record) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb) ON CONFLICT(app_id,organization_id,site_id,id) DO UPDATE SET kind=EXCLUDED.kind,state=EXCLUDED.state,assignee_id=EXCLUDED.assignee_id,version=EXCLUDED.version,due_at=EXCLUDED.due_at,record=EXCLUDED.record',[...k,t.id,t.kind,t.state,t.assigneeId,t.version,t.dueAt,JSON.stringify(record)]);
     }

    }
    if(clock()>=Math.min(auth.expiresAt,a.session.expiresAt))throw Error('SESSION_EXPIRED');
    await db.query('COMMIT');begun=false;return result;
   }catch(e){if(begun)try{await db.query('ROLLBACK')}catch{broken=true;db.release(e)}if(!['40001','40P01','23505'].includes(e.code)||attempt===2)throw e}
   finally{lab?.close();if(!broken)db.release()}
  }
  return deny('RETRY');
 };
 const refsOf=(refs,kind)=>refs.filter(x=>x.kind===kind).map(x=>x.id);
 return {
  dashboard:a=>transact(a,(lab,ctx)=>({...lab.dashboard(ctx),scope:{...ctx.scope}})),
  list:a=>transact(a,(lab,ctx,refs)=>({...lab.actionOptions({...ctx,staffRefs:refsOf(refs,'staff'),evidenceRefs:refsOf(refs,'evidence')}),scope:{...ctx.scope}})),
  listPage:async(a,{limit=50,cursor=null}={})=>{
   if(!Number.isSafeInteger(limit)||limit<1||limit>100||cursor!==null&&!uuid(cursor))return deny('PAGE');
   const page={limit,cursor,next:null};
   return transact(a,(lab,ctx,refs)=>({...lab.actionOptions({...ctx,staffRefs:refsOf(refs,'staff'),evidenceRefs:refsOf(refs,'evidence')}),scope:{...ctx.scope},nextCursor:page.next}),false,page);
  },
  getActionRow:async(a,taskId)=>{
   if(!uuid(taskId))return deny('REFERENCE');
   return transact(a,(lab,ctx,refs)=>({...lab.actionOptions({...ctx,staffRefs:refsOf(refs,'staff'),evidenceRefs:refsOf(refs,'evidence')}),scope:{...ctx.scope}}),false,{limit:1,taskId});
  },
  execute:(a,{taskId,eventId,action,expectedVersion,referenceId})=>transact(a,(lab,ctx)=>lab.transition({...ctx,taskId,event:{id:eventId,action,expectedVersion,...(action==='assign'?{assigneeId:referenceId}:action==='complete'?{evidenceId:referenceId}:{})}}),true),
  // Scheduler only: durable handoff to caller after commit. No external I/O in the transaction.
  cycle:async(a,{businessDate,slot,enqueueNotice})=>{
   if(typeof enqueueNotice!=='function')return deny('PORT');
   const r=await transact(a,async(lab,ctx,refs)=>{const result=await runDuoTaskCycle({lab,...ctx,businessDate,slot,listSources:()=>refsOf(refs,'source'),enqueueNotice:async n=>({status:'queued',dedupeKey:n.dedupeKey})});return {...result,notices:lab.pendingReminders(ctx).notices??[]}},true);
   if(!r.notices)return r;const {notices,...rest}=r;let handedOff=0,review=0;
   for(const n of notices){try{const x=await enqueueNotice({...a.scope,...n});if(x?.dedupeKey===n.dedupeKey&&['queued','pending','accepted'].includes(x.status))handedOff++;else review++}catch{review++}}
   return {...rest,handedOff,review,status:rest.status==='committed'&&!review?'committed':'review_required',deliveryConfirmed:false};
  }
 };
}
