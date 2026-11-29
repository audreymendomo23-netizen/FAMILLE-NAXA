from pathlib import Path
import sys
root=Path(sys.argv[1])
def patch(path,old,new):
 p=root/path;s=p.read_text();assert s.count(old)==1,(path,old,s.count(old));p.write_text(s.replace(old,new))
gw='docs/cotiz/b1/gateway/index.ts'
patch(gw," if(action.startsWith('invite_link_')){", """ if(action.startsWith('b2_')){
 const fields:Record<string,string[]>={b2_turn_plan_approve:[],b2_swap_propose:["first_turn","second_turn","reason"],b2_swap_decide:["id","state"],b2_swap_approve:["id"],b2_cycle_close_request:[],b2_discrepancy_plan:["id","reason","due"],b2_discrepancy_resolve:["id","reason","observed_xaf"],b2_schedule_add:["id","due","amount_xaf"],b2_guarantor_offer:["id","member_id"],b2_guarantor_decide:["id","state"],b2_schedule_declare:["id","amount_xaf"],b2_schedule_review:["id","state"],b2_snapshot:[],b2_receipt:['id'],b2_cycle_create:['label','mode','amount_xaf','due'],b2_parts_set:['member_id','parts'],b2_cycle_open:[],b2_declare:['obligation_id','amount_xaf','method','reference'],b2_proof:['id','reason'],b2_confirm:['id','reason'],b2_contest:['id','reason'],b2_reject:['id','reason'],b2_reverse:['id','reason'],b2_reconcile:['id','observed_xaf','reason'],b2_turn_designate:['member_id','position','part_no'],b2_turn_remit:['id','reason'],b2_case_create:['kind','label','amount_xaf','due','reviewer'],b2_case_submit:['id'],b2_case_review:['id','state'],b2_case_close:['id'],b2_cycle_close:[]};
 if(!Object.hasOwn(fields,action))return reply({error:'invalid_request'},400);
 const clean:Record<string,unknown>={group_id:payload.group_id};
 if(!['b2_snapshot','b2_receipt','b2_cycle_create'].includes(action))clean.cycle_id=payload.cycle_id;
 for(const key of fields[action])if(Object.hasOwn(payload,key))clean[key]=payload[key];
 if(action==='b2_case_create'&&clean.kind==='solidarity')clean.label='Demande confidentielle';
 if(action==='b2_declare'){
 const ref=String(clean.reference||'').trim().toUpperCase();
 if(!/^[A-Z0-9 -]{4,80}$/.test(ref))return reply({error:'invalid_reference'},400);
 clean.reference_hash=await hash(ref);clean.reference_mask='••••'+ref.slice(-4);delete clean.reference;
 }
 return reply(await rpc('cz_b2_action',{p_actor:user.id,p_session:claims.session_id,p_action:action,p_payload:clean,p_request:request_id}));
 }
 if(action.startsWith('invite_link_')){""")
patch(gw,"path.startsWith('/rest/v1/rpc/cz_b1_')","(path.startsWith('/rest/v1/rpc/cz_b1_')||path==='/rest/v1/rpc/cz_b2_action')")
w='apps/web/cotiz/src/main.tsx'
patch(w,"import {KycEditor}","import {Finance} from './Finance';import {KycEditor}")
patch(w,"['groups',t('Mes tontines','My tontines')]","['finance',t('Cotisations et cycles','Contributions and cycles')],['groups',t('Mes tontines','My tontines')]")
patch(w,"{page==='home'&&","{page==='finance'&&verified&&<Finance groups={data.groups||[]} en={language==='en'} call={(a,b)=>api(a,b,token)}/>}\n{page==='home'&&")
a='apps/android/cotiz/src/main/java/cm/naxa/cotiz/MainActivity.kt'
patch(a,'"Liens invitation","Communautés"','"Liens invitation","Finance","Communautés"')
patch(a,' when(page){',' when(page){\n "Finance"->FinanceWorkspace(me?.optJSONArray("groups"),en,{act,b,cb->val s=token;run{val r=api.call(act,b,s);runOnUiThread{busy=false;if(token==s)cb(r)}}})')
# Reuse the real B1 Auth/Chromium harness and append isolated B2 scenarios.
p=root/'qualification/local-live.cjs';s=p.read_text();tail="\n }catch(e){console.error(String(e));process.exitCode=1}finally"
assert s.count(tail)==1 and 'result.length!==20' in s
extra=Path(__file__).with_name('finance-tests.cjs').read_text()
p.write_text(s.replace(tail,'\n'+extra+tail).replace('result.length!==20','result.length!==28'))
