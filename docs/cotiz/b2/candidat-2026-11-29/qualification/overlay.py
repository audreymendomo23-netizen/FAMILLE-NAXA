from pathlib import Path
import sys
root=Path(sys.argv[1])
def patch(path,old,new):
 p=root/path;s=p.read_text();assert s.count(old)==1,(path,old,s.count(old));p.write_text(s.replace(old,new))
gw='docs/cotiz/b1/gateway/index.ts'
statement=Path(__file__).parent.parent.joinpath('statement-import.ts').read_text()
patch(gw,"// Candidate Edge gateway.",statement+'\n// Candidate Edge gateway.')
patch(gw," if(action.startsWith('invite_link_')){", """ if(['b2_evidence_upload','b2_evidence_download','b2_evidence_download_json','b2_private_document_upload','b2_private_document_download'].includes(action)){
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
 const txt=raw.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/\\u00a0/g,' ').toLowerCase().replace(/\\s+/g,' ').trim();
 let amountText='',ref='',payer='',merchant='',date='',direction='';
 if(channel==='orange_money'){
 const debit=txt.match(/paiement de (.+?) reussi par ([0-9]{8,15})\\s+[^.]*[.]?\\s*id transaction:\\s*([a-z0-9.]+),\\s*montant:\\s*([0-9][0-9 .,]*)\\s*fcfa/);
 const credit=txt.match(/payment de ([0-9]{8,15})\\s+.+?\\s+par ([0-9]{8,15})\\s+.+?\\s+reussi[.]?\\s+informations detaillees:\\s*id transaction:\\s*([a-z0-9.]+),\\s*montant transaction:\\s*([0-9][0-9 .,]*)\\s*fcfa/);
 if(debit){direction='debit';payer=debit[2];ref=debit[3];amountText=debit[4]}else if(credit){direction='credit';merchant=credit[1];payer=credit[2];ref=credit[3];amountText=credit[4]}
 }else{
 const debit=txt.match(/(?:votre paiement|your payment) de? ?([0-9][0-9 .,]*)\\s*(?:xaf|fcfa)\\s+(?:a|to)\\s+.+?\\(([0-9]{8,15})\\)\\s+(?:a ete finalise a|was (?:successfully )?completed at|was successful at)\\s+(\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2})/);
 const credit=txt.match(/(?:vous avez recu|you have received) ([0-9][0-9 .,]*)\\s*(?:xaf|fcfa)\\s+(?:de|from)\\s+.+?\\(([0-9]{8,15})\\)\\s+(?:sur votre compte mobile money|to your mobile money account)\\s+(?:a|at)\\s+(\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2})/);
 const tx=txt.match(/(?:identifiant de transaction financiere|financial transaction id)\\s*:\\s*([a-z0-9-]+)/);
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
 const rows=[];for(const x of entries){if(!x||typeof x!=='object'||!uuid.test(String(x.id||''))||!/^\\d{1,10}$/.test(String(x.observed_xaf??'').trim())||!Number.isSafeInteger(Number(x.observed_xaf))||Number(x.observed_xaf)<0||Number(x.observed_xaf)>1000000000||!/^\\d{4}-\\d{2}-\\d{2}$/.test(String(x.statement_date||''))||String(x.proof_note||'').trim().length<3||String(x.proof_note||'').length>250)return reply({error:'invalid_statement'},400);const ref=String(x.reference||'').trim().toUpperCase();if(!/^[A-Z0-9 .-]{4,80}$/.test(ref))return reply({error:'invalid_statement'},400);rows.push({id:x.id,observed_xaf:Number(x.observed_xaf),statement_date:x.statement_date,proof_note:String(x.proof_note).trim(),reference_hash:await hash(ref)})}clean.entries=rows.sort((a,b)=>a.id.localeCompare(b.id));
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
 if(action.startsWith('invite_link_')){""")
patch(gw,"path.startsWith('/rest/v1/rpc/cz_b1_')","(path.startsWith('/rest/v1/rpc/cz_b1_')||path.startsWith('/rest/v1/rpc/cz_b2_'))")
patch(gw,"action!=='kyc_upload'&&raw.length>32768","!['kyc_upload','b2_evidence_upload','b2_private_document_upload'].includes(action)&&raw.length>(action==='b2_statement_preview'?360000:action==='b2_statement_import'?100000:32768)")
w='apps/web/cotiz/src/main.tsx'
patch(w,"import {KycEditor}","import {Finance} from './Finance';import {KycEditor}")
patch(w,"['groups',t('Mes tontines','My tontines')]","['finance',t('Cotisations et cycles','Contributions and cycles')],['groups',t('Mes tontines','My tontines')]")
patch(w,"{page==='home'&&","{page==='finance'&&verified&&<Finance groups={data.groups||[]} en={language==='en'} call={(a,b)=>api(a,b,token)}/>}\n{page==='home'&&")
# Draw opens the secure, independently authenticated mobile candidate only when a reviewed HTTPS endpoint is configured.
gradle='apps/android/cotiz/build.gradle.kts'
manifest='apps/android/cotiz/src/main/AndroidManifest.xml'
patch(manifest,'<application android:label=', '<uses-permission android:name="android.permission.READ_SMS"/><application android:label=')
patch(gradle,'plugins {','import java.net.URI\nimport groovy.json.JsonOutput\nplugins {')
patch(gradle,'val terms=providers.gradleProperty("cotizTermsVersion")','val drawUrl=providers.gradleProperty("cotizDrawUrl").orElse("").get(); require(drawUrl.isEmpty() || runCatching { val u=URI(drawUrl); u.scheme=="https" && u.host!=null && u.userInfo==null && u.query==null && u.fragment==null }.getOrDefault(false)); buildConfigField("String","COTIZ_DRAW_URL",JsonOutput.toJson(drawUrl)); val terms=providers.gradleProperty("cotizTermsVersion")')
a='apps/android/cotiz/src/main/java/cm/naxa/cotiz/MainActivity.kt'
patch(a,'if(verified)routes.addAll(listOf("Tontines"','if(verified)routes.addAll(listOf("Finance","Tontines"')
patch(a,' when(page){',' when(page){\n "Finance"->if(verified)FinanceWorkspace(me?.optJSONArray("groups"),en,{act,b,cb->val s=token;run{val r=api.call(act,b,s);runOnUiThread{busy=false;if(token==s)cb(r)}}})')
# Business extension of the scoped draft outbox; no other finance action may be queued.
patch('apps/web/cotiz/src/offline.ts',"else throw Error('scope')}","else if(action==='b2_declare_grouped'){const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;const a=p.allocations;if(!uuid.test(group)||p.group_id!==group||!uuid.test(String(p.cycle_id||''))||!Array.isArray(a)||a.length<2||a.length>100||a.some(x=>!x||!uuid.test(String(x.obligation_id||''))||!Number.isSafeInteger(x.amount_xaf)||x.amount_xaf<=0)||new Set(a.map(x=>x.obligation_id)).size!==a.length||!Number.isSafeInteger(p.amount_xaf)||Number(p.amount_xaf)>1000000000||a.reduce((n,x)=>n+x.amount_xaf,0)!==p.amount_xaf||!['cash','mtn_momo','orange_money','bank'].includes(String(p.method))||!/^[A-Z0-9 .-]{4,80}$/.test(String(p.reference||'').trim().toUpperCase())||Object.keys(p).some(x=>!['group_id','cycle_id','allocations','amount_xaf','method','reference'].includes(x)))throw Error('scope')}else throw Error('scope')}")
patch(w,"call={(a,b)=>api(a,b,token)}/>}","call={async(a,b)=>{if(a==='b2_declare_grouped'&&!navigator.onLine){const id=await saveDraft(p.id,deviceId(),String(b.group_id),a,b);return {state:'queued',id}}return api(a,b,token)}}/>}")
draft='apps/android/cotiz/src/main/java/cm/naxa/cotiz/DraftSync.kt'
patch(draft,'private fun allowed(member:String,device:String,group:String?,action:String,p:JSONObject)=DraftPolicy.accepts','''private fun allowed(member:String,device:String,group:String?,action:String,p:JSONObject):Boolean {
 if(action=="b2_declare_grouped")return runCatching{
  val uuid=Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");val scope=Regex("[A-Za-z0-9_-]{1,100}")
  require(scope.matches(member)&&scope.matches(device)&&group!=null&&uuid.matches(group)&&p.optString("group_id")==group&&uuid.matches(p.optString("cycle_id")))
  require(p.keys().asSequence().all{it in listOf("group_id","cycle_id","allocations","amount_xaf","method","reference")})
  require(p.optString("method") in listOf("cash","mtn_momo","orange_money","bank")&&Regex("[A-Z0-9 .-]{4,80}").matches(p.optString("reference").trim().uppercase()))
  val a=p.getJSONArray("allocations");require(a.length() in 2..100);val ids=mutableSetOf<String>();var total=0L
  for(i in 0 until a.length()){val x=a.getJSONObject(i);val id=x.getString("obligation_id");val n=x.opt("amount_xaf");require(uuid.matches(id)&&ids.add(id)&&n is Number&&n.toLong() in 1..1000000000L&&n.toDouble()==n.toLong().toDouble());total+=n.toLong()}
  val n=p.opt("amount_xaf");require(n is Number&&n.toDouble()==total.toDouble()&&total in 1..1000000000L);true
 }.getOrDefault(false)
 return DraftPolicy.accepts''')
patch(draft,'p.optJSONObject("dossier")!=null)\n suspend fun enqueue','p.optJSONObject("dossier")!=null)\n }\n suspend fun enqueue')
patch(a,'FinanceWorkspace(me?.optJSONArray("groups"),en,{act,b,cb->val s=token;run{val r=api.call(act,b,s);runOnUiThread{busy=false;if(token==s)cb(r)}}})','FinanceWorkspace(me?.optJSONArray("groups"),en,{act,b,cb->val s=token;if(act=="b2_declare_grouped"&&getSystemService(android.net.ConnectivityManager::class.java)?.activeNetwork==null){val member=me?.optJSONObject("profile")?.optString("id")?: "";scope.launch{try{val id=withContext(Dispatchers.IO){drafts.enqueue(member,security.device,b.optString("group_id"),act,b)};if(token==s)cb(JSONObject().put("state","queued").put("id",id))}catch(e:Exception){error="Brouillon refusé / Draft refused"}}}else run{val r=api.call(act,b,s);runOnUiThread{busy=false;if(token==s)cb(r)}}})')
# Reuse the real B1 Auth/Chromium harness and append isolated B2 scenarios.
p=root/'qualification/local-live.cjs';s=p.read_text();tail="\n }catch(e){console.error(String(e));process.exitCode=1}finally"
assert s.count(tail)==1 and 'result.length!==20' in s
extra=Path(__file__).with_name('finance-tests.cjs').read_text()
import os
if os.environ.get('COTIZ_DRAW_ONLY')=='1':
    setup=extra[:extra.index(" await check('B2_02_")]
    helpers=extra[extra.index("async function collectiveFixture("):extra.index(" await check('B2_34_")]
    draw=extra[extra.index(" await check('B2_46_"):extra.index(" await check('B2_50_")]
    extra=setup+'\n'+helpers+'\n'+draw
import re,json
# Guard exact registered IDs, not a stale hand-maintained total; fail on duplicates or absent scenarios.
# B1-only KYC E21 (dynamic ID) and form E22 require their dedicated fixture.
# The B2 lab retains all original E01-E20 checks; never silently drop a baseline check.
conditional="if(process.env.COTIZ_B1_KYC_FIXTURE_FILE)await check('E22_BROWSER_GROUP_FORM_LOCAL_DRAFT_AND_SYNC'"
assert s.count(conditional)==1, 'B1-only E22 fixture guard changed'
assert s.count("if(process.env.COTIZ_B1_KYC_FIXTURE_FILE){const test=require('./kyc-live.cjs');await check(test.id,")==1, 'B1-only E21 fixture guard changed'
all_ids=re.findall(r"await check\('([^']+)'",s)
assert all_ids.count('E22_BROWSER_GROUP_FORM_LOCAL_DRAFT_AND_SYNC')==1
ids=[x for x in all_ids if x!='E22_BROWSER_GROUP_FORM_LOCAL_DRAFT_AND_SYNC']
assert len(ids)==20 and [x[:3] for x in ids]==[f'E{i:02}' for i in range(1,21)], ids
b2ids=re.findall(r"await check\('([^']+)'",extra)
assert len(set(ids+b2ids))==len(ids+b2ids)
assert b2ids and all(x.startswith('B2_') for x in b2ids)
expected=json.dumps(ids+b2ids)
if os.environ.get('COTIZ_BULK24')=='1':
    old="result.push({id,status:'FAIL',error:String(e)});throw e"
    assert s.count(old)==1
    s=s.replace(old,"result.push({id,status:'FAIL',error:String(e)});if(!id.startsWith('B2_'))throw e")
guard='(result.length!=='+str(len(ids+b2ids))+'||new Set(result.map(x=>x.id)).size!==result.length||!'+expected+'.every(id=>result.some(x=>x.id===id)))'
baseline_guard='(process.env.COTIZ_B1_KYC_FIXTURE_FILE?result.length!==22:result.length!==20)'
assert s.count(baseline_guard)==1
p.write_text(s.replace(tail,'\n'+extra+tail).replace(baseline_guard,'(!!process.env.COTIZ_B1_KYC_FIXTURE_FILE||'+guard+')'))
