 let b2cycle,b2ob,b2decl,b2group,b2controller,b2member,b2memberId,b2controllerId;
 await check('B2_01_SCOPE_CYCLE_PARTS_FROZEN',async()=>{
 // B1 owns suffixes 101–108; B2 must never reuse an existing fixture identity.
 const reservedB2Phones=['+237000000208','+237000000209'];
 const collision=await db.query('select count(*)::int as n from public.cz_b1_profiles where phone=any($1::text[])',[reservedB2Phones]);
 assert.equal(collision.rows[0].n,0,'B2 fixture identities must be unused before registration');
 const a=await reg('208'),b=await reg('209');b2member=a.access_token;b2controller=b.access_token;b2memberId=jwt(b2member).sub;b2controllerId=jwt(b2controller).sub;
 await db.query('update public.cz_b1_profiles set verified=true,phone_verified=true where id=any($1::uuid[])',[[b2memberId,b2controllerId]]);
 b2group=(await ok('group_draft',{...dossier,name:'B2 Fixture',capacity_max:4,capacity_target:3},uiToken)).id;
 await ok('group_submit',{group_id:b2group},uiToken);await db.query("update public.cz_b1_agents set role='groups' where id=$1",[agId]);
 for(const state of ['completeness','analysis','approved'])await ok('group_review',{group_id:b2group,state,reason:'fixture'},adminToken);
 await ok('group_activate',{group_id:b2group},uiToken);
 for(const [id,t] of [[b2memberId,b2member],[b2controllerId,b2controller]]){const i=await ok('invite',{group_id:b2group,target:id},uiToken);await ok('invite_accept',{id:i.id,version:1,accept_rules:true},t)}
 const m=await ok('mandate_offer',{group_id:b2group,target:b2controllerId,role:'controller'},uiToken);await ok('mandate_accept',{id:m.id,accept:true},b2controller);
 const g={group_id:b2group};assert.notEqual((await gateway('b2_snapshot',g,v.access_token)).status,200);
 b2cycle=(await ok('b2_cycle_create',{...g,label:'Fixture B2 cycle',mode:'fixed',amount_xaf:1000,due:'2027-01-01'},uiToken)).id;
 const c={...g,cycle_id:b2cycle};await ok('b2_parts_set',{...c,member_id:b2memberId,parts:2},uiToken);assert.notEqual((await gateway('b2_cycle_open',c,uiToken)).status,200);await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken);assert.notEqual((await gateway('b2_turn_plan_approve',c,b2controller)).status,200);await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:2,position:2},uiToken);await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 assert.notEqual((await gateway('b2_parts_set',{...c,member_id:b2memberId,parts:3},uiToken)).status,200);
 const snap=await ok('b2_snapshot',g,b2member);assert.equal(snap.obligations.length,2);assert.equal(snap.obligations[0].amount_xaf,1000);b2ob=snap.obligations[0].id;
 });
 const bp=()=>({group_id:b2group,cycle_id:b2cycle});
 await check('B2_02_PARTIAL_DECLARATION_RECEIPT_IDEMPOTENCY',async()=>{
 const req=crypto.randomUUID(),payload={...bp(),obligation_id:b2ob,amount_xaf:400,method:'mtn_momo',reference:'FIXTURE-001'};
 const d=await ok('b2_declare',payload,b2member,req);b2decl=d.id;assert.deepEqual(await ok('b2_declare',payload,b2member,req),d);
 assert.notEqual((await gateway('b2_declare',{...payload,amount_xaf:700},b2member)).status,200);
 assert.notEqual((await gateway('b2_declare',payload,b2member)).status,200);
 const r=await ok('b2_receipt',{group_id:b2group,id:b2decl},b2member);assert.equal(r.state,'declared');assert.equal(r.custody,false);assert(!JSON.stringify(r).includes('FIXTURE-001'));
 assert.notEqual((await gateway('b2_confirm',{...bp(),id:b2decl,reason:'fixture'},uiToken)).status,200);
 await ok('b2_proof',{...bp(),id:b2decl,reason:'synthetic external proof note'},b2member);
 assert.notEqual((await gateway('b2_confirm',{...bp(),id:b2decl,reason:'fixture'},b2member)).status,200);
 await ok('b2_confirm',{...bp(),id:b2decl,reason:'fixture checked'},uiToken);
 const s=await ok('b2_snapshot',{group_id:b2group},b2member);assert.equal(Number(s.obligations.find(x=>x.id===b2ob).confirmed_xaf),400);assert.equal(s.ledger.length,0);
 });
 await check('B2_03_LEDGER_RECONCILIATION_AND_CLOSURE',async()=>{
 const x={...bp(),id:b2decl,reason:'external record fixture',observed_xaf:400};assert.notEqual((await gateway('b2_reconcile',x,uiToken)).status,200);
 await ok('b2_reconcile',x,b2controller);assert.notEqual((await gateway('b2_reconcile',x,b2controller)).status,200);
 await ok('b2_reverse',{...bp(),id:b2decl,reason:'fixture correction'},b2controller);
 const r=await ok('b2_receipt',{group_id:b2group,id:b2decl},b2member);assert.equal(r.state,'reversed');assert.equal(r.corrections.length,2);assert.equal(r.corrections[0].amount_xaf,r.corrections[1].amount_xaf);
 assert.notEqual((await gateway('b2_cycle_close',bp(),b2controller)).status,200);
 });
 await check('B2_04_TURNS_AND_PRIVATE_DOSSIERS_LOCKS',async()=>{
 const t=(await ok('b2_snapshot',{group_id:b2group},b2member)).turns.find(x=>x.cycle_id===b2cycle&&x.position===1);assert.notEqual((await gateway('b2_turn_remit',{...bp(),id:t.id,reason:'fixture'},b2member)).status,200);
 await ok('b2_turn_remit',{...bp(),id:t.id,reason:'external handover fixture'},b2controller);
 for(const kind of ['goal','loan']){const c=await ok('b2_case_create',{...bp(),kind,label:'Fixture only',amount_xaf:500,due:'2027-02-01',reviewer:b2controllerId},b2member);await ok('b2_case_submit',{...bp(),id:c.id},b2member);assert(!(await ok('b2_snapshot',{group_id:b2group},uiToken)).cases.some(x=>x.id===c.id));await ok('b2_case_review',{...bp(),id:c.id,state:'recorded'},b2controller);await ok('b2_case_close',{...bp(),id:c.id},b2member)}
 const locked=await ok('b2_cycle_create',{group_id:b2group,label:'Draw locked',mode:'random',amount_xaf:1000,due:'2027-01-01'},uiToken);await ok('b2_parts_set',{group_id:b2group,cycle_id:locked.id,member_id:b2memberId,parts:1},uiToken);assert.notEqual((await gateway('b2_cycle_open',{group_id:b2group,cycle_id:locked.id},uiToken)).status,200);
 });
 await check('B2_05_BROWSER_FINANCE_AND_DIRECT_ACCESS_DENIAL',async()=>{
 // Reload authoritative group membership before selecting the newly created fixture.
 await page.getByRole('button',{name:'Déconnexion',exact:true}).click();await page.getByRole('heading',{name:'Connexion',exact:true}).waitFor();await page.locator('input[name=phone]').first().fill(phone);await page.locator('input[name=password]').fill(fixturePassword);const financeLogin=page.waitForResponse(r=>r.url().includes(':4443/')&&r.request().method()==='POST'&&r.request().postDataJSON().action==='login');await page.getByRole('button',{name:'Continuer',exact:true}).click();const financeSession=await financeLogin;assert.equal(financeSession.status(),200);uiToken=(await financeSession.json()).access_token;await page.getByRole('button',{name:'Cotisations et cycles',exact:true}).waitFor();
 await page.getByRole('button',{name:'Cotisations et cycles',exact:true}).click();await page.getByRole('heading',{name:'Cotisations et cycles',exact:true}).waitFor();await page.getByTestId('cotiz-finance-group').selectOption({label:'B2 Fixture'});const cycleSelect=page.getByTestId('cotiz-finance-cycle');await cycleSelect.selectOption(b2cycle);assert.equal(await cycleSelect.inputValue(),b2cycle);assert.match(await cycleSelect.locator('option:checked').textContent(),/Fixture B2 cycle/);
 const r=await fetch(apiUrl+'/rest/v1/cz_b2_declarations?select=*',{headers:{apikey:process.env.ANON_KEY,Authorization:'Bearer '+b2member}});assert(!r.ok);
 const acl=await db.query("select tablename, rowsecurity from pg_tables where schemaname='public' and left(tablename,6)='cz_b2_' order by tablename");const expectedTables=["cz_b2_case_events","cz_b2_case_schedule","cz_b2_cases","cz_b2_cash_counts","cz_b2_cash_movements","cz_b2_cash_periods","cz_b2_cash_responsibility","cz_b2_cashboxes","cz_b2_closure_reports","cz_b2_conditional_reports","cz_b2_cycles","cz_b2_declarations","cz_b2_discrepancy_events","cz_b2_evidence","cz_b2_goal_partners","cz_b2_goal_withdrawals","cz_b2_guarantors","cz_b2_holiday_calendars","cz_b2_ledger","cz_b2_obligations","cz_b2_parts","cz_b2_payment_batches","cz_b2_private_documents","cz_b2_reconciliation","cz_b2_reminder_reads","cz_b2_restitutions","cz_b2_turn_incidents","cz_b2_turn_swaps","cz_b2_turns"];assert.deepEqual(acl.rows.map(x=>x.tablename).sort(),expectedTables);assert(acl.rows.every(x=>x.rowsecurity===true),'RLS required on every B2 table');
 });
 await check('B2_06_DISCREPANCY_PLAN_AND_RESOLUTION',async()=>{
 const d=await ok('b2_declare',{...bp(),obligation_id:b2ob,amount_xaf:500,method:'cash',reference:'FIXTURE-DIFF-001'},b2member);await ok('b2_proof',{...bp(),id:d.id,reason:'fixture'},b2member);await ok('b2_confirm',{...bp(),id:d.id,reason:'fixture'},uiToken);
 await ok('b2_reconcile',{...bp(),id:d.id,reason:'fixture mismatch',observed_xaf:450},b2controller);
 const snap=await ok('b2_snapshot',{group_id:b2group},uiToken),r=snap.reconciliation.find(x=>x.declaration_id===d.id);assert.equal(r.state,'difference');
 const q={...bp(),id:r.id,reason:'fixture plan',due:'2027-03-01'};await ok('b2_discrepancy_plan',q,uiToken);
 assert.notEqual((await gateway('b2_discrepancy_resolve',{...bp(),id:r.id,reason:'fixture',observed_xaf:450},b2controller)).status,200);
 await ok('b2_discrepancy_resolve',{...bp(),id:r.id,reason:'fixture corrected external statement',observed_xaf:500},b2controller);
 const after=await ok('b2_snapshot',{group_id:b2group},uiToken);assert.equal(after.reconciliation.find(x=>x.id===r.id).state,'difference');assert.equal(after.discrepancy_events.filter(x=>x.reconciliation_id===r.id).length,2);
 });
 await check('B2_07_DOCUMENTARY_SCHEDULE_AND_GUARANTOR_CONSENT',async()=>{
 const c=await ok('b2_case_create',{...bp(),kind:'loan',label:'Fixture loan',amount_xaf:600,due:'2027-03-01',reviewer:b2controllerId,duration_months:6,contract_version:'fixture-v1'},b2member);
 const q=await ok('b2_schedule_add',{...bp(),id:c.id,amount_xaf:600,due:'2027-02-01'},b2member);
 const g=await ok('b2_guarantor_offer',{...bp(),id:c.id,member_id:ownerId},b2member);
 assert.notEqual((await gateway('b2_case_submit',{...bp(),id:c.id},b2member)).status,200);
 assert.notEqual((await gateway('b2_guarantor_decide',{...bp(),id:g.id,state:'consented'},b2controller)).status,200);
 await ok('b2_guarantor_decide',{...bp(),id:g.id,state:'consented'},uiToken);await ok('b2_case_submit',{...bp(),id:c.id},b2member);await ok('b2_case_review',{...bp(),id:c.id,state:'recorded'},b2controller);
 const e=await ok('b2_schedule_declare',{...bp(),id:q.id,amount_xaf:300},b2member);await ok('b2_schedule_review',{...bp(),id:e.id,state:'confirmed'},b2controller);
 assert.notEqual((await gateway('b2_case_close',{...bp(),id:c.id},b2member)).status,200);
 const f=await ok('b2_schedule_declare',{...bp(),id:q.id,amount_xaf:300},b2member);await ok('b2_schedule_review',{...bp(),id:f.id,state:'confirmed'},b2controller);await ok('b2_case_close',{...bp(),id:c.id},b2member);
 const snap=await ok('b2_snapshot',{group_id:b2group},b2member);assert.equal(Number(snap.case_schedule.find(x=>x.id===q.id).confirmed_xaf),600);assert.equal(snap.cases.find(x=>x.id===c.id).state,'closed');assert.equal(snap.cases.find(x=>x.id===c.id).duration_months,6);assert.equal(snap.cases.find(x=>x.id===c.id).contract_version,'fixture-v1');
 assert.notEqual((await gateway('b2_guarantor_release',{...bp(),id:c.id,member_id:ownerId},b2member)).status,200);
 await ok('b2_guarantor_release',{...bp(),id:c.id,member_id:ownerId},b2controller);
 assert.equal((await ok('b2_snapshot',{group_id:b2group},b2member)).guarantors.find(x=>x.id===g.id).state,'released');
 });
 await check('B2_08_FROZEN_NEGOTIATED_ORDER_AND_TWO_PARTY_SWAP',async()=>{
 const g={group_id:b2group},id=(await ok('b2_cycle_create',{...g,label:'Negotiated fixture',mode:'negotiated',amount_xaf:100,due:'2027-01-01'},uiToken)).id,c={...g,cycle_id:id};
 await ok('b2_parts_set',{...c,member_id:ownerId,parts:1},uiToken);await ok('b2_parts_set',{...c,member_id:b2memberId,parts:1},uiToken);
 const f=await ok('b2_turn_designate',{...c,member_id:ownerId,part_no:1,position:1},uiToken),v2=await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:2},uiToken);
 assert.notEqual((await gateway('b2_turn_plan_approve',c,uiToken)).status,200);await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const sw=await ok('b2_swap_propose',{...c,first_turn:f.id,second_turn:v2.id,reason:'fixture mutual swap'},uiToken);
 assert.notEqual((await gateway('b2_swap_approve',{...c,id:sw.id},b2controller)).status,200);
 assert.notEqual((await gateway('b2_turn_remit',{...c,id:f.id,reason:'fixture'},b2controller)).status,200);
 await ok('b2_swap_decide',{...c,id:sw.id,state:'consented'},b2member);await ok('b2_swap_approve',{...c,id:sw.id},b2controller);
 const sn=await ok('b2_snapshot',g,uiToken);assert.equal(sn.turns.find(x=>x.id===f.id).position,2);assert.equal(sn.turns.find(x=>x.id===v2.id).position,1);assert.equal(sn.turn_swaps.find(x=>x.id===sw.id).state,'approved');
 assert.notEqual((await gateway('b2_cycle_close_request',c,uiToken)).status,200);assert.notEqual((await gateway('b2_cycle_close',c,b2controller)).status,200);
 });
 await check('B2_09_PRIVATE_EVIDENCE_DEFAULT_LOCK_AND_STORAGE_ACL',async()=>{
 const r=await gateway('b2_evidence_upload',{group_id:b2group,id:b2decl,mime:'application/pdf',data:'JVBERi0='},b2member);assert.equal(r.status,403);
 const f=await gateway('b2_evidence_download',{group_id:b2group,id:crypto.randomUUID()},b2member);assert.equal(f.status,403);
 const q=await db.query("select public,file_size_limit from storage.buckets where id='cotiz-b2-proof-private'");assert.equal(q.rows[0].public,false);assert.equal(Number(q.rows[0].file_size_limit),5242880);
 const p=await db.query("select count(*)::int n from storage.objects where bucket_id='cotiz-b2-proof-private'");assert.equal(p.rows[0].n,0);
 const a=await db.query("select has_function_privilege('authenticated','public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text)','EXECUTE') a,has_table_privilege('authenticated','public.cz_b2_evidence','SELECT') b");assert.equal(a.rows[0].a,false);assert.equal(a.rows[0].b,false);
 });
 await check('B2_10_COMPLETE_CYCLE_DUAL_CLOSURE_AND_ARCHIVE',async()=>{
 const g={group_id:b2group},cid=(await ok('b2_cycle_create',{...g,label:'Fixture closure',mode:'fixed',amount_xaf:200,due:'2027-01-01'},uiToken)).id,c={...g,cycle_id:cid};
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:1},uiToken);const turn=await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken);await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===cid);
 const dec=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:200,method:'bank',reference:'FIXTURE-CLOSE-001'},b2member);await ok('b2_proof',{...c,id:dec.id,reason:'fixture evidence'},b2member);await ok('b2_confirm',{...c,id:dec.id,reason:'fixture verification'},uiToken);await ok('b2_reconcile',{...c,id:dec.id,observed_xaf:200,reason:'fixture reconciliation'},b2controller);await ok('b2_turn_remit',{...c,id:turn.id,reason:'fixture external handover'},b2controller);
 assert.notEqual((await gateway('b2_cycle_close_request',c,uiToken)).status,200);assert.notEqual((await gateway('b2_turn_ack',{...c,id:turn.id},uiToken)).status,200);await ok('b2_turn_ack',{...c,id:turn.id},b2member);
 assert.notEqual((await gateway('b2_cycle_close',c,b2controller)).status,200);
 await ok('b2_cycle_close_request',c,uiToken);assert.notEqual((await gateway('b2_reverse',{...c,id:dec.id,reason:'fixture'},b2controller)).status,200);
 await ok('b2_cycle_close_cancel',{...c,reason:'fixture review reopened'},b2controller);await ok('b2_cycle_close_request',c,uiToken);
 assert.notEqual((await gateway('b2_cycle_close',c,uiToken)).status,200);const req=crypto.randomUUID();const closed=await ok('b2_cycle_close',c,b2controller,req);assert.deepEqual(await ok('b2_cycle_close',c,b2controller,req),closed);
 const sn=await ok('b2_snapshot',g,uiToken);assert.equal(sn.cycles.find(x=>x.id===cid).state,'closed');const report=sn.closure_reports.find(x=>x.cycle_id===cid);assert.equal(Number(report.report.expected_xaf),200);assert.equal(Number(report.report.declared_xaf),200);assert.equal(Number(report.report.confirmed_xaf),200);assert.equal(Number(report.report.reconciled_xaf),200);assert.equal(report.report.custody,false);assert.equal(report.report.turns_remitted,1);
 assert(!(await ok('b2_snapshot',g,b2member)).closure_reports.some(x=>x.cycle_id===cid));
 const rights=await db.query("select has_table_privilege('service_role','public.cz_b2_closure_reports','UPDATE') as u,has_table_privilege('service_role','public.cz_b2_closure_reports','DELETE') as d");assert.equal(rights.rows[0].u,false);assert.equal(rights.rows[0].d,false);
 });
 await check('B2_11_GROUPED_ALLOCATION_ATOMICITY_AND_SHARED_REFERENCE',async()=>{
 const g={group_id:b2group},c={...g,cycle_id:b2cycle},sn=await ok('b2_snapshot',g,b2member),obs=sn.obligations.filter(x=>x.cycle_id===b2cycle),first=obs.find(x=>x.id===b2ob),second=obs.find(x=>x.id!==b2ob);
 const base={...c,amount_xaf:200,method:'cash',reference:'FIXTURE-GROUPED-001',allocations:[{obligation_id:first.id,amount_xaf:100},{obligation_id:second.id,amount_xaf:100}]};
 const before=sn.declarations.length;
 assert.notEqual((await gateway('b2_declare_grouped',{...base,amount_xaf:201},b2member)).status,200);
 assert.notEqual((await gateway('b2_declare_grouped',{...base,allocations:[base.allocations[0],base.allocations[0]]},b2member)).status,200);
 assert.equal((await ok('b2_snapshot',g,b2member)).declarations.length,before);
 const req=crypto.randomUUID(),batch=await ok('b2_declare_grouped',base,b2member,req);
 assert.deepEqual(await ok('b2_declare_grouped',{...base,allocations:[...base.allocations].reverse()},b2member,req),batch);
 assert.notEqual((await gateway('b2_declare',{...c,obligation_id:second.id,amount_xaf:100,method:base.method,reference:base.reference},b2member)).status,200);
 assert.notEqual((await gateway('b2_declare_grouped',base,b2member)).status,200);
 const after=await ok('b2_snapshot',g,b2member),items=after.declarations.filter(x=>x.batch_id===batch.id);assert.equal(items.length,2);assert.equal(items.reduce((n,x)=>n+Number(x.amount_xaf),0),200);
 assert.equal(Number(after.payment_batches.find(x=>x.id===batch.id).amount_xaf),200);assert(!JSON.stringify(after.payment_batches).includes('FIXTURE-GROUPED-001'));
 assert.notEqual((await gateway('b2_snapshot',g,v.access_token)).status,200);
 for(const item of items){await ok('b2_proof',{...c,id:item.id,reason:'fixture allocation proof'},b2member);await ok('b2_confirm',{...c,id:item.id,reason:'fixture allocated confirmation'},uiToken);await ok('b2_reconcile',{...c,id:item.id,observed_xaf:100,reason:'fixture allocated statement'},b2controller);}
 const end=await ok('b2_snapshot',g,uiToken);assert.equal(end.ledger.filter(x=>items.some(y=>y.id===x.source_id)).reduce((n,x)=>n+Number(x.amount_xaf),0),200);const aggregate=end.payment_batches.find(x=>x.id===batch.id);assert.equal(Number(aggregate.reconciled_xaf),200);assert.equal(aggregate.fully_reconciled,true);assert.equal(Number(aggregate.unreconciled_xaf),0);
 });
 await check('B2_12_VARIABLE_PART_AMOUNTS_AND_FROZEN_DUE_DATES',async()=>{
 const g={group_id:b2group},cid=(await ok('b2_cycle_create',{...g,label:'Variable fixture',mode:'fixed',amount_xaf:100,due:'2027-01-01'},uiToken)).id,c={...g,cycle_id:cid};
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:2,unit_override_xaf:175,due_override:'2027-02-01'},uiToken);
 await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken);await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:2,position:2},uiToken);
 await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const items=(await ok('b2_snapshot',g,b2member)).obligations.filter(x=>x.cycle_id===cid);assert.equal(items.length,2);assert(items.every(x=>Number(x.amount_xaf)===175&&x.due==='2027-02-01'&&x.kind==='variable'));
 assert.notEqual((await gateway('b2_parts_set',{...c,member_id:b2memberId,parts:2,unit_override_xaf:1},uiToken)).status,200);
 });
 await check('B2_13_SOLIDARITY_DUAL_DECISION_ACKNOWLEDGEMENT_AND_GOAL_PROGRESS',async()=>{
 const g={group_id:b2group},c=bp();
 assert.notEqual((await gateway('b2_case_create',{...c,kind:'solidarity',label:'private fixture',amount_xaf:500,due:'2027-03-01',reviewer:b2controllerId},b2member)).status,200);
 const d=await ok('b2_case_create',{...c,kind:'solidarity',label:'private fixture',amount_xaf:500,due:'2027-03-01',reviewer:b2controllerId,second_reviewer:ownerId},b2member);
 await ok('b2_case_submit',{...c,id:d.id},b2member);
 await ok('b2_case_review',{...c,id:d.id,state:'recorded',amount_xaf:400},b2controller);
 assert.equal((await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===d.id).state,'submitted');
 assert.notEqual((await gateway('b2_solidarity_remit',{...c,id:d.id,amount_xaf:400},b2controller)).status,200);
 await ok('b2_case_review',{...c,id:d.id,state:'recorded',amount_xaf:400},uiToken);
 assert.notEqual((await gateway('b2_case_close',{...c,id:d.id},b2member)).status,200);
 await ok('b2_solidarity_remit',{...c,id:d.id,amount_xaf:400},b2controller);
 assert.notEqual((await gateway('b2_solidarity_ack',{...c,id:d.id},uiToken)).status,200);
 await ok('b2_solidarity_ack',{...c,id:d.id},b2member);await ok('b2_case_close',{...c,id:d.id},b2member);
 const after=(await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===d.id);assert.equal(after.state,'closed');assert.equal(after.label,'Demande confidentielle');assert.equal(Number(after.aid_amount_xaf),400);assert(after.received_at);assert.equal(after.financial_activity_enabled,false);
 const goal=await ok('b2_case_create',{...c,kind:'goal',label:'Fixture school',category:'school',amount_xaf:500,due:'2027-03-01',reviewer:b2controllerId},b2member);
 const inst=await ok('b2_schedule_add',{...c,id:goal.id,amount_xaf:500,due:'2027-02-01'},b2member);await ok('b2_case_submit',{...c,id:goal.id},b2member);await ok('b2_case_review',{...c,id:goal.id,state:'recorded'},b2controller);
 const ev=await ok('b2_schedule_declare',{...c,id:inst.id,amount_xaf:200},b2member);await ok('b2_schedule_review',{...c,id:ev.id,state:'confirmed'},b2controller);
 const gl=(await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===goal.id);assert.equal(gl.category,'school');assert.equal(Number(gl.scheduled_xaf),500);assert.equal(Number(gl.progress_xaf),200);assert.notEqual((await gateway('b2_case_close',{...c,id:goal.id},b2member)).status,200);
 });
 await check('B2_14_CASHBOX_DOUBLE_REVIEW_COUNT_AND_PERIOD_LOCK',async()=>{
 const g={group_id:b2group},c=bp(),cash=(await ok('b2_cash_create',{...c,label:'Cash fixture',cash_kind:'ordinary',member_id:ownerId},uiToken)).id;
 const q={...c,cashbox_id:cash,reason:'fixture cash register'};
 const propose=async payload=>{try{return await ok('b2_cash_propose',payload,uiToken)}catch(e){throw new Error('Cash proposal stage '+payload.movement_kind+': '+String(e))}};
 const m=await propose({...q,movement_kind:'advance',direction:'in',amount_xaf:500});
 assert.notEqual((await gateway('b2_cash_review',{...q,id:m.id,state:'confirmed'},uiToken)).status,200);await ok('b2_cash_review',{...q,id:m.id,state:'confirmed'},b2controller);
 const e=await propose({...q,movement_kind:'expense',direction:'out',amount_xaf:150});await ok('b2_cash_review',{...q,id:e.id,state:'confirmed'},b2controller);
 const r=await propose({...q,movement_kind:'reversal',direction:'in',amount_xaf:150,source_id:e.id});await ok('b2_cash_review',{...q,id:r.id,state:'confirmed'},b2controller);
 let snap=await ok('b2_snapshot',g,uiToken);assert.equal(Number(snap.cashboxes.find(x=>x.id===cash).documented_balance_xaf),500);assert.equal(snap.cash_movements.filter(x=>x.cashbox_id===cash).length,3);assert.equal((await ok('b2_snapshot',g,b2member)).cashboxes.length,0);
 const day=(await db.query("select (now() at time zone 'Africa/Douala')::date::text d")).rows[0].d;
 const wrong=await ok('b2_cash_count',{...q,observed_xaf:450},uiToken);await ok('b2_cash_count_review',{...q,id:wrong.id},b2controller);
 assert.notEqual((await gateway('b2_cash_period_request',{...q,period_kind:'day',due:day},uiToken)).status,200);
 const matched=await ok('b2_cash_count',{...q,observed_xaf:500,source_id:wrong.id},uiToken);await ok('b2_cash_count_review',{...q,id:matched.id},b2controller);
 // An equal balance is not proof that the inventory is fresh: two subsequent movements net to zero.
 for(const [kind,dir] of [['advance','in'],['expense','out']]){const z=await propose({...q,movement_kind:kind,direction:dir,amount_xaf:10});await ok('b2_cash_review',{...q,id:z.id,state:'confirmed'},b2controller)}
 assert.notEqual((await gateway('b2_cash_period_request',{...q,period_kind:'day',due:day},uiToken)).status,200);
 const fresh=await ok('b2_cash_count',{...q,observed_xaf:500},uiToken);await ok('b2_cash_count_review',{...q,id:fresh.id},b2controller);
 const p=await ok('b2_cash_period_request',{...q,period_kind:'day',due:day},uiToken);
 assert.notEqual((await gateway('b2_cash_propose',{...q,movement_kind:'expense',direction:'out',amount_xaf:1},uiToken)).status,200);
 assert.notEqual((await gateway('b2_cash_period_review',{...q,id:p.id},uiToken)).status,200);
 await ok('b2_cash_period_review',{...q,id:p.id},b2controller);
 snap=await ok('b2_snapshot',g,uiToken);const close=snap.cash_periods.find(x=>x.id===p.id);assert.equal(close.state,'closed');assert.equal(Number(close.report.documented_balance_xaf),500);assert.equal(close.report.custody,false);assert.equal(snap.cash_counts.find(x=>x.id===wrong.id).state,'resolved');
 assert.notEqual((await gateway('b2_cash_propose',{...q,movement_kind:'expense',direction:'out',amount_xaf:1},uiToken)).status,200);
 });
 await check('B2_15_CASH_SOURCE_UNIQUENESS_RETRY_AND_REVERSAL',async()=>{
 const g={group_id:b2group},c=bp(),snap=await ok('b2_snapshot',g,uiToken),src=snap.declarations.find(x=>x.batch_id&&x.method==='cash'&&x.state==='confirmed'&&Number(x.amount_xaf)===100);
 assert(src);
 const box=(await ok('b2_cash_create',{...c,label:'Source fixture',cash_kind:'ordinary',member_id:ownerId},uiToken)).id,box2=(await ok('b2_cash_create',{...c,label:'Second source fixture',cash_kind:'solidarity',member_id:ownerId},uiToken)).id;
 const q={...c,cashbox_id:box,reason:'fixture cross-register source'},p={...q,movement_kind:'contribution',direction:'in',amount_xaf:100,source_id:src.id};
 assert.notEqual((await gateway('b2_cash_propose',{...p,amount_xaf:99},uiToken)).status,200);
 const refused=await ok('b2_cash_propose',p,uiToken);await ok('b2_cash_review',{...q,id:refused.id,state:'refused'},b2controller);
 const linked=await ok('b2_cash_propose',p,uiToken);
 assert.notEqual((await gateway('b2_cash_propose',{...p,cashbox_id:box2},uiToken)).status,200);
 await ok('b2_cash_review',{...q,id:linked.id,state:'confirmed'},b2controller);
 assert.notEqual((await gateway('b2_reverse',{...c,id:src.id,reason:'fixture reverse before cash correction'},b2controller)).status,200);
 const expense=await ok('b2_cash_propose',{...q,movement_kind:'expense',direction:'out',amount_xaf:101},uiToken);
 assert.notEqual((await gateway('b2_cash_review',{...q,id:expense.id,state:'confirmed'},b2controller)).status,200);await ok('b2_cash_review',{...q,id:expense.id,state:'refused'},b2controller);
 const reversal=await ok('b2_cash_propose',{...q,movement_kind:'reversal',direction:'out',amount_xaf:100,source_id:linked.id},uiToken);await ok('b2_cash_review',{...q,id:reversal.id,state:'confirmed'},b2controller);
 await ok('b2_reverse',{...c,id:src.id,reason:'fixture reverse after cash correction'},b2controller);
 const end=await ok('b2_snapshot',g,uiToken);assert.equal(Number(end.cashboxes.find(x=>x.id===box).documented_balance_xaf),0);assert.equal(end.declarations.find(x=>x.id===src.id).state,'reversed');assert.equal(end.cash_movements.filter(x=>x.declaration_id===src.id).length,2);
 });
 await check('B2_16_BENEFICIARY_ACK_SEPARATE_AND_IDEMPOTENT',async()=>{
 const g={group_id:b2group},c=bp(),turn=(await ok('b2_snapshot',g,b2member)).turns.find(x=>x.cycle_id===b2cycle&&x.position===1);
 assert.equal(turn.state,'remitted');assert.equal(turn.acknowledged_at,null);
 assert.notEqual((await gateway('b2_turn_ack',{...c,id:turn.id},b2controller)).status,200);
 const req=crypto.randomUUID(),ack=await ok('b2_turn_ack',{...c,id:turn.id},b2member,req);
 assert.deepEqual(await ok('b2_turn_ack',{...c,id:turn.id},b2member,req),ack);
 assert.notEqual((await gateway('b2_turn_ack',{...c,id:turn.id},b2member)).status,200);
 assert((await ok('b2_snapshot',g,b2member)).turns.find(x=>x.id===turn.id).acknowledged_at);
 });
 await check('B2_17_SPECIAL_OBLIGATIONS_FROZEN_WITHOUT_EXTRA_TURNS',async()=>{
 const g={group_id:b2group},cid=(await ok('b2_cycle_create',{...g,label:'Special fixture',mode:'fixed',amount_xaf:100,due:'2027-01-01'},uiToken)).id,c={...g,cycle_id:cid};
 const day=(await db.query("select (now() at time zone 'Africa/Douala')::date::text d")).rows[0].d;
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:1},uiToken);
 await ok('b2_reminder_policy',{...c,reminder_days:5},uiToken);
 for(const kind of ['special','exceptional','solidarity'])await ok('b2_extra_obligation',{...c,member_id:b2memberId,obligation_kind:kind,label:'Fixture '+kind,amount_xaf:50,due:day},uiToken);
 await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken);await ok('b2_turn_plan_approve',c,b2controller);
 assert.notEqual((await gateway('b2_extra_obligation',{...c,member_id:b2memberId,obligation_kind:'special',label:'Late fixture',amount_xaf:50,due:day},uiToken)).status,200);
 assert.notEqual((await gateway('b2_reminder_policy',{...c,reminder_days:10},uiToken)).status,200);
 await ok('b2_cycle_open',c,uiToken);const sn=await ok('b2_snapshot',g,b2member);
 assert.equal(sn.obligations.filter(x=>x.cycle_id===cid).length,4);assert.equal(sn.turns.filter(x=>x.cycle_id===cid).length,1);assert.equal(sn.reminders.filter(x=>x.cycle_id===cid).length,3);
 });
 await check('B2_18_PRIVATE_REMINDER_READ_STAGE_AND_SETTLEMENT',async()=>{
 const g={group_id:b2group},sn=await ok('b2_snapshot',g,b2member),cy=sn.cycles.find(x=>x.label==='Special fixture'),c={...g,cycle_id:cy.id},r=sn.reminders.find(x=>x.cycle_id===cy.id);
 assert.equal(r.stage,'due');assert.equal(r.read,false);
 assert.notEqual((await gateway('b2_reminder_read',{...c,id:r.id,stage:r.stage},uiToken)).status,200);
 assert.notEqual((await gateway('b2_reminder_read',{...c,id:r.id,stage:'overdue'},b2member)).status,200);
 const req=crypto.randomUUID(),p={...c,id:r.id,stage:r.stage};const ack=await ok('b2_reminder_read',p,b2member,req);assert.deepEqual(await ok('b2_reminder_read',p,b2member,req),ack);await ok('b2_reminder_read',p,b2member);
 const acl=(await db.query("select has_table_privilege('service_role','public.cz_b2_reminder_reads','INSERT') as ins,has_table_privilege('service_role','public.cz_b2_reminder_reads','UPDATE') as upd,has_table_privilege('service_role','public.cz_b2_reminder_reads','DELETE') as del")).rows[0];assert.deepEqual(acl,{ins:true,upd:false,del:false});
 assert.equal((await ok('b2_snapshot',g,b2member)).reminders.find(x=>x.id===r.id).read,true);
 const d=await ok('b2_declare',{...c,obligation_id:r.id,amount_xaf:50,method:'bank',reference:'FIXTURE-SPECIAL-001'},b2member);await ok('b2_proof',{...c,id:d.id,reason:'fixture'},b2member);await ok('b2_confirm',{...c,id:d.id,reason:'fixture confirmed'},uiToken);
 assert(!(await ok('b2_snapshot',g,b2member)).reminders.some(x=>x.id===r.id));
 assert.equal((await db.query('select count(*)::int n from public.cz_b2_reminder_reads where obligation_id=$1',[r.id])).rows[0].n,1);
 });
 await check('B2_19_DELEGATED_CASH_RESPONSIBILITY_AND_INDEPENDENT_REVIEW',async()=>{
 const g={group_id:b2group},c=bp(),box=(await ok('b2_cash_create',{...c,label:'Delegated cash fixture',cash_kind:'solidarity',member_id:b2memberId},uiToken)).id;
 const q={...c,cashbox_id:box,reason:'fixture delegated cash'};
 const own=(await ok('b2_snapshot',g,b2member)).cashboxes;assert.equal(own.length,1);assert.equal(own[0].id,box);
 const p=await ok('b2_cash_propose',{...q,movement_kind:'penalty',direction:'in',amount_xaf:50},b2member);
 assert.notEqual((await gateway('b2_cash_review',{...q,id:p.id,state:'confirmed'},b2member)).status,200);await ok('b2_cash_review',{...q,id:p.id,state:'confirmed'},b2controller);
 const other=(await ok('b2_snapshot',g,uiToken)).cashboxes.find(x=>x.id!==box);assert(other);
 assert.notEqual((await gateway('b2_cash_propose',{...q,cashbox_id:other.id,movement_kind:'advance',direction:'in',amount_xaf:10},b2member)).status,200);
 assert.equal(Number((await ok('b2_snapshot',g,b2member)).cashboxes.find(x=>x.id===box).documented_balance_xaf),50);
 });
 await check('B2_20_WEEK_MONTH_HISTORICAL_CLOSURE_AND_ARCHIVE',async()=>{
 const g={group_id:b2group},c=bp();
 const dates=(await db.query("select (date_trunc('week',now() at time zone 'Africa/Douala')::date-1)::text w,(date_trunc('month',now() at time zone 'Africa/Douala')::date-1)::text m")).rows[0];
 for(const [kind,date] of [['week',dates.w],['month',dates.m]]){
 const box=(await ok('b2_cash_create',{...c,label:'Historical '+kind,cash_kind:'ordinary',member_id:ownerId},uiToken)).id,q={...c,cashbox_id:box,reason:'fixture period history'};
 // Historical inventory/movement fixture only; no production data and no clock bypass.
 await db.query("insert into public.cz_b2_cash_movements(cashbox_id,kind,direction,amount_xaf,actor,approved_by,state,note,entry_date,decided_at) values($1,'advance','in',300,$2,$3,'confirmed','synthetic historical fixture',$4::date,now())",[box,ownerId,b2controllerId,date]);
 await db.query("insert into public.cz_b2_cash_counts(cashbox_id,actor,verified_by,expected_xaf,observed_xaf,state,note,count_date,verified_at) values($1,$2,$3,300,300,'matched','synthetic historical fixture',$4::date,now())",[box,ownerId,b2controllerId,date]);
 const current=await ok('b2_cash_propose',{...q,movement_kind:'regularization',direction:'in',amount_xaf:50},uiToken);await ok('b2_cash_review',{...q,id:current.id,state:'confirmed'},b2controller);
 const p=await ok('b2_cash_period_request',{...q,period_kind:kind,due:date},uiToken);await ok('b2_cash_period_review',{...q,id:p.id},b2controller);
 const report=(await ok('b2_snapshot',g,uiToken)).cash_periods.find(x=>x.id===p.id);assert.equal(report.state,'closed');assert.equal(report.through_date,date);assert.equal(Number(report.report.documented_balance_xaf),300);assert.equal(Number(report.report.in_xaf),300);
 assert.notEqual((await gateway('b2_cash_period_request',{...q,period_kind:kind,due:date},uiToken)).status,200);
 assert.equal(Number((await ok('b2_snapshot',g,uiToken)).cashboxes.find(x=>x.id===box).documented_balance_xaf),350);
 }
 });
 await check('B2_21_BROWSER_GROUPED_ALLOCATION_AND_PRIVATE_REMINDER',async()=>{
 const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},acceptDownloads:true});try{
 const p=await ctx.newPage();await p.goto('http://127.0.0.1:4173/');
 await p.locator('input[name=phone]').first().fill('+237000000208');await p.locator('input[name=password]').fill(fixturePassword);
 const auth=p.waitForResponse(r=>r.url().includes(':4443/')&&r.request().method()==='POST'&&r.request().postDataJSON().action==='login');
 await p.getByRole('button',{name:'Continuer',exact:true}).click();const login=await auth;assert.equal(login.status(),200);const tok=(await login.json()).access_token;
 await p.getByRole('button',{name:'Cotisations et cycles',exact:true}).click();
 await p.getByTestId('cotiz-finance-group').selectOption(b2group);
 const sn=await ok('b2_snapshot',{group_id:b2group},tok),cycle=sn.cycles.find(x=>x.label==='Variable fixture'),obs=sn.obligations.filter(x=>x.cycle_id===cycle.id);
 assert.equal(obs.length,2);await p.getByTestId('cotiz-finance-cycle').selectOption(cycle.id);
 await p.getByTestId('cotiz-finance-action').selectOption('b2_declare_grouped');
 const form=p.locator('form').filter({has:p.getByRole('button',{name:'Enregistrer',exact:true})});
 await form.locator('input[name="allocation:'+obs[0].id+'"]').fill('25');await form.locator('input[name="allocation:'+obs[1].id+'"]').fill('35');
 await form.locator('select[name=method]').selectOption('bank');await form.locator('input[name=reference]').fill('FIXTURE-BROWSER-GROUPED-001');
 const sent=p.waitForResponse(r=>r.url().includes(':4443/')&&r.request().method()==='POST'&&r.request().postDataJSON().action==='b2_declare_grouped');
 await form.getByRole('button',{name:'Enregistrer',exact:true}).click();const reply=await sent;assert.equal(reply.status(),200);const body=reply.request().postDataJSON().payload;assert.equal(body.amount_xaf,60);assert.equal(body.allocations.length,2);
 const batch=(await reply.json()).id;await p.getByText('Enregistrement confirmé',{exact:true}).waitFor();
 const after=await ok('b2_snapshot',{group_id:b2group},tok);assert.equal(Number(after.payment_batches.find(x=>x.id===batch).amount_xaf),60);assert.equal(after.declarations.filter(x=>x.batch_id===batch).length,2);
 const unread=after.reminders.find(x=>!x.read);assert(unread);
 const mark=p.getByRole('button',{name:'Marquer comme lu',exact:true}).first();
 const reading=p.waitForResponse(r=>r.url().includes(':4443/')&&r.request().method()==='POST'&&r.request().postDataJSON().action==='b2_reminder_read');
 await mark.click();const rr=await reading;assert.equal(rr.status(),200);const readId=rr.request().postDataJSON().payload.id;
 const final=await ok('b2_snapshot',{group_id:b2group},tok);assert.equal(final.reminders.find(x=>x.id===readId).read,true);
 await p.getByRole('button',{name:'Déconnexion',exact:true}).click();await p.getByRole('heading',{name:'Connexion',exact:true}).waitFor();
 }finally{await ctx.close()}
 });

 await check('B2_22_DOUALA_ARREARS_PARTIAL_AND_SETTLED',async()=>{
 const g={group_id:b2group},dates=(await db.query("select (now() at time zone 'Africa/Douala')::date::text today, ((now() at time zone 'Africa/Douala')::date-1)::text yesterday, ((now() at time zone 'Africa/Douala')::date+2)::text upcoming")).rows[0];
 const cid=(await ok('b2_cycle_create',{...g,label:'Arrears fixture',mode:'fixed',amount_xaf:100,due:dates.upcoming},uiToken)).id,c={...g,cycle_id:cid};
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:1},uiToken);
 const past=await ok('b2_extra_obligation',{...c,member_id:b2memberId,obligation_kind:'special',label:'Past fixture',amount_xaf:100,due:dates.yesterday},uiToken);
 const today=await ok('b2_extra_obligation',{...c,member_id:b2memberId,obligation_kind:'exceptional',label:'Today fixture',amount_xaf:100,due:dates.today},uiToken);
 await ok('b2_reminder_policy',{...c,reminder_days:3},uiToken);
 await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken);await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 let sn=await ok('b2_snapshot',g,b2member);
 assert.equal(sn.obligations.find(x=>x.id===past.id).overdue,true);assert.equal(sn.obligations.find(x=>x.id===today.id).overdue,false);
 assert.equal(sn.reminders.find(x=>x.id===past.id).stage,'overdue');assert.equal(sn.reminders.find(x=>x.id===today.id).stage,'due');
 assert(sn.reminders.some(x=>x.cycle_id===cid&&x.stage==='upcoming'));
 // Same obligation, three independent read stages; emulate passage of days by shifting ONLY a synthetic fixture date.
 const moving=sn.reminders.find(x=>x.cycle_id===cid&&x.stage==='upcoming'), originalDue=moving.due;
 const future=(await db.query("select ((now() at time zone 'Africa/Douala')::date+4)::text d")).rows[0].d;
 try{
  await db.query('update public.cz_b2_obligations set due=$2 where id=$1',[moving.id,future]);
  assert(!(await ok('b2_snapshot',g,b2member)).reminders.some(x=>x.id===moving.id));
  assert.notEqual((await gateway('b2_reminder_read',{...c,id:moving.id,stage:'upcoming'},b2member)).status,200);
  for(const [due,stage,previous] of [[originalDue,'upcoming',null],[dates.today,'due','upcoming'],[dates.yesterday,'overdue','due']]){
   await db.query('update public.cz_b2_obligations set due=$2 where id=$1',[moving.id,due]);
   const row=(await ok('b2_snapshot',g,b2member)).reminders.find(x=>x.id===moving.id);
   assert.equal(row.stage,stage);assert.equal(row.read,false);
   if(previous)assert.notEqual((await gateway('b2_reminder_read',{...c,id:moving.id,stage:previous},b2member)).status,200);
   for(const actor of [uiToken,b2controller]){assert(!(await ok('b2_snapshot',g,actor)).reminders.some(x=>x.id===moving.id));assert.notEqual((await gateway('b2_reminder_read',{...c,id:moving.id,stage},actor)).status,200)}
   await ok('b2_reminder_read',{...c,id:moving.id,stage},b2member);await ok('b2_reminder_read',{...c,id:moving.id,stage},b2member);
   assert.equal((await ok('b2_snapshot',g,b2member)).reminders.find(x=>x.id===moving.id).read,true);
  }
  const reads=(await db.query('select stage,revision::int from public.cz_b2_reminder_reads where obligation_id=$1 order by stage',[moving.id])).rows;
  assert.deepEqual(reads,[{stage:'due',revision:0},{stage:'overdue',revision:0},{stage:'upcoming',revision:0}]);
 }finally{await db.query('update public.cz_b2_obligations set due=$2 where id=$1',[moving.id,originalDue])}
 assert.notEqual((await gateway('b2_reminder_policy',{...c,reminder_days:0},uiToken)).status,200);
 console.log('COTIZ_B2_REMINDER_STAGE_TRANSITIONS_HORIZON_ROLES_PASS');
 for(const [n,amount] of [[1,40],[2,60]]){const d=await ok('b2_declare',{...c,obligation_id:past.id,amount_xaf:amount,method:'bank',reference:'FIXTURE-ARREARS-'+n},b2member);await ok('b2_proof',{...c,id:d.id,reason:'fixture'},b2member);await ok('b2_confirm',{...c,id:d.id,reason:'fixture'},uiToken);sn=await ok('b2_snapshot',g,b2member);assert.equal(sn.obligations.find(x=>x.id===past.id).overdue,n===1);if(n===1)assert.equal(Number(sn.reminders.find(x=>x.id===past.id).remaining_xaf),60);else assert(!sn.reminders.some(x=>x.id===past.id));}
 });
 await check('B2_23_BROWSER_REAL_PRIVATE_PDF_DOWNLOADS',async()=>{
 const g={group_id:b2group},sn=await ok('b2_snapshot',g,uiToken),cycle=sn.closure_reports.find(x=>Number(x.report.expected_xaf)===200),cash=sn.cash_periods.find(x=>x.state==='closed');assert(cycle&&cash);
 const receipt=await ok('b2_receipt',{...g,id:b2decl},b2member);assert.equal(receipt.currency,'XAF');assert(receipt.due);assert.equal(receipt.state,'reversed');assert.notEqual((await gateway('b2_receipt',{...g,id:b2decl},v.access_token)).status,200);
 const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},acceptDownloads:true});
 try{const p=await ctx.newPage();await p.goto('http://127.0.0.1:4173/');await p.locator('input[name=phone]').first().fill(phone);await p.locator('input[name=password]').fill(fixturePassword);
 const auth=p.waitForResponse(r=>r.url().includes(':4443/')&&r.request().method()==='POST'&&r.request().postDataJSON().action==='login');await p.getByRole('button',{name:'Continuer',exact:true}).click();assert.equal((await auth).status(),200);
 await p.getByRole('button',{name:'Cotisations et cycles',exact:true}).click();await p.getByTestId('cotiz-finance-group').selectOption(b2group);
 const pdf=async(tag,filename,checks)=>{const pending=p.waitForEvent('download');await p.getByTestId(tag).click();const d=await pending;assert.equal(d.suggestedFilename(),filename);assert.equal(await d.failure(),null);const bytes=await require('node:fs/promises').readFile(await d.path());const body=bytes.toString('ascii');assert(body.startsWith('%PDF-'));for(const check of checks)assert(body.includes(check),'PDF missing '+check);return body;};
 await pdf('cotiz-cycle-pdf-'+cycle.cycle_id,'COTIZ-cloture-'+cycle.cycle_id+'.pdf',['state: closed','declared_xaf: 200','confirmed_xaf: 200','custody: false','created_at:']);
 await pdf('cotiz-cash-pdf-'+cash.id,'COTIZ-caisse-'+cash.id+'.pdf',['state: closed',cash.from_date,cash.through_date,'documented_balance_xaf:','custody: false']);
 const body=await pdf('cotiz-receipt-pdf-'+b2decl,'COTIZ-recu-'+b2decl+'.pdf',['state: reversed','currency: XAF','due: '+receipt.due,'reversal']);assert(!body.includes('FIXTURE-001'));
 }finally{await ctx.close()}
 });

 await check('B2_24_DISPUTE_REOPEN_REQUIRES_FRESH_PROOF_AND_INDEPENDENT_REVIEW',async()=>{
 const g={group_id:b2group},sn=await ok('b2_snapshot',g,b2member),cy=sn.cycles.find(x=>x.label==='Arrears fixture'),c={...g,cycle_id:cy.id},ob=sn.obligations.find(x=>x.cycle_id===cy.id&&x.kind==='ordinary');
 const d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:40,method:'bank',reference:'FIXTURE-DISPUTE-001'},b2member),q={...c,id:d.id,reason:'fixture dispute'};
 await ok('b2_proof',q,b2member);await ok('b2_contest',q,b2member);
 assert.notEqual((await gateway('b2_confirm',q,uiToken)).status,200);assert.notEqual((await gateway('b2_contest_reopen',q,b2member)).status,200);assert.notEqual((await gateway('b2_contest_reopen',q,uiToken)).status,200);
 const rid=crypto.randomUUID(),reopen=await ok('b2_contest_reopen',q,b2controller,rid);assert.deepEqual(await ok('b2_contest_reopen',q,b2controller,rid),reopen);
 let row=(await ok('b2_snapshot',g,b2member)).declarations.find(x=>x.id===d.id);assert.equal(row.state,'declared');assert.equal(row.proof_note,null);assert.equal(row.contest_resolved_by,b2controllerId);assert(row.contest_at&&row.contest_resolved_at);
 assert.notEqual((await gateway('b2_confirm',q,uiToken)).status,200);await ok('b2_proof',{...q,reason:'fresh fixture evidence'},b2member);await ok('b2_confirm',q,uiToken);
 assert.equal((await ok('b2_snapshot',g,b2member)).declarations.find(x=>x.id===d.id).state,'confirmed');
 const e=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:30,method:'bank',reference:'FIXTURE-DISPUTE-002'},b2member),v2={...q,id:e.id};await ok('b2_contest',v2,b2member);await ok('b2_reject',v2,b2controller);
 row=(await ok('b2_snapshot',g,b2member)).declarations.find(x=>x.id===e.id);assert.equal(row.state,'rejected');assert.equal(row.contest_resolved_by,b2controllerId);assert.notEqual((await gateway('b2_confirm',v2,uiToken)).status,200);
 assert.equal((await db.query("select count(*)::int n from public.cz_b2_ledger where source_id=$1",[e.id])).rows[0].n,0);
 });
 await check('B2_25_TURN_DEFERRAL_CONSENT_REVIEW_AND_REMITTANCE_LOCK',async()=>{
 const g={group_id:b2group},sn=await ok('b2_snapshot',g,b2member),cy=sn.cycles.find(x=>x.label==='Arrears fixture'),c={...g,cycle_id:cy.id},turn=sn.turns.find(x=>x.cycle_id===cy.id);
 const dates=(await db.query("select (now() at time zone 'Africa/Douala')::date::text today, ((now() at time zone 'Africa/Douala')::date+2)::text future")).rows[0];
 const q={...c,id:turn.id,due:dates.future,reason:'fixture unavailable'};
 assert.notEqual((await gateway('b2_turn_defer_request',q,uiToken)).status,200);
 assert.notEqual((await gateway('b2_turn_defer_request',{...q,due:dates.today},b2member)).status,200);
 await ok('b2_turn_defer_request',q,b2member);
 assert.notEqual((await gateway('b2_turn_remit',q,b2controller)).status,200);
 assert.notEqual((await gateway('b2_turn_defer_review',{...q,state:'approved'},b2member)).status,200);
 await ok('b2_turn_defer_review',{...q,state:'refused'},b2controller);
 await ok('b2_turn_defer_request',q,b2member);
 const req=crypto.randomUUID(),decision={...q,state:'approved'},result=await ok('b2_turn_defer_review',decision,b2controller,req);assert.deepEqual(await ok('b2_turn_defer_review',decision,b2controller,req),result);
 const t=(await ok('b2_snapshot',g,b2member)).turns.find(x=>x.id===turn.id);assert.equal(t.deferral_state,'approved');assert.equal(t.deferral_date,dates.future);assert.equal(t.deferral_reviewed_by,b2controllerId);assert.equal(t.position,turn.position);assert.equal(t.member_id,turn.member_id);
 assert.notEqual((await gateway('b2_turn_remit',q,b2controller)).status,200);assert.notEqual((await gateway('b2_turn_defer_request',q,b2member)).status,200);assert.notEqual((await gateway('b2_turn_ack',q,b2member)).status,200);
 assert.equal((await db.query("select count(*)::int n from public.cz_b1_audit where target=$1 and action='b2_turn_defer_review'",[turn.id])).rows[0].n,2);
 });

 await check('B2_26_DOCUMENTARY_LOAN_TERMS_AND_OVERDUE_INSTALMENTS',async()=>{
 const g={group_id:b2group},c=bp(),dates=(await db.query("select ((now() at time zone 'Africa/Douala')::date-1)::text past, ((now() at time zone 'Africa/Douala')::date+30)::text future")).rows[0];
 const terms={loan_conditions:'Synthetic documentary conditions',loan_cost_xaf:15,loan_commission_xaf:5,recovery_terms:'Synthetic documentary recovery only'};
 const payload={...c,kind:'loan',label:'Fixture documentary terms',amount_xaf:100,due:dates.future,reviewer:b2controllerId,duration_months:2,contract_version:'fixture-v2',...terms};
 assert.notEqual((await gateway('b2_case_create',{...payload,loan_cost_xaf:-1},b2member)).status,200);
 assert.notEqual((await gateway('b2_case_create',{...payload,kind:'goal'},b2member)).status,200);
 const d=await ok('b2_case_create',payload,b2member);
 const past=await ok('b2_schedule_add',{...c,id:d.id,due:dates.past,amount_xaf:100},b2member);
 await ok('b2_case_submit',{...c,id:d.id},b2member);await ok('b2_case_review',{...c,id:d.id,state:'recorded'},b2controller);
 let sn=await ok('b2_snapshot',g,b2member),row=sn.cases.find(x=>x.id===d.id),inst=sn.case_schedule.find(x=>x.id===past.id);
 assert.equal(row.financial_activity_enabled,false);assert.equal(row.contract_version,'fixture-v2');assert.equal(row.loan_conditions,terms.loan_conditions);assert.equal(Number(row.loan_cost_xaf),15);assert.equal(Number(row.loan_commission_xaf),5);assert.equal(row.recovery_terms,terms.recovery_terms);assert.equal(inst.overdue,true);assert.equal(Number(inst.remaining_xaf),100);
 assert(!(await ok('b2_snapshot',g,uiToken)).cases.some(x=>x.id===d.id));
 const e=await ok('b2_schedule_declare',{...c,id:past.id,amount_xaf:40},b2member);await ok('b2_schedule_review',{...c,id:e.id,state:'confirmed'},b2controller);
 inst=(await ok('b2_snapshot',g,b2member)).case_schedule.find(x=>x.id===past.id);assert.equal(inst.overdue,true);assert.equal(Number(inst.remaining_xaf),60);
 const f=await ok('b2_schedule_declare',{...c,id:past.id,amount_xaf:60},b2member);await ok('b2_schedule_review',{...c,id:f.id,state:'confirmed'},b2controller);await ok('b2_case_close',{...c,id:d.id},b2member);
 inst=(await ok('b2_snapshot',g,b2member)).case_schedule.find(x=>x.id===past.id);assert.equal(inst.overdue,false);assert.equal(Number(inst.remaining_xaf),0);
 });
 await check('B2_27_DISCREPANCY_SEVERITY_ASSIGNEE_LATEST_PLAN_AND_CLOSURE',async()=>{
 const g={group_id:b2group},sn=await ok('b2_snapshot',g,b2member),cy=sn.cycles.find(x=>x.label==='Arrears fixture'),c={...g,cycle_id:cy.id},ob=sn.obligations.find(x=>x.cycle_id===cy.id&&x.kind==='ordinary');
 const d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:20,method:'bank',reference:'FIXTURE-ASSIGNED-DIFF'},b2member);await ok('b2_proof',{...c,id:d.id,reason:'fixture'},b2member);await ok('b2_confirm',{...c,id:d.id,reason:'fixture'},uiToken);
 await ok('b2_reconcile',{...c,id:d.id,observed_xaf:10,reason:'fixture external discrepancy'},b2controller);
 const row=(await ok('b2_snapshot',g,uiToken)).reconciliation.find(x=>x.declaration_id===d.id),q={...c,id:row.id,reason:'fixture correction',due:'2027-03-01',severity:'critical'};
 assert.notEqual((await gateway('b2_discrepancy_plan',{...q,severity:'unknown'},uiToken)).status,200);
 assert.notEqual((await gateway('b2_discrepancy_plan',{...q,assignee:'00000000-0000-4000-8000-000000000000'},uiToken)).status,200);
 assert.notEqual((await gateway('b2_discrepancy_plan',{...q,assignee:b2memberId},uiToken)).status,200);
 await ok('b2_discrepancy_plan',{...q,assignee:b2controllerId},uiToken);
 assert.notEqual((await gateway('b2_discrepancy_resolve',{...q,observed_xaf:20},b2controller)).status,200);
 const plan=await ok('b2_discrepancy_plan',{...q,assignee:ownerId},uiToken);
 let history=(await ok('b2_snapshot',g,uiToken)).discrepancy_events.filter(x=>x.reconciliation_id===row.id);assert.equal(history.length,2);assert.equal(history.find(x=>x.id===plan.id).severity,'critical');assert.equal(history.find(x=>x.id===plan.id).assignee,ownerId);
 assert.notEqual((await gateway('b2_discrepancy_resolve',{...q,observed_xaf:19},b2controller)).status,200);await ok('b2_discrepancy_resolve',{...q,observed_xaf:20},b2controller);
 history=(await ok('b2_snapshot',g,uiToken)).discrepancy_events.filter(x=>x.reconciliation_id===row.id);assert.equal(history.length,3);assert(history.some(x=>x.kind==='resolved'&&Number(x.observed_xaf)===20));
 assert.equal((await ok('b2_snapshot',g,b2member)).discrepancy_events.length,0);
 });

 await check('B2_28_RECURRING_CALENDAR_ANCHOR_AND_NEW_DRAFT',async()=>{
 const g={group_id:b2group},payload={...g,label:'Fixture recurring January',mode:'fixed',amount_xaf:100,due:'2027-01-31',recurrence:'monthly'};
 assert.notEqual((await gateway('b2_cycle_create',{...payload,recurrence:'weekly'},uiToken)).status,200);
 const first=await ok('b2_cycle_create',payload,uiToken),c={...g,cycle_id:first.id};
 assert.notEqual((await gateway('b2_cycle_next',{...c,label:'Too early'},uiToken)).status,200);
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:1},uiToken);const turn=await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken);await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===first.id);assert.equal(ob.due,'2027-01-31');
 const d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:100,method:'bank',reference:'FIXTURE-RECURRENT-JAN'},b2member);await ok('b2_proof',{...c,id:d.id,reason:'fixture'},b2member);await ok('b2_confirm',{...c,id:d.id,reason:'fixture'},uiToken);await ok('b2_reconcile',{...c,id:d.id,observed_xaf:100,reason:'fixture'},b2controller);await ok('b2_turn_remit',{...c,id:turn.id,reason:'fixture'},b2controller);await ok('b2_turn_ack',{...c,id:turn.id},b2member);await ok('b2_cycle_close_request',c,uiToken);await ok('b2_cycle_close',c,b2controller);
 const next={...c,label:'Fixture recurring February'},req=crypto.randomUUID();
 assert.notEqual((await gateway('b2_cycle_next',next,b2member)).status,200);
 const feb=await ok('b2_cycle_next',next,uiToken,req);assert.deepEqual(await ok('b2_cycle_next',next,uiToken,req),feb);assert.notEqual((await gateway('b2_cycle_next',next,uiToken)).status,200);
 const sn=await ok('b2_snapshot',g,uiToken),row=sn.cycles.find(x=>x.id===feb.id);assert.equal(row.state,'draft');assert.equal(row.due,'2027-02-28');assert.equal(row.calendar_anchor,'2027-01-31');assert.equal(row.previous_cycle_id,first.id);assert.equal(row.plan_approved_by,null);assert(!sn.obligations.some(x=>x.cycle_id===feb.id));assert(!sn.turns.some(x=>x.cycle_id===feb.id));assert.notEqual((await gateway('b2_cycle_open',{...g,cycle_id:feb.id},uiToken)).status,200);
 // Exercise actual next-cycle transitions for all five other implemented frequencies.
 for(const [frequency,from,to] of [['daily','2028-02-28','2028-02-29'],['weekly','2027-12-29','2028-01-05'],['quarterly','2027-01-31','2027-04-30'],['semiannual','2027-08-31','2028-02-29'],['annual','2028-02-29','2029-02-28']]){
 const gg=await collectiveFixture('fixed','Fixture calendar '+frequency,'',frequency);
 const first=await ok('b2_cycle_create',{...gg,label:'Frequency '+frequency,mode:'fixed',amount_xaf:100,due:from,recurrence:frequency},uiToken),cc={...gg,cycle_id:first.id};
 await ok('b2_parts_set',{...cc,member_id:b2memberId,parts:1},uiToken);
 const turn=await ok('b2_turn_designate',{...cc,member_id:b2memberId,part_no:1,position:1},uiToken);
 await ok('b2_turn_plan_approve',cc,b2controller);await ok('b2_cycle_open',cc,uiToken);
 const ob=(await ok('b2_snapshot',gg,b2member)).obligations.find(x=>x.cycle_id===first.id);assert.equal(ob.due,from);
 const d=await ok('b2_declare',{...cc,obligation_id:ob.id,amount_xaf:100,method:'bank',reference:'FIXTURE-FREQ-'+frequency},b2member);
 await ok('b2_proof',{...cc,id:d.id,reason:'fixture'},b2member);await ok('b2_confirm',{...cc,id:d.id,reason:'fixture'},uiToken);await ok('b2_reconcile',{...cc,id:d.id,observed_xaf:100,reason:'fixture'},b2controller);await ok('b2_turn_remit',{...cc,id:turn.id,reason:'fixture'},b2controller);await ok('b2_turn_ack',{...cc,id:turn.id},b2member);await ok('b2_cycle_close_request',cc,uiToken);await ok('b2_cycle_close',cc,b2controller);
 const next=await ok('b2_cycle_next',{...cc,label:'Next '+frequency},uiToken);
 const snap=(await ok('b2_snapshot',gg,b2member)),row=snap.cycles.find(x=>x.id===next.id);assert.equal(row.due,to,frequency);assert.equal(row.state,'draft');assert.equal(row.calendar_anchor,from);assert.equal(row.previous_cycle_id,first.id);assert(!snap.obligations.some(x=>x.cycle_id===next.id));
 }
 });
 await check('B2_29_PLAN_REOPEN_EDIT_AND_REAPPROVAL',async()=>{
 const g={group_id:b2group},id=(await ok('b2_cycle_create',{...g,label:'Fixture editable plan',mode:'fixed',amount_xaf:100,due:'2027-01-01'},uiToken)).id,c={...g,cycle_id:id};
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:2},uiToken);
 const a=await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken),b=await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:2,position:2},uiToken);
 const edit={...c,id:a.id,position:2,reason:'fixture correction'};await ok('b2_turn_plan_approve',c,b2controller);
 assert.notEqual((await gateway('b2_turn_plan_edit',edit,uiToken)).status,200);assert.notEqual((await gateway('b2_turn_plan_reopen',{...c,reason:'fixture'},b2member)).status,200);
 await ok('b2_turn_plan_reopen',{...c,reason:'fixture corrected order'},uiToken);assert.notEqual((await gateway('b2_cycle_open',c,uiToken)).status,200);
 assert.notEqual((await gateway('b2_turn_plan_edit',edit,b2member)).status,200);await ok('b2_turn_plan_edit',edit,uiToken);
 let sn=await ok('b2_snapshot',g,b2member);assert.equal(sn.turns.find(x=>x.id===a.id).position,2);assert.equal(sn.turns.find(x=>x.id===b.id).position,1);
 assert.notEqual((await gateway('b2_turn_plan_approve',c,uiToken)).status,200);await ok('b2_turn_plan_approve',c,b2controller);
 const mandate=(await db.query("select id from public.cz_b1_mandates where group_id=$1 and member_id=$2 and role='controller' and state='accepted'",[b2group,b2controllerId])).rows[0].id;
 await ok('mandate_revoke',{group_id:b2group,target:mandate},uiToken);assert.notEqual((await gateway('b2_cycle_open',c,uiToken)).status,200);
 const m=await ok('mandate_offer',{group_id:b2group,target:b2controllerId,role:'controller'},uiToken);await ok('mandate_accept',{id:m.id,accept:true},b2controller);assert.notEqual(m.id,mandate);assert.notEqual((await gateway('b2_cycle_open',c,uiToken)).status,200);
 await ok('b2_turn_plan_reopen',{...c,reason:'fixture revoked reviewer'},uiToken);await ok('b2_turn_plan_approve',c,b2controller);assert.equal((await ok('b2_snapshot',g,b2member)).cycles.find(x=>x.id===id).plan_mandate_id,m.id);await ok('b2_cycle_open',c,uiToken);
 assert.notEqual((await gateway('b2_turn_plan_edit',edit,uiToken)).status,200);
 assert.equal((await ok('b2_snapshot',g,b2member)).cycles.find(x=>x.id===id).state,'open');
 });

 await check('B2_30_GOAL_PARTNER_CONSENT_ALLOCATION_AND_DOCUMENTARY_CLOSURE',async()=>{
 const g={group_id:b2group},c=bp(),d=await ok('b2_case_create',{...c,kind:'goal',label:'Fixture collective goal',category:'collective',amount_xaf:300,due:'2027-04-01',reviewer:b2controllerId,goal_access_rule:'Owner and consenting participant',goal_withdrawal_rule:'No withdrawal against COTIZ'},b2member),q={...c,id:d.id};
 assert.notEqual((await gateway('b2_goal_partner_offer',{...q,member_id:b2controllerId,partner_role:'both'},b2member)).status,200);
 const pre=(await db.query('select k.goal_access_rule is not null as access_set,k.goal_withdrawal_rule is not null as withdrawal_set,k.goal_partner is null as unassigned,exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=$2 and m.member_id=$3 and m.active and pp.verified and pp.phone_verified) as eligible from public.cz_b2_cases k where k.id=$1',[d.id,b2group,ownerId])).rows[0];assert.deepEqual(pre,{access_set:true,withdrawal_set:true,unassigned:true,eligible:true});
 assert.notEqual((await gateway('b2_goal_partner_offer',{...q,member_id:ownerId},b2member)).status,200);
 await ok('b2_goal_partner_offer',{...q,member_id:ownerId,partner_role:'both'},b2member);
 assert.notEqual((await gateway('b2_case_submit',q,b2member)).status,200);assert.notEqual((await gateway('b2_goal_partner_decide',{...q,state:'accepted'},b2member)).status,200);
 await ok('b2_goal_partner_decide',{...q,state:'accepted'},uiToken);
 const own=await ok('b2_schedule_add',{...q,due:'2027-02-01',amount_xaf:100},b2member),partner=await ok('b2_schedule_add',{...q,due:'2027-03-01',amount_xaf:200,member_id:ownerId},b2member);
 assert.notEqual((await gateway('b2_goal_partner_decide',{...q,state:'withdrawn'},uiToken)).status,200);
 // Consent must still be current when the owner submits the dossier.
 await db.query('update public.cz_b1_memberships set active=false where group_id=$1 and member_id=$2',[b2group,b2controllerId]);
 try{assert.notEqual((await gateway('b2_case_submit',q,b2member)).status,200)}finally{await db.query('update public.cz_b1_memberships set active=true where group_id=$1 and member_id=$2',[b2group,b2controllerId])}
 await ok('b2_case_submit',q,b2member);await ok('b2_case_review',{...q,state:'recorded'},b2controller);
 const sn=await ok('b2_snapshot',g,uiToken);assert(sn.cases.some(x=>x.id===d.id&&x.goal_partner_state==='accepted'&&x.financial_activity_enabled===false));assert(sn.case_schedule.some(x=>x.id===partner.id));assert(!sn.case_schedule.some(x=>x.id===own.id));
 assert.notEqual((await gateway('b2_schedule_declare',{...c,id:partner.id,amount_xaf:200},b2member)).status,200);
 for(const [id,amount,actor] of [[own.id,100,b2member],[partner.id,200,uiToken]]){const e=await ok('b2_schedule_declare',{...c,id,amount_xaf:amount},actor);await ok('b2_schedule_review',{...c,id:e.id,state:'confirmed'},b2controller)}
 await ok('b2_case_close',q,b2member);const row=(await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===d.id);assert.equal(row.state,'closed');assert.equal(Number(row.progress_xaf),300);
 assert.notEqual((await gateway('b2_snapshot',g,v.access_token)).status,200);
 });
 await check('B2_31_SOLIDARITY_PRIVATE_CATEGORY_AND_APPEAL_CONSENSUS',async()=>{
 const g={group_id:b2group},c=bp();
 const confidential={...c,kind:'solidarity',label:'never expose this narrative',solidarity_category:'health',amount_xaf:500,due:'2027-04-01',reviewer:b2controllerId,second_reviewer:ownerId};
 for(const patch of [{reviewer:b2memberId},{second_reviewer:b2memberId},{second_reviewer:b2controllerId},{reviewer:jwt(v.access_token).sub},{second_reviewer:jwt(v.access_token).sub}])assert.notEqual((await gateway('b2_case_create',{...confidential,...patch},b2member)).status,200);
 const d=await ok('b2_case_create',confidential,b2member),q={...c,id:d.id};
 const outsider=await reg('197'),otherToken=outsider.access_token,otherId=jwt(otherToken).sub;
 await db.query('update public.cz_b1_profiles set verified=true,phone_verified=true where id=$1',[otherId]);
 await db.query('insert into public.cz_b1_memberships(group_id,member_id,active) values($1,$2,true)',[b2group,otherId]);
 try{
  for(const token of [b2member,b2controller,uiToken]){
   const row=(await ok('b2_snapshot',g,token)).cases.find(x=>x.id===d.id);assert.equal(row.label,'Demande confidentielle');assert.equal(row.reviewer,b2controllerId);assert.equal(row.second_reviewer,ownerId);
   assert(!JSON.stringify(row).includes(confidential.label));
  }
  assert(!(await ok('b2_snapshot',g,otherToken)).cases.some(x=>x.id===d.id));
  for(const action of ['b2_case_submit','b2_case_review','b2_case_close','b2_solidarity_remit','b2_solidarity_ack','b2_solidarity_appeal','b2_solidarity_appeal_review'])assert.notEqual((await gateway(action,{...q,state:'recorded',amount_xaf:200},otherToken)).status,200);
  assert.notEqual((await gateway('b2_snapshot',g,v.access_token)).status,200);
 }finally{await db.query('update public.cz_b1_memberships set active=false where group_id=$1 and member_id=$2',[b2group,otherId]);await ok('logout',{},otherToken)}
 console.log('COTIZ_B2_SOLIDARITY_EXAMINER_CHOICE_AND_MEMBER_CONFIDENTIALITY_PASS');
 await db.query('update public.cz_b1_memberships set active=false where group_id=$1 and member_id=$2',[b2group,ownerId]);
 try{assert.notEqual((await gateway('b2_case_submit',q,b2member)).status,200)}finally{await db.query('update public.cz_b1_memberships set active=true where group_id=$1 and member_id=$2',[b2group,ownerId])}
 await ok('b2_case_submit',q,b2member);
 // A first vote must not be recorded when the second examiner has lost eligibility.
 await db.query('update public.cz_b1_memberships set active=false where group_id=$1 and member_id=$2',[b2group,ownerId]);
 try{assert.notEqual((await gateway('b2_case_review',{...q,state:'recorded',amount_xaf:300},b2controller)).status,200);assert.equal((await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===d.id).first_decision,null)}finally{await db.query('update public.cz_b1_memberships set active=true where group_id=$1 and member_id=$2',[b2group,ownerId])}
 await ok('b2_case_review',{...q,state:'recorded',amount_xaf:300},b2controller);await ok('b2_case_review',{...q,state:'refused',amount_xaf:0},uiToken);
 await ok('b2_solidarity_appeal',q,b2member);assert.notEqual((await gateway('b2_solidarity_appeal_review',{...q,amount_xaf:250},b2member)).status,200);
 await db.query('update public.cz_b1_memberships set active=false where group_id=$1 and member_id=$2',[b2group,ownerId]);
 try{assert.notEqual((await gateway('b2_solidarity_appeal_review',{...q,amount_xaf:250},b2controller)).status,200);assert.equal((await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===d.id).appeal_first_amount,null)}finally{await db.query('update public.cz_b1_memberships set active=true where group_id=$1 and member_id=$2',[b2group,ownerId])}
 await ok('b2_solidarity_appeal_review',{...q,amount_xaf:250},b2controller);assert.notEqual((await gateway('b2_solidarity_remit',{...q,amount_xaf:250},b2controller)).status,200);
 await ok('b2_solidarity_appeal_review',{...q,amount_xaf:250},uiToken);
 const row=(await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===d.id);assert.equal(row.state,'recorded');assert.equal(row.solidarity_category,'health');assert.equal(row.label,'Demande confidentielle');assert.equal(row.first_decision,'recorded');assert.equal(row.second_decision,'refused');assert(row.appeal_resolved_at);assert.equal(Number(row.aid_amount_xaf),250);
 await ok('b2_solidarity_remit',{...q,amount_xaf:250},b2controller);await ok('b2_solidarity_ack',q,b2member);await ok('b2_case_close',q,b2member);
 assert.equal((await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===d.id).state,'closed');
 // A second disagreement is a durable unresolved dispute, not a silently approved or refused aid.
 const conflict=await ok('b2_case_create',{...confidential,solidarity_category:'other'},b2member),cq={...c,id:conflict.id};
 await ok('b2_case_submit',cq,b2member);
 await ok('b2_case_review',{...cq,state:'recorded',amount_xaf:300},b2controller);
 await ok('b2_case_review',{...cq,state:'recorded',amount_xaf:200},uiToken);
 await ok('b2_solidarity_appeal',cq,b2member);
 await ok('b2_solidarity_appeal_review',{...cq,amount_xaf:100},b2controller);
 await ok('b2_solidarity_appeal_review',{...cq,amount_xaf:150},uiToken);
 const disputed=(await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===conflict.id);
 assert.equal(disputed.state,'disputed');assert.equal(disputed.appeal_resolved_at,null);assert.equal(Number(disputed.first_amount_xaf),300);assert.equal(Number(disputed.second_amount_xaf),200);assert.equal(Number(disputed.appeal_first_amount),100);assert.equal(Number(disputed.appeal_second_amount),150);
 for(const [action,token] of [['b2_case_close',b2member],['b2_solidarity_remit',b2controller],['b2_solidarity_ack',b2member],['b2_solidarity_appeal',b2member],['b2_solidarity_appeal_review',b2controller]])assert.notEqual((await gateway(action,{...cq,amount_xaf:100},token)).status,200);
 assert.deepEqual((await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===conflict.id),disputed);
 const mobileCtx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
 try{
  const p=await mobileCtx.newPage();await p.goto('http://127.0.0.1:4173/');
  await p.locator('input[name=phone]').first().fill('+237000000208');await p.locator('input[name=password]').fill(fixturePassword);
  const auth=p.waitForResponse(r=>r.url().includes(':4443/')&&r.request().method()==='POST'&&r.request().postDataJSON().action==='login');
  await p.getByRole('button',{name:'Continuer',exact:true}).click();assert.equal((await auth).status(),200);
  await p.getByRole('button',{name:'Cotisations et cycles',exact:true}).click();
  await p.getByTestId('cotiz-finance-group').selectOption(b2group);await p.getByTestId('cotiz-finance-cycle').selectOption(c.cycle_id);
  const appeal=p.getByTestId('finance-appeal-'+conflict.id);await appeal.waitFor();
  assert.equal(await appeal.textContent(),'Désaccord persistant — aucune remise autorisée');
  const card=appeal.locator('..');assert.match(await card.textContent(),/100 \/ 150 FCFA/);assert(!String(await card.textContent()).includes(confidential.label));
  await p.getByRole('button',{name:'Déconnexion',exact:true}).click();await p.getByRole('heading',{name:'Connexion',exact:true}).waitFor();
 }finally{await mobileCtx.close()}
 console.log('COTIZ_B2_SOLIDARITY_PERSISTENT_DISAGREEMENT_NO_REMIT_OR_CLOSE_PASS');
 console.log('COTIZ_B2_WEB_SOLIDARITY_DISAGREEMENT_VISIBLE_PASS');
 });

 await check('B2_32_CALENDAR_EXCEPTION_FREEZE_AND_ANCHOR_NO_DRIFT',async()=>{
 const g={group_id:b2group},id=(await ok('b2_cycle_create',{...g,label:'Fixture recurring exception',mode:'fixed',amount_xaf:100,due:'2027-01-31',recurrence:'monthly'},uiToken)).id,c={...g,cycle_id:id},q={...c,due:'2027-02-02',reason:'Fixture holiday adjustment'};
 assert.notEqual((await gateway('b2_calendar_exception',q,b2member)).status,200);
 assert.notEqual((await gateway('b2_calendar_exception',{...q,due:'2027-02-28'},uiToken)).status,200);
 assert.notEqual((await gateway('b2_calendar_exception',{...q,due:'2027-01-30'},uiToken)).status,200);
 const req=crypto.randomUUID(),ack=await ok('b2_calendar_exception',q,uiToken,req);assert.deepEqual(await ok('b2_calendar_exception',q,uiToken,req),ack);
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:1},uiToken);const turn=await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken);await ok('b2_turn_plan_approve',c,b2controller);
 assert.notEqual((await gateway('b2_calendar_exception',{...q,due:'2027-02-03'},uiToken)).status,200);await ok('b2_cycle_open',c,uiToken);
 const sn=await ok('b2_snapshot',g,b2member),row=sn.cycles.find(x=>x.id===id),ob=sn.obligations.find(x=>x.cycle_id===id);assert.equal(row.nominal_due,'2027-01-31');assert.equal(row.calendar_anchor,'2027-01-31');assert.equal(row.due,'2027-02-02');assert.equal(ob.due,'2027-02-02');assert.equal(row.calendar_exception_reason,q.reason);
 const d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:100,method:'bank',reference:'FIXTURE-EXCEPTION-JAN'},b2member);await ok('b2_proof',{...c,id:d.id,reason:'fixture'},b2member);await ok('b2_confirm',{...c,id:d.id,reason:'fixture'},uiToken);await ok('b2_reconcile',{...c,id:d.id,observed_xaf:100,reason:'fixture'},b2controller);await ok('b2_turn_remit',{...c,id:turn.id,reason:'fixture'},b2controller);await ok('b2_turn_ack',{...c,id:turn.id},b2member);await ok('b2_cycle_close_request',c,uiToken);await ok('b2_cycle_close',c,b2controller);
 const next=await ok('b2_cycle_next',{...c,label:'Fixture next without drift'},uiToken);const after=(await ok('b2_snapshot',g,b2member)).cycles.find(x=>x.id===next.id);assert.equal(after.due,'2027-02-28');assert.equal(after.nominal_due,'2027-02-28');assert.equal(after.calendar_exception_reason,null);
 });

 await check('B2_33_DECLARATION_EXPIRY_OPT_IN_AND_BATCH_RECONCILIATION',async()=>{
 const g={group_id:b2group},id=(await ok('b2_cycle_create',{...g,label:'Fixture expiry and batch',mode:'fixed',amount_xaf:100,due:'2027-04-01'},uiToken)).id,c={...g,cycle_id:id};
 assert.notEqual((await gateway('b2_expiry_policy',{...c,expiry_days:0},uiToken)).status,200);
 assert.notEqual((await gateway('b2_expiry_policy',{...c,expiry_days:1},b2member)).status,200);
 await ok('b2_expiry_policy',{...c,expiry_days:1},uiToken);
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:2},uiToken);
 for(let i=1;i<=2;i++)await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:i,position:i},uiToken);
 await ok('b2_turn_plan_approve',c,b2controller);assert.notEqual((await gateway('b2_expiry_policy',{...c,expiry_days:2},uiToken)).status,200);await ok('b2_cycle_open',c,uiToken);
 const obs=(await ok('b2_snapshot',g,b2member)).obligations.filter(x=>x.cycle_id===id),b=await ok('b2_declare_grouped',{...c,amount_xaf:200,method:'bank',reference:'FIXTURE-EXPIRY-GROUPED',allocations:obs.map(x=>({obligation_id:x.id,amount_xaf:100}))},b2member);
 const snap=await ok('b2_snapshot',g,b2member),items=snap.declarations.filter(x=>x.batch_id===b.id),[a,z]=items;assert.equal(items.length,2);
 const q={...c,id:a.id,reason:'Fixture expiry documentary'};
 assert.notEqual((await gateway('b2_expire',q,b2controller)).status,200);
 await db.query("update public.cz_b2_declarations set created_at=now()-interval '3 days' where id=any($1::uuid[])",[[a.id,z.id]]);
 await ok('b2_proof',{...c,id:z.id,reason:'Fixture proof received'},b2member);
 assert.notEqual((await gateway('b2_expire',{...q,id:z.id},b2controller)).status,200);assert.notEqual((await gateway('b2_expire',q,b2member)).status,200);
 const req=crypto.randomUUID(),ack=await ok('b2_expire',q,b2controller,req);assert.deepEqual(await ok('b2_expire',q,b2controller,req),ack);
 assert.notEqual((await gateway('b2_proof',q,b2member)).status,200);assert.notEqual((await gateway('b2_confirm',q,uiToken)).status,200);
 const receipt=await ok('b2_receipt',{...g,id:a.id},b2member);assert.equal(receipt.state,'expired');assert.equal(receipt.expiry_note,q.reason);assert.equal(receipt.expired_by,b2controllerId);assert(receipt.expired_at);assert.equal(receipt.corrections.length,0);
 await ok('b2_confirm',{...c,id:z.id,reason:'Fixture verified'},uiToken);
 let agg=(await ok('b2_snapshot',g,b2member)).payment_batches.find(x=>x.id===b.id);assert.equal(Number(agg.expired_xaf),100);assert.equal(Number(agg.confirmed_xaf),100);assert.equal(Number(agg.unreconciled_xaf),100);assert.equal(agg.fully_reconciled,false);
 await ok('b2_reconcile',{...c,id:z.id,observed_xaf:100,reason:'Fixture reconciled'},b2controller);
 agg=(await ok('b2_snapshot',g,b2member)).payment_batches.find(x=>x.id===b.id);assert.equal(Number(agg.reconciled_xaf),100);assert.equal(Number(agg.unreconciled_xaf),0);assert.equal(agg.fully_reconciled,false);
 const replacement=await ok('b2_declare',{...c,obligation_id:a.obligation_id,amount_xaf:100,method:'bank',reference:'FIXTURE-EXPIRY-NEW'},b2member);assert(replacement.id);assert.equal((await db.query("select count(*)::int n from public.cz_b2_ledger where source_id=$1",[a.id])).rows[0].n,0);
 assert.notEqual((await gateway('b2_snapshot',g,v.access_token)).status,200);
 });

 async function collectiveFixture(mode,rule,extraRules='',periodicity=dossier.periodicity,capacity=3){
 const group=(await ok('group_draft',{...dossier,name:'Fixture '+mode,capacity_max:capacity,capacity_target:capacity,beneficiary_method:mode,periodicity,meeting_vote_rules:rule,rules:'Fixture rules; COTIZ:B2:substitution=consent; '+extraRules},uiToken)).id,g={group_id:group};
 await ok('group_submit',g,uiToken);for(const state of ['completeness','analysis','approved'])await ok('group_review',{...g,state,reason:'fixture'},adminToken);await ok('group_activate',g,uiToken);
 for(const [id,token] of [[b2memberId,b2member],[b2controllerId,b2controller]]){const i=await ok('invite',{...g,target:id},uiToken);await ok('invite_accept',{id:i.id,version:1,accept_rules:true},token)}
 const m=await ok('mandate_offer',{...g,target:b2controllerId,role:'controller'},uiToken);await ok('mandate_accept',{id:m.id,accept:true},b2controller);return g;
 }
 async function planFixture(g,mode){const id=(await ok('b2_cycle_create',{...g,label:'Fixture '+mode,mode,amount_xaf:100,due:'2027-04-01'},uiToken)).id,c={...g,cycle_id:id};await ok('b2_parts_set',{...c,member_id:b2memberId,parts:1},uiToken);await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken);return c}
 await check('B2_34_COLLECTIVE_VOTE_FROZEN_PLAN_AND_QUORUM',async()=>{
 const g=await collectiveFixture('vote','COTIZ:B2:quorum=100;majority=67'),c=await planFixture(g,'vote');
 assert.notEqual((await gateway('b2_turn_plan_approve',c,b2controller)).status,200);await ok('b2_decision_publish',c,uiToken);
 assert.notEqual((await gateway('b2_parts_set',{...c,member_id:b2memberId,parts:2},uiToken)).status,200);assert.notEqual((await gateway('b2_decision_finalize',c,b2controller)).status,200);
 for(const token of [uiToken,b2member,b2controller])await ok('b2_decision_vote',{...c,state:'yes'},token);
 assert.notEqual((await gateway('b2_decision_vote',{...c,state:'no'},b2member)).status,200);assert.notEqual((await gateway('b2_decision_finalize',c,uiToken)).status,200);
 await ok('b2_decision_finalize',c,b2controller);const row=(await ok('b2_snapshot',g,b2member)).cycles.find(x=>x.id===c.cycle_id);assert.equal(row.decision_result.approved,true);assert.equal(row.decision_result.yes,3);assert.equal(row.own_vote,'yes');assert.equal(row.decision_ballots,undefined);
 await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const rejected=await planFixture(g,'vote');await ok('b2_decision_publish',rejected,uiToken);for(const [token,state] of [[uiToken,'no'],[b2member,'yes'],[b2controller,'abstain']])await ok('b2_decision_vote',{...rejected,state},token);await ok('b2_decision_finalize',rejected,b2controller);const rr=(await ok('b2_snapshot',g,b2member)).cycles.find(x=>x.id===rejected.cycle_id);assert.equal(rr.decision_result.approved,false);assert.notEqual((await gateway('b2_turn_plan_approve',rejected,b2controller)).status,200);assert.notEqual((await gateway('b2_cycle_open',rejected,uiToken)).status,200);
 const bypass=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',bypass,b2controller);assert.notEqual((await gateway('b2_cycle_open',bypass,uiToken)).status,200);
 // A group whose approved method is DRAW must not open a fixed cycle while the specialist review is absent.
 const lockedGroup=await collectiveFixture('random','Fixture draw locked');const fixedBypass=await planFixture(lockedGroup,'fixed');
 await ok('b2_turn_plan_approve',fixedBypass,b2controller);assert.notEqual((await gateway('b2_cycle_open',fixedBypass,uiToken)).status,200);
 });
 await check('B2_35_CONDITIONAL_PUBLISHED_RULE',async()=>{
 const g=await collectiveFixture('conditional','COTIZ:B2:condition=no_overdue'),draft=await planFixture(g,'conditional');
 const yesterday=(await db.query("select ((now() at time zone 'Africa/Douala')::date-1)::text d")).rows[0].d;
 await ok('b2_extra_obligation',{...draft,member_id:b2memberId,obligation_kind:'special',label:'Fixture draft not operational',amount_xaf:100,due:yesterday},uiToken);
 const c=await planFixture(g,'conditional');
 assert.notEqual((await gateway('b2_cycle_open',c,uiToken)).status,200);await ok('b2_decision_publish',c,uiToken);await ok('b2_decision_finalize',c,b2controller);await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const row=(await ok('b2_snapshot',g,b2member)).cycles.find(x=>x.id===c.cycle_id);assert.equal(row.state,'open');assert.equal(row.decision_result.criterion,'no_overdue');
 await db.query("update public.cz_b2_obligations set due=(now() at time zone 'Africa/Douala')::date-1 where cycle_id=$1",[c.cycle_id]);const late=await planFixture(g,'conditional');assert.notEqual((await gateway('b2_decision_publish',late,uiToken)).status,200);
 });

 await check('B2_36_SUBSTITUTE_CONSENT_AND_INDEPENDENT_ACK',async()=>{
 const g=await collectiveFixture('fixed','Fixture rule'),c=await planFixture(g,'fixed');
 await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const turn=(await ok('b2_snapshot',g,b2member)).turns.find(x=>x.cycle_id===c.cycle_id),q={...c,id:turn.id};
 await ok('b2_substitute_request',{...q,member_id:ownerId,reason:'Fixture temporary absence'},b2member);assert.notEqual((await gateway('b2_turn_remit',{...q,reason:'fixture'},b2controller)).status,200);assert.notEqual((await gateway('b2_substitute_decide',{...q,state:'consented'},b2member)).status,200);
 await ok('b2_substitute_decide',{...q,state:'consented'},uiToken);assert.notEqual((await gateway('b2_substitute_review',{...q,state:'approved'},uiToken)).status,200);await ok('b2_substitute_review',{...q,state:'approved'},b2controller);
 await ok('b2_turn_remit',{...q,reason:'fixture documentary delivery'},b2controller);assert.notEqual((await gateway('b2_turn_ack',q,b2member)).status,200);await ok('b2_turn_ack',q,uiToken);
 const row=(await ok('b2_snapshot',g,b2member)).turns.find(x=>x.id===turn.id);assert.equal(row.member_id,b2memberId);assert.equal(row.substitute_member,ownerId);assert.equal(row.substitution_state,'approved');assert(row.acknowledged_at);
 });

 await check('B2_37_NAXA_DUAL_SMS_DOCUMENTARY_RECONCILIATION',async()=>{
 const g=await collectiveFixture('fixed','Fixture rule','COTIZ:B2:sms_mtn=237000000901'),c=await planFixture(g,'fixed');
 await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===c.cycle_id),d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:100,method:'mtn_momo',reference:'FIXTURE-SMS-001'},b2member),q={...c,id:d.id,method:'mtn_momo',consent:'yes'};
 const debit='Votre paiement de 100 FCFA a Fixture (237000000901) a ete finalise a 2026-01-01 10:00:00. Identifiant de transaction financiere: FIXTURE-SMS-001';
 const credit='Vous avez recu 100 FCFA de Fixture (237000000902) sur votre compte mobile money a 2026-01-01 10:00:00. Identifiant de transaction financiere: FIXTURE-SMS-001';
 assert.notEqual((await gateway('b2_sms_debit',{...q,sms_text:debit,consent:'no'},b2member)).status,200);
 assert.notEqual((await gateway('b2_sms_debit',{...q,sms_text:debit.replace('000000901','000000903')},b2member)).status,200);
 assert.notEqual((await gateway('b2_sms_debit',{...q,sms_text:debit.replace('100 FCFA','101 FCFA')},b2member)).status,200);
 const request=crypto.randomUUID();const ack=await ok('b2_sms_debit',{...q,sms_text:debit},b2member,request);assert.deepEqual(await ok('b2_sms_debit',{...q,sms_text:debit},b2member,request),ack);
 assert.notEqual((await gateway('b2_sms_credit',{...q,sms_text:credit},b2member)).status,200);
 assert.notEqual((await gateway('b2_sms_reconcile',{...c,id:d.id,reason:'Fixture review'},b2controller)).status,200);
 await ok('b2_sms_credit',{...q,sms_text:credit},uiToken);
 const snap=await ok('b2_snapshot',g,b2member),row=snap.declarations.find(x=>x.id===d.id);assert.equal(row.state,'declared');assert.equal(row.sms_debit_received,true);assert.equal(row.sms_credit_received,true);assert.equal(row.sms_debit,undefined);assert(!JSON.stringify(snap).includes(debit));
 await ok('b2_proof',{...c,id:d.id,reason:'Fixture proof reviewed'},b2member);await ok('b2_confirm',{...c,id:d.id,reason:'Fixture human confirmation'},uiToken);
 assert.notEqual((await gateway('b2_sms_reconcile',{...c,id:d.id,reason:'Fixture review'},uiToken)).status,200);
 await ok('b2_sms_reconcile',{...c,id:d.id,reason:'Fixture independent pair review'},b2controller);
 const end=await ok('b2_snapshot',g,b2controller);assert(end.reconciliation.some(x=>x.declaration_id===d.id&&x.state==='matched'));assert(end.declarations.find(x=>x.id===d.id).sms_reconciled_at);
 const receipts=await db.query("select payload from public.cz_b1_receipts where actor=$1 and request_id=$2",[b2memberId,request]);assert(!JSON.stringify(receipts.rows).includes(debit));assert(!JSON.stringify(receipts.rows).includes('237000000901'));
 });

 await check('B2_38_PERSISTENT_PRIVATE_RECEIVER_NOTICE_AND_REVISION',async()=>{
 const g=await collectiveFixture('fixed','Fixture rule','COTIZ:B2:sms_mtn=237000000901'),c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===c.cycle_id);
 const payload={...c,obligation_id:ob.id,amount_xaf:100,method:'mtn_momo',reference:'FIXTURE-NOTICE-001'},request=crypto.randomUUID(),d=await ok('b2_declare',payload,b2member,request);assert.deepEqual(await ok('b2_declare',payload,b2member,request),d);
 const notices=async(token)=>(await ok('b2_snapshot',g,token)).receiver_notices.filter(x=>x.id===d.id);
 let rows=await notices(uiToken);assert.equal(rows.length,1);assert.equal(rows[0].kind,'declaration');assert.equal(rows[0].read,false);assert.equal(rows[0].action_required,true);assert.equal(rows[0].revision,1);assert.equal(rows[0].batch_id,null);assert.equal((await notices(b2member)).length,0);assert.equal((await notices(b2controller)).length,0);
 const q={...c,id:d.id,revision:1};assert.notEqual((await gateway('b2_receiver_notice_read',q,b2controller)).status,200);await ok('b2_receiver_notice_read',q,uiToken);rows=await notices(uiToken);assert.equal(rows[0].read,true);assert.equal(rows[0].action_required,true);
 const debit='Votre paiement de 100 FCFA a Fixture (237000000901) a ete finalise a 2026-01-01 10:00:00. Identifiant de transaction financiere: FIXTURE-NOTICE-001';
 const credit='Vous avez recu 100 FCFA de Fixture (237000000902) sur votre compte mobile money a 2026-01-01 10:00:00. Identifiant de transaction financiere: FIXTURE-NOTICE-001';
 await ok('b2_sms_debit',{...c,id:d.id,method:'mtn_momo',consent:'yes',sms_text:debit},b2member);rows=await notices(uiToken);assert.equal(rows.length,1);assert.equal(rows[0].kind,'sms_debit');assert.equal(rows[0].read,false);assert.equal(rows[0].revision,2);assert.notEqual((await gateway('b2_receiver_notice_read',q,uiToken)).status,200);
 await ok('b2_receiver_notice_read',{...q,revision:2},uiToken);assert.equal((await notices(uiToken))[0].action_required,true);
 await ok('b2_sms_credit',{...c,id:d.id,method:'mtn_momo',consent:'yes',sms_text:credit},uiToken);rows=await notices(uiToken);assert.equal(rows.length,1);assert.equal(rows[0].action_required,false);assert.equal(rows[0].payment_state,'declared');assert(!JSON.stringify(rows).includes(debit));assert(!JSON.stringify(rows).includes('237000000901'));
 });

 await check('B2_39_ARREARS_REOPEN_AND_SMS_EXPIRY_GUARD',async()=>{
 const g=await collectiveFixture('fixed','Fixture rule','COTIZ:B2:sms_mtn=237000000901'),c=await planFixture(g,'fixed');
 // Special draft obligations are not yet due in the operational register.
 const yesterday=(await db.query("select ((now() at time zone 'Africa/Douala')::date-1)::text d")).rows[0].d;
 const special=await ok('b2_extra_obligation',{...c,member_id:b2memberId,obligation_kind:'special',label:'Fixture arrears special',amount_xaf:100,due:yesterday},uiToken);
 let sn=await ok('b2_snapshot',g,b2member);assert.equal(sn.obligations.find(x=>x.id===special.id).overdue,false);assert.equal(sn.obligations.find(x=>x.id===special.id).days_late,0);
 await ok('b2_expiry_policy',{...c,expiry_days:1},uiToken);await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 sn=await ok('b2_snapshot',g,b2member);assert.equal(sn.obligations.find(x=>x.id===special.id).overdue,true);assert.equal(sn.obligations.find(x=>x.id===special.id).days_late,1);
 const reminderPayload={...c,id:special.id,stage:'overdue'},firstReadRequest=crypto.randomUUID();
 const firstRead=await ok('b2_reminder_read',reminderPayload,b2member,firstReadRequest);
 assert.equal((await ok('b2_snapshot',g,b2member)).reminders.find(x=>x.id===special.id).read,true);
 const d=await ok('b2_declare',{...c,obligation_id:special.id,amount_xaf:100,method:'mtn_momo',reference:'FIXTURE-SMS-EXPIRY'},b2member),q={...c,id:d.id,reason:'Fixture independent review'};
 const debit='Votre paiement de 100 FCFA a Fixture (237000000901) a ete finalise a 2026-01-01 10:00:00. Identifiant de transaction financiere: FIXTURE-SMS-EXPIRY';
 await ok('b2_sms_debit',{...c,id:d.id,method:'mtn_momo',consent:'yes',sms_text:debit},b2member);
 await db.query("update public.cz_b2_declarations set created_at=now()-interval '3 days' where id=$1",[d.id]);
 assert.notEqual((await gateway('b2_expire',q,b2controller)).status,200);
 await ok('b2_proof',q,b2member);await ok('b2_confirm',q,uiToken);
 sn=await ok('b2_snapshot',g,b2member);assert.equal(sn.obligations.find(x=>x.id===special.id).overdue,false);assert.equal(Number(sn.obligations.find(x=>x.id===special.id).remaining_xaf),0);
 await ok('b2_reverse',q,b2controller);sn=await ok('b2_snapshot',g,b2member);assert.equal(sn.obligations.find(x=>x.id===special.id).overdue,true);assert.equal(Number(sn.obligations.find(x=>x.id===special.id).remaining_xaf),100);assert.equal(sn.reminders.find(x=>x.id===special.id).stage,'overdue');
 assert.equal(sn.reminders.find(x=>x.id===special.id).read,false);
 assert.deepEqual(await ok('b2_reminder_read',reminderPayload,b2member,firstReadRequest),firstRead);
 assert.equal((await ok('b2_snapshot',g,b2member)).reminders.find(x=>x.id===special.id).read,false);
 await ok('b2_reminder_read',reminderPayload,b2member);await ok('b2_reminder_read',reminderPayload,b2member);
 assert.equal((await ok('b2_snapshot',g,b2member)).reminders.find(x=>x.id===special.id).read,true);
 const events=(await db.query('select revision::int as revision from public.cz_b2_reminder_reads where obligation_id=$1 order by revision',[special.id])).rows;assert.deepEqual(events,[{revision:0},{revision:1}]);
 assert.equal((await ok('b2_snapshot',g,uiToken)).receiver_notices.find(x=>x.id===d.id).can_submit_credit,false);
 });

 await check('B2_40_WEIGHTED_BALLOT_CONCURRENCY_AND_SCOPE',async()=>{
 const g=await collectiveFixture('vote','COTIZ:B2:quorum=100;majority=60;weight=parts'),c={...g,cycle_id:(await ok('b2_cycle_create',{...g,label:'Fixture weighted vote',mode:'vote',amount_xaf:100,due:'2027-04-01'},uiToken)).id};
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:1},uiToken);await ok('b2_parts_set',{...c,member_id:b2controllerId,parts:2},uiToken);await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken);
 assert.notEqual((await gateway('b2_parts_set',{...c,member_id:b2controllerId,parts:3},uiToken)).status,200);
 for(let n=1;n<=2;n++)await ok('b2_turn_designate',{...c,member_id:b2controllerId,part_no:n,position:n+1},uiToken);
 await ok('b2_decision_publish',c,uiToken);
 assert.notEqual((await gateway('b2_decision_vote',{...c,state:'yes'},uiToken)).status,200);
 const votes=await Promise.all([gateway('b2_decision_vote',{...c,state:'yes'},b2controller),gateway('b2_decision_vote',{...c,state:'yes'},b2controller)]);
 assert.equal(votes.filter(x=>x.status===200).length,1);
 await ok('b2_decision_vote',{...c,state:'no'},b2member);
 assert.notEqual((await gateway('b2_decision_vote',{...c,state:'yes'},b2member)).status,200);
 await ok('b2_decision_finalize',c,b2controller);
 const row=(await ok('b2_snapshot',g,b2member)).cycles.find(x=>x.id===c.cycle_id);assert.equal(Number(row.total_vote_weight),3);assert.equal(Number(row.cast_vote_weight),3);assert.equal(Number(row.decision_result.yes),2);assert.equal(row.decision_ballots,undefined);assert.equal(row.decision_weights,undefined);
 await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);const opened=(await ok('b2_snapshot',g,b2member)).cycles.find(x=>x.id===c.cycle_id);assert.equal(opened.state,'open');
 });
 await check('B2_41_STATEMENT_CSV_PREVIEW_IMPORT_AND_PERMISSIONS',async()=>{
 const g=await collectiveFixture('fixed','Fixture rule'),c=await planFixture(g,'fixed');
 await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===c.cycle_id);
 const d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:100,method:'bank',reference:'FIXTURE-CSV-001'},b2member);await ok('b2_proof',{...c,id:d.id,reason:'Fixture proof'},b2member);await ok('b2_confirm',{...c,id:d.id,reason:'Fixture confirmation'},uiToken);
 const row=d.id+',FIXTURE-CSV-001,100,2026-01-01,"Fixture, verified"';
 const csv='id,reference,observed_xaf,statement_date,proof_note\n'+row+'\n',p={...c,file_name:'fixture.csv',file_data:Buffer.from(csv).toString('base64')};
 assert.notEqual((await gateway('b2_statement_preview',p,b2member)).status,200);
 const result=await ok('b2_statement_preview',p,b2controller);assert.equal(result.entries.length,1);assert.equal(result.entries[0].observed_xaf,100);
 assert.notEqual((await gateway('b2_statement_preview',{...p,file_data:Buffer.from(csv+row+'\n').toString('base64')},b2controller)).status,200);
 assert(!(await ok('b2_snapshot',g,b2controller)).reconciliation.some(x=>x.declaration_id===d.id));
 await ok('b2_statement_import',{...c,entries:result.entries},b2controller);assert((await ok('b2_snapshot',g,b2controller)).reconciliation.some(x=>x.declaration_id===d.id&&x.state==='matched'));
 });
 await check('B2_42_RESTITUTION_LEDGER_NET_OBLIGATION_AND_REPLAY',async()=>{
 const g=await collectiveFixture('fixed','Fixture rule','COTIZ:B2:restitution=documentary; COTIZ:B2:restitution_effect=reopen'),c=await planFixture(g,'fixed');
 await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===c.cycle_id);
 const d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:100,method:'bank',reference:'FIXTURE-REFUND-001'},b2member);await ok('b2_proof',{...c,id:d.id,reason:'Fixture proof'},b2member);await ok('b2_confirm',{...c,id:d.id,reason:'Fixture confirmation'},uiToken);
 const req=await ok('b2_restitution_request',{...c,id:d.id,amount_xaf:30,reason:'Fixture refund',effect:'reopen'},b2member);
 const p={...c,id:req.id,state:'recorded',reason:'Fixture independent review'},id=crypto.randomUUID();assert.notEqual((await gateway('b2_restitution_review',p,uiToken)).status,200);
 const ack=await ok('b2_restitution_review',p,b2controller,id);assert.deepEqual(await ok('b2_restitution_review',p,b2controller,id),ack);
 const sn=await ok('b2_snapshot',g,b2controller);assert.equal(Number(sn.obligations.find(x=>x.id===ob.id).remaining_xaf),30);assert.equal(sn.ledger.filter(x=>x.restitution_id===req.id).length,1);assert.equal(Number(sn.declarations.find(x=>x.id===d.id).restituted_xaf),30);
 assert.notEqual((await gateway('b2_restitution_request',{...c,id:d.id,amount_xaf:71,reason:'Fixture exceeds maximum'},b2member)).status,200);
 });
 await check('B2_43_GOAL_WITHDRAWAL_REASSIGNMENT_AND_ACCESS',async()=>{
 const g=await collectiveFixture('fixed','Fixture rule'),c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const d=await ok('b2_case_create',{...c,kind:'goal',label:'Fixture withdrawal',category:'collective',amount_xaf:100,due:'2027-04-01',reviewer:b2controllerId,goal_access_rule:'Owner and partner',goal_withdrawal_rule:'remaining_to_owner'},b2member),q={...c,id:d.id};
 await ok('b2_goal_partner_offer',{...q,member_id:ownerId,partner_role:'both'},b2member);await ok('b2_goal_partner_decide',{...q,state:'accepted'},uiToken);
 const schedule=await ok('b2_schedule_add',{...q,due:'2027-03-01',amount_xaf:100,member_id:ownerId},b2member);
 assert.notEqual((await gateway('b2_goal_withdraw_request',{...q,reason:'Owner cannot withdraw partner'},b2member)).status,200);
 const w=await ok('b2_goal_withdraw_request',{...q,reason:'Fixture withdrawal'},uiToken),review={...c,id:w.id,state:'approved',reason:'Fixture independent review'};
 assert.notEqual((await gateway('b2_goal_withdraw_review',review,b2member)).status,200);assert.notEqual((await gateway('b2_case_submit',q,b2member)).status,200);
 await ok('b2_goal_withdraw_review',review,b2controller);
 const sn=await ok('b2_snapshot',g,b2member);assert.equal(sn.cases.find(x=>x.id===d.id).goal_partner_state,'withdrawn');assert.equal(Number(sn.case_schedule.find(x=>x.id===schedule.id).released_xaf),100);assert(sn.case_schedule.some(x=>x.case_id===d.id&&x.contributor===b2memberId&&Number(x.amount_xaf)===100));
 });
 await check('B2_44_CM_HOLIDAY_AUTOMATION_AND_LUNAR_LOCK',async()=>{
 const g=await collectiveFixture('fixed','Fixture rule','COTIZ:B2:holiday_policy=next_open_day; COTIZ:B2:holiday_calendar=CM','monthly');
 const id=(await ok('b2_cycle_create',{...g,label:'Fixture national holiday',mode:'fixed',amount_xaf:100,due:'2027-05-20',recurrence:'monthly'},uiToken)).id;
 const sn=await ok('b2_snapshot',g,b2member),row=sn.cycles.find(x=>x.id===id);assert.equal(row.nominal_due,'2027-05-20');assert.equal(row.due,'2027-05-21');assert.equal(row.national_calendar_version,'CM-2026-11-30');
 const lunar=(await ok('b2_cycle_create',{...g,label:'Fixture lunar pending',mode:'fixed',amount_xaf:100,due:'2027-03-10',recurrence:'monthly'},uiToken)).id;
 assert.equal((await ok('b2_snapshot',g,b2member)).cycles.find(x=>x.id===lunar).national_calendar_pending,true);assert.notEqual((await gateway('b2_cycle_open',{...g,cycle_id:lunar},uiToken)).status,200);
 });
 await check('B2_45_SMS_DEVICE_CAPTURE_DEFAULT_DENIAL',async()=>{
 const g=await collectiveFixture('fixed','Fixture rule','COTIZ:B2:sms_mtn=237000000901'),c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===c.cycle_id),d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:100,method:'mtn_momo',reference:'FIXTURE-SMS-DEVICE'},b2member);
 const p={...c,id:d.id,method:'mtn_momo',capture_source:'device',consent:'yes',sms_text:'Votre paiement de 100 FCFA a Fixture (237000000901) a ete finalise a 2026-01-01 10:00:00. Identifiant de transaction financiere: FIXTURE-SMS-DEVICE'};
 assert.notEqual((await gateway('b2_sms_debit',p,b2member)).status,200);assert.equal((await ok('b2_snapshot',g,b2member)).sms_capture_enabled,false);assert.equal((await ok('b2_snapshot',g,b2member)).declarations.find(x=>x.id===d.id).sms_debit_received,false);
 await ok('b2_sms_debit',{...p,capture_source:'manual'},b2member);
 });

 await check('B2_46_DRAW_MEETING_PHYSICAL_ASSISTED_PUBLICATION_AND_CONTEST',async()=>{
 const g=await collectiveFixture('random','Fixture meeting decision');
 for(const method of ['physical','assisted']){
 const c={...g,cycle_id:(await ok('b2_cycle_create',{...g,label:'DRAW '+method,mode:'random',amount_xaf:100,due:'2027-04-01'},uiToken)).id};
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:2},uiToken);await ok('b2_parts_set',{...c,member_id:b2controllerId,parts:1},uiToken);
 assert.notEqual((await gateway('b2_cycle_open',c,uiToken)).status,200);await ok('b2_draw_freeze',{...c,reason:'Registre des parts valide en reunion'},uiToken);
 assert.notEqual((await gateway('b2_parts_set',{...c,member_id:b2memberId,parts:3},uiToken)).status,200);
 const order=[{member_id:b2controllerId,part_no:1},{member_id:b2memberId,part_no:2},{member_id:b2memberId,part_no:1}];
 const payload={...c,draw_method:method,meeting_date:'2026-11-30',reason:'Decision verbale fixture',adopted:'yes',...(method==='physical'?{draw_order:order}:{})};
 assert.notEqual((await gateway('b2_draw_record',{...payload,adopted:'no'},uiToken)).status,200);
 if(method==='physical')assert.notEqual((await gateway('b2_draw_record',{...payload,draw_order:[order[0],order[0],order[1]]},uiToken)).status,200);
 await ok('b2_draw_record',payload,uiToken);assert.notEqual((await gateway('b2_draw_record',payload,uiToken)).status,200);
 assert.notEqual((await gateway('b2_draw_approve',c,uiToken)).status,200);await ok('b2_draw_contest',{...c,reason:'Fixture contest'},b2member);assert.notEqual((await gateway('b2_draw_approve',c,b2controller)).status,200);
 const row=()=>ok('b2_snapshot',g,b2member).then(x=>x.cycles.find(y=>y.id===c.cycle_id));
 const disputed=await row();await ok('b2_draw_resolve',{...c,id:disputed.draw_record.contests[0].id,reason:'Decision reunion fixture'},b2controller);
 await ok('b2_draw_approve',c,b2controller);const final=await row();assert.equal(final.draw_record.state,'official');assert.equal(final.draw_record.order.length,3);
 if(method==='physical')assert.deepEqual(final.draw_record.order.map(({member_id,part_no})=>({member_id,part_no})),order);
 const actual=(await db.query('select member_id,part_no from public.cz_b2_turns where cycle_id=$1 order by position',[c.cycle_id])).rows;assert.deepEqual(actual,final.draw_record.order.map(({member_id,part_no})=>({member_id,part_no})));
 if(method==='physical'){const revised=[order[2],order[0],order[1]];await ok('b2_draw_rectify',{...payload,draw_order:revised,reason:'Correction adoptee en reunion'},uiToken);assert.notEqual((await gateway('b2_cycle_open',c,uiToken)).status,200);await ok('b2_draw_approve',c,b2controller);const changed=await row();assert.equal(changed.draw_record.state,'official');assert.ok(changed.draw_history.some(x=>x.record.publication_id===final.draw_record.publication_id));assert.deepEqual(changed.draw_record.order.map(({member_id,part_no})=>({member_id,part_no})),revised);}else assert.notEqual((await gateway('b2_draw_rectify',payload,uiToken)).status,200);
 await ok('b2_cycle_open',c,uiToken);if(method==='physical'){await ok('b2_draw_rectify',{...payload,reason:'Rectification apres ouverture avant remise'},uiToken);await ok('b2_draw_approve',c,b2controller);}else assert.notEqual((await gateway('b2_draw_rectify',payload,uiToken)).status,200);assert.notEqual((await gateway('b2_snapshot',g,v.access_token)).status,200);
 }
 console.log('COTIZ_DRAW_INTERNAL_MEETING_PHYSICAL_ASSISTED_PUBLICATION_PASS');
 });

 await check('B2_47_DRAW_BROWSER_OFFICIAL_MINUTES_AND_MEMBER_RIGHTS',async()=>{
 const g=await collectiveFixture('random','Fixture browser DRAW meeting');const c={...g,cycle_id:(await ok('b2_cycle_create',{...g,label:'DRAW browser',mode:'random',amount_xaf:100,due:'2027-04-01'},uiToken)).id};
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:2},uiToken);await ok('b2_parts_set',{...c,member_id:b2controllerId,parts:1},uiToken);
 async function drawPage(n){const x=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},acceptDownloads:true});const p=await x.newPage();await p.goto('http://127.0.0.1:4173/');await p.locator('input[name=phone]').first().fill('+237000000'+n);await p.locator('input[name=password]').fill(fixturePassword);await p.getByRole('button',{name:'Continuer',exact:true}).click();await p.getByRole('button',{name:'Cotisations et cycles',exact:true}).click();await p.getByTestId('cotiz-finance-group').selectOption(g.group_id);await p.getByTestId('cotiz-finance-cycle').selectOption(c.cycle_id);return {x,p,d:p.getByRole('region',{name:'COTIZ DRAW'})}}
 const owner=await drawPage('101');try{
  const section=owner.d;await section.getByLabel('Motif selon le règlement et la réunion').fill('Registre des parts adopté en réunion');await section.getByRole('button',{name:'Figer les parts',exact:true}).click();await section.getByText(/Liste figée/).waitFor();
  const ranks=section.locator('input[type=number]');assert.equal(await ranks.count(),3);for(let i=0;i<3;i++)await ranks.nth(i).fill(String(i+1));
  await section.getByLabel('Date de réunion').fill('2026-11-30');await section.getByLabel('Décision verbale / motif').fill('Tirage physique adopté en réunion');await section.getByRole('checkbox').check();await section.getByRole('button',{name:'Enregistrer pour validation',exact:true}).click();await section.getByText(/À valider/).waitFor();
  assert.equal(await section.getByRole('button',{name:'Confirmer le résultat adopté en réunion et publier',exact:true}).count(),0);
 }finally{await owner.x.close()}
 const controller=await drawPage('209');try{
  await controller.d.getByRole('button',{name:'Confirmer le résultat adopté en réunion et publier',exact:true}).click();await controller.d.getByText(/Officiel — validé en réunion/).waitFor();
 }finally{await controller.x.close()}
 const member=await drawPage('208');try{
  await member.d.getByText(/Officiel — validé en réunion/).waitFor();
  const downloadPromise=member.p.waitForEvent('download');await member.d.getByRole('button',{name:'Télécharger le PV',exact:true}).click();const download=await downloadPromise;assert.match(download.suggestedFilename(),/^COTIZ-DRAW-.*\.pdf$/);const saved=await download.path();assert.equal(fs.readFileSync(saved).subarray(0,4).toString(),'%PDF');
  await member.d.getByLabel('Contestation').fill('Recours de réunion depuis un nouveau navigateur');await member.d.getByRole('button',{name:'Signaler une erreur',exact:true}).click();await member.d.getByText(/Recours de réunion depuis un nouveau navigateur/).waitFor();
  assert.equal(await member.d.getByRole('button',{name:'Figer les parts',exact:true}).count(),0);
 }finally{await member.x.close()}
 console.log('COTIZ_DRAW_BROWSER_MEETING_AND_PDF_PASS');
 });

 await check('B2_48_REGISTER_DATE_SCOPE_AND_COMMERCIAL_SEPARATION',async()=>{
 const g=await collectiveFixture('fixed','Fixture registry'),c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===c.cycle_id);
 const d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:100,method:'cash',reference:'FIXTURE-REGISTRY-48'},b2member);
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const day={...g,from_date:date,through_date:date};
 for(const token of [b2member,b2controller,uiToken]){const register=await ok('b2_receipt_register',day,token);assert.equal(register.purpose,'tontine_contribution');assert.equal(register.custody,false);assert(register.rows.some(x=>x.id===d.id));assert(!JSON.stringify(register).includes('FIXTURE-REGISTRY-48'))}
 assert.notEqual((await gateway('b2_receipt_register',day,v.access_token)).status,200);
 assert.notEqual((await gateway('b2_receipt_register',{...g,from_date:'2027-01-02',through_date:'2027-01-01'},b2member)).status,200);
 assert.notEqual((await gateway('b2_receipt_register',{...g,from_date:'2024-01-01',through_date:'2027-01-01'},b2member)).status,200);
 assert.notEqual((await gateway('b2_receipt_register',{...g,from_date:'2027-02-30',through_date:'2027-03-01'},b2member)).status,200);
 const boundary=await ok('b2_receipt_register',{...g,from_date:'2000-01-01',through_date:'2001-01-01'},b2member);assert.equal(boundary.rows.length,0);
 assert.notEqual((await gateway('b2_receipt_register',{...g,from_date:'2000-01-01',through_date:'2001-01-02'},b2member)).status,200);
 const empty=await ok('b2_receipt_register',{...g,from_date:'2000-01-01',through_date:'2000-01-01'},b2member);assert.equal(empty.rows.length,0);
 const receipt=await ok('b2_receipt',{...g,id:d.id},b2member);assert.equal(receipt.purpose,'tontine_contribution');assert.equal(receipt.custody,false);assert.equal(receipt.payment_timing,'anticipated');
 });
 await check('B2_49_CONDITIONAL_INTERIM_CLOSURE_AND_INDEPENDENT_REVIEW',async()=>{
 const g=await collectiveFixture('fixed','Fixture provisional closure','COTIZ:B2:conditional_close=yes'),c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 assert.notEqual((await gateway('b2_conditional_close_request',{...c,reason:'Fixture unauthorized member'},b2member)).status,200);
 const d=await ok('b2_conditional_close_request',{...c,reason:'Fixture interim meeting report'},uiToken);
 assert.notEqual((await gateway('b2_conditional_close_review',{...c,id:d.id,state:'approved',reason:'Self review forbidden'},uiToken)).status,200);
 const s=await ok('b2_snapshot',g,b2controller);assert.equal(s.cycles.find(x=>x.id===c.cycle_id).state,'open');assert(s.conditional_reports.some(x=>x.id===d.id&&x.report.provisional===true&&x.report.custody===false&&x.report.unpaid_obligations.length>0));
 assert.notEqual((await gateway('b2_cycle_close',c,b2controller)).status,200);
 await ok('b2_conditional_close_review',{...c,id:d.id,state:'approved',reason:'Fixture independent interim review'},b2controller);
 const z=await ok('b2_snapshot',g,b2controller);assert.equal(z.cycles.find(x=>x.id===c.cycle_id).state,'open');
 });

 await check('B2_50_REAL_XLSX_JSON_AND_REJECT_UNSAFE_WORKBOOK',async()=>{
 const g=await collectiveFixture('fixed','Fixture spreadsheet'),c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===c.cycle_id);
 const d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:100,method:'bank',reference:'FIXTURE-XLSX-050'},b2member);await ok('b2_proof',{...c,id:d.id,reason:'Fixture proof'},b2member);await ok('b2_confirm',{...c,id:d.id,reason:'Fixture confirmation'},uiToken);
 const row={id:d.id,reference:'FIXTURE-XLSX-050',observed_xaf:100,statement_date:'2026-01-01',proof_note:'Fixture Excel row'};
 const make=(flag='ok',date1904=false)=>require('node:child_process').execFileSync('python3',['-c',[
 'import io,sys,json,zipfile,datetime,xml.sax.saxutils as u',
 'r=json.loads(sys.argv[1]); flag=sys.argv[2]; old=sys.argv[3]=="true"; b=io.BytesIO()',
 'names=["id","reference","observed_xaf","statement_date","proof_note"]',
 'def cell(a,v): return "<c r=\\""+a+"\\" t=\\"inlineStr\\"><is><t>"+u.escape(str(v))+"</t></is></c>"',
 'head="".join(cell(chr(65+i)+"1",v) for i,v in enumerate(names))',
 'n=(datetime.date.fromisoformat(r["statement_date"])-datetime.date(1904,1,1) if old else datetime.date.fromisoformat(r["statement_date"])-datetime.date(1899,12,30)).days',
 'cells=cell("A2",r["id"])+cell("B2",r["reference"])+"<c r=\\"C2\\">"+("<f>50+50</f>" if flag=="formula" else "")+"<v>100</v></c><c r=\\"D2\\"><v>"+str(n)+"</v></c>"+cell("E2",r["proof_note"])',
 'sheet="<worksheet xmlns=\\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\\"><sheetData><row r=\\"1\\">"+head+"</row><row r=\\"2\\">"+cells+"</row>"+("<row r=\\"3\\">"+cells.replace("2\\"","3\\"")+"</row>" if flag=="duplicate" else "")+"</sheetData></worksheet>"',
 'with zipfile.ZipFile(b,"w",zipfile.ZIP_DEFLATED) as z:',
 ' z.writestr("[Content_Types].xml","<Types xmlns=\\"http://schemas.openxmlformats.org/package/2006/content-types\\"><Default Extension=\\"rels\\" ContentType=\\"application/vnd.openxmlformats-package.relationships+xml\\"/><Default Extension=\\"xml\\" ContentType=\\"application/xml\\"/><Override PartName=\\"/xl/workbook.xml\\" ContentType=\\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\\"/><Override PartName=\\"/xl/worksheets/sheet1.xml\\" ContentType=\\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\\"/></Types>")',
 ' z.writestr("_rels/.rels","<Relationships xmlns=\\"http://schemas.openxmlformats.org/package/2006/relationships\\"><Relationship Id=\\"rId1\\" Type=\\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\\" Target=\\"xl/workbook.xml\\"/></Relationships>")',
 ' z.writestr("xl/workbook.xml","<workbook xmlns=\\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\\" xmlns:r=\\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\\"><workbookPr date1904=\\""+("1" if old else "0")+"\\"/><sheets><sheet name=\\"Statement\\" sheetId=\\"1\\" r:id=\\"rId1\\"/></sheets></workbook>")',
 ' z.writestr("xl/_rels/workbook.xml.rels","<Relationships xmlns=\\"http://schemas.openxmlformats.org/package/2006/relationships\\"><Relationship Id=\\"rId1\\" Type=\\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\\" Target=\\"worksheets/sheet1.xml\\"/></Relationships>")',
 ' z.writestr("xl/worksheets/sheet1.xml",sheet)',
 'sys.stdout.buffer.write(b.getvalue())'].join('\n'),JSON.stringify(row),flag,String(date1904)]).toString('base64');
 const file={...c,file_name:'fixture.xlsx',file_data:make()};
 for(const token of [uiToken,b2member,v.access_token])assert.notEqual((await gateway('b2_statement_preview',file,token)).status,200);
 for(const flag of ['formula','duplicate'])assert.notEqual((await gateway('b2_statement_preview',{...file,file_data:make(flag)},b2controller)).status,200);
 const preview=await ok('b2_statement_preview',file,b2controller);assert.deepEqual(preview.entries,[row]);
 assert.deepEqual((await ok('b2_statement_preview',{...file,file_data:make('ok',true)},b2controller)).entries,[row]);
 assert.deepEqual((await ok('b2_statement_preview',{...file,file_name:'fixture.json',file_data:Buffer.from(JSON.stringify([row])).toString('base64')},b2controller)).entries,[row]);
 assert(!(await ok('b2_snapshot',g,b2controller)).reconciliation.some(x=>x.declaration_id===d.id));
 await ok('b2_statement_import',{...c,entries:preview.entries},b2controller);
 assert((await ok('b2_snapshot',g,b2controller)).reconciliation.some(x=>x.declaration_id===d.id&&x.state==='matched'));
 console.log('COTIZ_B2_REAL_XLSX_1900_1904_JSON_AND_NEGATIVE_PASS');
 });
 await check('B2_51_CASH_HANDOVER_FRESH_INVENTORY_AND_ACCOUNT_MAPPING',async()=>{
 const g=await collectiveFixture('fixed','Fixture handover'),c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const box=(await ok('b2_cash_create',{...c,label:'Fixture handover',cash_kind:'ordinary',member_id:ownerId},uiToken)).id,q={...c,cashbox_id:box,reason:'Fixture cash handover'};
 const expected=[];
 for(const [kind,dir,amount,debit,credit] of [['advance','in',100,'cash_documentary','advances_received'],['penalty','in',20,'cash_documentary','penalties'],['regularization','in',30,'cash_documentary','regularizations_received'],['expense','out',10,'expenses','cash_documentary']]){
 const z=await ok('b2_cash_propose',{...q,movement_kind:kind,direction:dir,amount_xaf:amount},uiToken);await ok('b2_cash_review',{...q,id:z.id,state:'confirmed'},b2controller);expected.push({id:z.id,debit,credit,amount});
 }
 const p=await ok('b2_cash_delegate_request',{...q,member_id:b2memberId},uiToken);
 assert.notEqual((await gateway('b2_cash_delegate_accept',{...c,id:p.id,state:'accepted'},uiToken)).status,200);
 await ok('b2_cash_delegate_accept',{...c,id:p.id,state:'accepted'},b2member);
 assert.notEqual((await gateway('b2_cash_delegate_review',{...c,id:p.id,state:'approved'},b2controller)).status,200);
 const count=await ok('b2_cash_count',{...q,observed_xaf:140},uiToken);await ok('b2_cash_count_review',{...q,id:count.id},b2controller);
 assert.notEqual((await gateway('b2_cash_delegate_review',{...c,id:p.id,state:'approved'},uiToken)).status,200);
 await ok('b2_cash_delegate_review',{...c,id:p.id,state:'approved'},b2controller);
 const sn=await ok('b2_snapshot',g,b2member);assert.equal(sn.cashboxes.find(x=>x.id===box).responsible,b2memberId);assert.equal(Number(sn.cashboxes.find(x=>x.id===box).documented_balance_xaf),140);
 for(const e of expected){const z=sn.documentary_accounts.find(x=>x.id===e.id);assert(z);assert.equal(z.debit,e.debit);assert.equal(z.credit,e.credit);assert.equal(Number(z.amount_xaf),e.amount);assert.equal(z.custody,false)}
 assert.notEqual((await gateway('b2_cash_delegate_review',{...c,id:p.id,state:'approved'},b2controller)).status,200);
 const movement=await ok('b2_cash_propose',{...q,movement_kind:'expense',direction:'out',amount_xaf:5},b2member);await ok('b2_cash_review',{...q,id:movement.id,state:'confirmed'},b2controller);
 assert.equal(Number((await ok('b2_snapshot',g,b2member)).cashboxes.find(x=>x.id===box).documented_balance_xaf),135);
 console.log('COTIZ_B2_HANDOVER_AND_DOCUMENTARY_ACCOUNT_MAPPING_PASS');
 });
 await check('B2_52_COMMITTEE_QUORUM_PRIVACY_AND_BOTH_APPEAL_MODES',async()=>{
 const extra=[];for(const n of ['281','282','283']){const a=await reg(n),token=a.access_token,id=jwt(token).sub;await db.query('update public.cz_b1_profiles set verified=true,phone_verified=true where id=$1',[id]);extra.push({id,token})}
 try{for(const [kind,policy] of [['loan','independent_committee'],['solidarity','same_committee']]){
 const g=await collectiveFixture('fixed','Fixture committee','COTIZ:B2:'+kind+'_committee=100,60; COTIZ:B2:committee_appeal='+policy,dossier.periodicity,6);
 for(const a of extra){const i=await ok('invite',{...g,target:a.id},uiToken);await ok('invite_accept',{id:i.id,version:1,accept_rules:true},a.token)}
 const c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const payload={...c,kind,label:'Fixture committee',amount_xaf:100,due:'2027-04-01',reviewer:b2controllerId,...(kind==='loan'?{duration_months:2,contract_version:'fixture-v3',loan_conditions:'Documentary conditions',loan_cost_xaf:0,loan_commission_xaf:0,recovery_terms:'Documentary recovery'}:{second_reviewer:ownerId,solidarity_category:'other'})};
 const d=await ok('b2_case_create',payload,b2member),q={...c,id:d.id};
 if(kind==='loan')await ok('b2_schedule_add',{...q,due:'2027-03-01',amount_xaf:100},b2member);
 assert.notEqual((await gateway('b2_case_submit',q,b2member)).status,200);
 const first=[ownerId,extra[0].id],next=policy==='same_committee'?first:[extra[1].id,extra[2].id];
 assert.notEqual((await gateway('b2_case_committee_publish',{...q,members:[ownerId,b2controllerId]},b2member)).status,200);
 await ok('b2_case_committee_publish',{...q,members:first},b2member);await ok('b2_case_submit',q,b2member);
 assert.notEqual((await gateway('b2_case_review',{...q,state:'recorded',...(kind==='solidarity'?{amount_xaf:50}:{})},b2controller)).status,200);
 assert(!(await ok('b2_snapshot',g,extra[1].token)).cases.some(x=>x.id===d.id));
 assert.notEqual((await gateway('b2_case_committee_vote',{...q,state:'yes'},extra[1].token)).status,200);
 await ok('b2_case_committee_vote',{...q,state:'no',...(kind==='solidarity'?{amount_xaf:0}:{})},uiToken);
 assert.notEqual((await gateway('b2_case_committee_finalize',q,b2controller)).status,200);
 await db.query('update public.cz_b1_memberships set active=false where group_id=$1 and member_id=$2',[g.group_id,extra[0].id]);
 try{assert.notEqual((await gateway('b2_case_committee_finalize',q,b2controller)).status,200)}finally{await db.query('update public.cz_b1_memberships set active=true where group_id=$1 and member_id=$2',[g.group_id,extra[0].id])}
 await ok('b2_case_committee_vote',{...q,state:'yes',...(kind==='solidarity'?{amount_xaf:50}:{})},extra[0].token);
 await ok('b2_case_committee_finalize',q,b2controller);
 let row=(await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===d.id);assert.equal(row.state,'disputed');const initial=row.committee_result;assert.equal(initial.financial_activity_enabled,false);assert.equal(row.committee_ballots,undefined);
 assert.notEqual((await gateway('b2_case_committee_appeal',{...q,members:policy==='same_committee'?[extra[1].id,extra[2].id]:first},b2member)).status,200);
 await ok('b2_case_committee_appeal',{...q,members:next},b2member);
 if(policy==='independent_committee')assert(!(await ok('b2_snapshot',g,extra[0].token)).cases.some(x=>x.id===d.id));
 const voters=policy==='same_committee'?[uiToken,extra[0].token]:[extra[1].token,extra[2].token];
 for(const token of voters)await ok('b2_case_committee_vote',{...q,state:'yes',...(kind==='solidarity'?{amount_xaf:50}:{})},token);
 await ok('b2_case_committee_finalize',q,b2controller);row=(await ok('b2_snapshot',g,b2member)).cases.find(x=>x.id===d.id);assert.equal(row.state,'recorded');assert.deepEqual(row.committee_initial_result,initial);assert.equal(row.financial_activity_enabled,false);assert(row.appeal_resolved_at);
 assert.notEqual((await gateway('b2_case_committee_appeal',{...q,members:next},b2member)).status,200);
 }}finally{for(const a of extra)await ok('logout',{},a.token)}
 console.log('COTIZ_B2_COMMITTEE_QUORUM_REVOKED_MEMBER_SAME_AND_NEW_APPEAL_PASS');
 });
 await check('B2_53_WITHDRAWAL_POLICIES_AND_HISTORY',async()=>{
 const g=await collectiveFixture('fixed','Fixture withdrawals'),c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 for(const policy of ['unpaid_only','settled_only']){
 const d=await ok('b2_case_create',{...c,kind:'goal',label:'Fixture '+policy,category:'collective',amount_xaf:100,due:'2027-04-01',reviewer:b2controllerId,goal_access_rule:'Owner and partner',goal_withdrawal_rule:policy},b2member),q={...c,id:d.id};
 await ok('b2_goal_partner_offer',{...q,member_id:ownerId,partner_role:'both'},b2member);await ok('b2_goal_partner_decide',{...q,state:'accepted'},uiToken);
 const sch=await ok('b2_schedule_add',{...q,due:'2027-03-01',amount_xaf:100,member_id:ownerId},b2member);
 const request=()=>ok('b2_goal_withdraw_request',{...q,reason:'Fixture withdrawal policy'},uiToken);
 const cancelled=await request();await ok('b2_goal_withdraw_cancel',{...c,id:cancelled.id,reason:'Fixture cancelled'},uiToken);
 if(policy==='settled_only'){
 const premature=await request();assert.notEqual((await gateway('b2_goal_withdraw_review',{...c,id:premature.id,state:'approved',reason:'Fixture premature'},b2controller)).status,200);
 await ok('b2_goal_withdraw_review',{...c,id:premature.id,state:'refused',reason:'Fixture refused'},b2controller);
 await ok('b2_case_submit',q,b2member);await ok('b2_case_review',{...q,state:'recorded'},b2controller);
 const ev=await ok('b2_schedule_declare',{...c,id:sch.id,amount_xaf:100},uiToken);await ok('b2_schedule_review',{...c,id:ev.id,state:'confirmed'},b2controller);
 }
 const req=await request();await ok('b2_goal_withdraw_review',{...c,id:req.id,state:'approved',reason:'Fixture approved'},b2controller);
 const sn=await ok('b2_snapshot',g,b2member);assert.equal(sn.cases.find(x=>x.id===d.id).goal_partner_state,'withdrawn');assert.equal(Number(sn.case_schedule.find(x=>x.id===sch.id).released_xaf),policy==='settled_only'?0:100);
 assert.equal(Number(sn.case_schedule.find(x=>x.id===sch.id).confirmed_xaf),policy==='settled_only'?100:0);
 assert(!(await ok('b2_snapshot',g,uiToken)).cases.some(x=>x.id===d.id));assert.notEqual((await gateway('b2_case_summary',q,uiToken)).status,200);
 }
 console.log('COTIZ_B2_GOAL_UNPAID_AND_SETTLED_WITHDRAWAL_PASS');
 });
 await check('B2_54_CLOSURE_RESTITUTION_NET_AND_GROSS_REPORT',async()=>{
 const g=await collectiveFixture('fixed','Fixture net closure','COTIZ:B2:restitution=documentary; COTIZ:B2:restitution_effect=reopen'),c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===c.cycle_id);
 async function declare(n,ref){const d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:n,method:'bank',reference:ref},b2member);await ok('b2_proof',{...c,id:d.id,reason:'Fixture proof'},b2member);await ok('b2_confirm',{...c,id:d.id,reason:'Fixture confirm'},uiToken);await ok('b2_reconcile',{...c,id:d.id,observed_xaf:n,reason:'Fixture bank reconciliation'},b2controller);return d}
 const d=await declare(100,'FIXTURE-NET-054-A');for(const [effect,n] of [['preserve',10],['reopen',30]]){const rr=await ok('b2_restitution_request',{...c,id:d.id,amount_xaf:n,reason:'Fixture restitution',effect},b2member);await ok('b2_restitution_review',{...c,id:rr.id,state:'recorded',reason:'Fixture independent review'},b2controller)}
 assert.equal(Number((await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.id===ob.id).remaining_xaf),30);
 assert.notEqual((await gateway('b2_cycle_close_request',c,uiToken)).status,200);
 await declare(30,'FIXTURE-NET-054-B');
 const turn=(await ok('b2_snapshot',g,b2member)).turns.find(x=>x.cycle_id===c.cycle_id);await ok('b2_turn_remit',{...c,id:turn.id,reason:'Fixture handover'},b2controller);await ok('b2_turn_ack',{...c,id:turn.id},b2member);
 await ok('b2_cycle_close_request',c,uiToken);await ok('b2_cycle_close',c,b2controller);
 const report=(await ok('b2_snapshot',g,uiToken)).closure_reports.find(x=>x.cycle_id===c.cycle_id).report;
 assert.equal(Number(report.expected_xaf),100);assert.equal(Number(report.confirmed_xaf),100);assert.equal(Number(report.reconciled_xaf),100);assert.equal(Number(report.gross_confirmed_xaf),130);assert.equal(Number(report.restituted_xaf),40);assert.equal(report.custody,false);
 console.log('COTIZ_B2_NET_CLOSURE_GROSS_AND_RESTITUTION_PASS');
 });

 await check('B2_55_BROWSER_GROUPED_OFFLINE_ENCRYPTED_REPLAY',async()=>{
 const g=await collectiveFixture('fixed','Fixture offline grouped'),c={...g,cycle_id:(await ok('b2_cycle_create',{...g,label:'Fixture offline cycle',mode:'fixed',amount_xaf:100,due:'2027-04-01'},uiToken)).id};await ok('b2_parts_set',{...c,member_id:b2memberId,parts:2},uiToken);for(let i=1;i<=2;i++)await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:i,position:i},uiToken);await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const obs=(await ok('b2_snapshot',g,b2member)).obligations.filter(x=>x.cycle_id===c.cycle_id);assert.equal(obs.length,2);
 const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});try{
 const p=await ctx.newPage();await p.goto('http://127.0.0.1:4173/');
 const login=async(n)=>{await p.locator('input[name=phone]').first().fill('+237000000'+n);await p.locator('input[name=password]').fill(fixturePassword);await p.getByRole('button',{name:'Continuer',exact:true}).click();await p.getByRole('button',{name:'Cotisations et cycles',exact:true}).waitFor()};
 const finance=async()=>{await p.getByRole('button',{name:'Cotisations et cycles',exact:true}).click();await p.getByTestId('cotiz-finance-group').selectOption(g.group_id);await p.getByTestId('cotiz-finance-cycle').selectOption(c.cycle_id);await p.getByTestId('cotiz-finance-action').selectOption('b2_declare_grouped')};
 const draftPage=async()=>{await p.getByRole('button',{name:'Mes tontines',exact:true}).click();await p.getByRole('button',{name:'Brouillons hors connexion',exact:true}).click()};
 // The draft is an article containing both action/state text and its discard button.
 const pendingGrouped=()=>p.getByTestId('cotiz-draft-b2_declare_grouped').filter({has:p.getByText('Cotisation groupée — En attente de synchronisation',{exact:true})}).filter({has:p.getByRole('button',{name:'Abandonner',exact:true})});
 const logout=async()=>{await p.getByRole('button',{name:'Déconnexion',exact:true}).click();await p.getByRole('heading',{name:'Connexion',exact:true}).waitFor()};
 await login('208');await finance();
 const form=p.locator('form').filter({has:p.getByRole('button',{name:'Enregistrer',exact:true})});
 assert.equal(await form.getByLabel('Mode de paiement',{exact:true}).count(),1,'payment method accessible name');assert.equal(await form.getByLabel('Référence du paiement',{exact:true}).count(),1,'payment reference accessible name');console.log('COTIZ_B2_55_ACCESSIBLE_NAMES_PASS');
 await form.locator('input[name="allocation:'+obs[0].id+'"]').fill('20');await form.locator('input[name="allocation:'+obs[1].id+'"]').fill('30');await form.locator('select[name=method]').selectOption('bank');await form.locator('input[name=reference]').fill('FIXTURE-OFFLINE-055');
 await ctx.setOffline(true);await form.getByRole('button',{name:'Enregistrer',exact:true}).click();await p.getByText(/Brouillon enregistré, non confirmé/).waitFor();
 const rows=await p.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open('cotiz-b1-outbox-v2',1);q.onsuccess=()=>{const d=q.result,req=d.transaction('events').objectStore('events').getAll();req.onsuccess=()=>{resolve(req.result.map(x=>({id:x.id,action:x.action,state:x.state,format:x.format,cipherBytes:x.cipher.byteLength,ivBytes:x.iv.byteLength,plaintext:JSON.stringify(x).includes('FIXTURE-OFFLINE-055'),hasPayload:'payload' in x})));d.close()};req.onerror=()=>reject(req.error)};q.onerror=()=>reject(q.error)}));
 assert.equal(rows.length,1);assert.equal(rows[0].action,'b2_declare_grouped');assert.equal(rows[0].format,3);assert.equal(rows[0].ivBytes,12);assert(rows[0].cipherBytes>0);assert.equal(rows[0].plaintext,false);assert.equal(rows[0].hasPayload,false);assert.equal((await ok('b2_snapshot',g,b2member)).payment_batches.length,0);
 console.log('COTIZ_B2_55_ENCRYPTED_LOCAL_ROW_PASS');await ctx.setOffline(false);await logout();await login('209');await draftPage();assert.equal(await pendingGrouped().count(),0);await p.getByRole('button',{name:'Synchroniser',exact:true}).click();await p.getByText(/0 brouillons synchronisés/).waitFor();assert.equal((await ok('b2_snapshot',g,b2member)).payment_batches.length,0);console.log('COTIZ_B2_55_FOREIGN_ACCOUNT_NO_SYNC_PASS');await logout();await login('208');await draftPage();await pendingGrouped().waitFor();assert.equal(await pendingGrouped().count(),1);console.log('COTIZ_B2_55_OWNER_ROW_VISIBLE_PASS');
 let firstId,secondId,firstStatus,firstAck,interceptError;const routePattern=/^https:\/\/127\.0\.0\.1:4443\/gateway$/;let drop=true;
 const handler=async route=>{const req=route.request();let body;try{body=req.postDataJSON()}catch{}if(req.method()!=='POST'||body?.action!=='b2_declare_grouped'){await route.continue();return}if(!drop){secondId=body.request_id;await route.continue();return}drop=false;firstId=body.request_id;try{const headers=await req.allHeaders();const auth=headers.authorization||'';assert.match(auth,/^Bearer /);const response=await gateway(body.action,body.payload,auth.slice(7),body.request_id);firstStatus=response.status;firstAck=response.data?.state;}catch(e){interceptError=String(e?.message||e)}finally{await route.abort('connectionreset')}};
 await p.route(routePattern,handler);
 try{await p.getByRole('button',{name:'Synchroniser',exact:true}).click();await p.getByText(/0 brouillons synchronisés/).waitFor();assert.equal(interceptError,undefined,'fixture request forwarding failed');assert.equal(firstId,rows[0].id);assert.equal(firstStatus,200);assert.equal(firstAck,'acknowledged');await pendingGrouped().waitFor();assert.equal((await ok('b2_snapshot',g,b2member)).payment_batches.length,1);console.log('COTIZ_B2_55_REAL_COMMIT_LOST_ACK_PASS');
 await p.getByRole('button',{name:'Synchroniser',exact:true}).click();await p.getByText(/1 brouillons synchronisés/).waitFor();assert.equal(secondId,firstId);assert.equal(await pendingGrouped().count(),0);
 const final=await ok('b2_snapshot',g,b2member);assert.equal(final.payment_batches.length,1);assert.equal(Number(final.payment_batches[0].amount_xaf),50);assert.equal(final.declarations.filter(x=>x.batch_id===final.payment_batches[0].id).length,2);
 }finally{await p.unroute(routePattern,handler)}
 }finally{await ctx.setOffline(false);await ctx.close()}
 console.log('COTIZ_B2_WEB_ENCRYPTED_GROUPED_OFFLINE_LOST_ACK_REPLAY_PASS');
 });

 await check('B2_56_REAL_PRIVATE_SCANNER_STORAGE_AND_REVOCATION',async()=>{
 const fixture=JSON.parse(fs.readFileSync(process.env.COTIZ_SCANNER_FIXTURE_FILE,'utf8'));
 assert.equal(new URL(fixture.url).hostname,'localhost');assert.equal(new URL(fixture.url).protocol,'https:');
 assert(process.env.SERVICE_ROLE_KEY&&process.env.ANON_KEY);
 const vm=require('node:vm'),ts=require(path.resolve(__dirname,'../apps/web/cotiz/node_modules/typescript'));
 const source=fs.readFileSync(path.resolve(__dirname,'../docs/cotiz/b1/gateway/index.ts'),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 const settings={SUPABASE_URL:apiUrl,SUPABASE_SERVICE_ROLE_KEY:process.env.SERVICE_ROLE_KEY,SUPABASE_ANON_KEY:process.env.ANON_KEY,COTIZ_ALLOWED_ORIGINS:'http://127.0.0.1:4173',COTIZ_TERMS_VERSION:'fixture-b1',COTIZ_B2_PROOF_APPROVED:'true',COTIZ_PRIVATE_SCANNER_URL:fixture.url,COTIZ_PRIVATE_SCANNER_TOKEN:fixture.token};
 let handler,afterUpload=null,corruptVerdict=false;
 const actualFetch=async(url,init)=>{const r=await fetch(url,init);if(corruptVerdict&&String(url)===fixture.url&&r.ok){const verdict=await r.json();return new Response(JSON.stringify({...verdict,sha256:'0'.repeat(64)}),{status:200,headers:{'content-type':'application/json'}})}if(afterUpload&&r.ok&&init?.method==='POST'&&String(url).startsWith(apiUrl+'/storage/v1/object/cotiz-b2-proof-private/')){const hook=afterUpload;afterUpload=null;await hook()}return r};
 vm.runInNewContext(js,{Deno:{env:{get:k=>settings[k]},serve:f=>handler=f},Request,Response,Headers,URL,fetch:actualFetch,crypto,TextEncoder,TextDecoder,Uint8Array,Array,JSON,atob,btoa,AbortSignal,Blob,DecompressionStream,DataView});
 async function scanned(action,payload,token,request_id=crypto.randomUUID()){const r=await handler(new Request('http://localhost/fixture',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,payload,request_id})}));return {status:r.status,data:await r.json()}}
 const g=await collectiveFixture('fixed','Fixture private documents','',dossier.periodicity,4);
 const peer=await reg('291'),peerToken=peer.access_token,peerId=jwt(peerToken).sub;await db.query('update public.cz_b1_profiles set verified=true,phone_verified=true where id=$1',[peerId]);const invitation=await ok('invite',{...g,target:peerId},uiToken);await ok('invite_accept',{id:invitation.id,version:1,accept_rules:true},peerToken);
 const c=await planFixture(g,'fixed');await ok('b2_turn_plan_approve',c,b2controller);await ok('b2_cycle_open',c,uiToken);
 const ob=(await ok('b2_snapshot',g,b2member)).obligations.find(x=>x.cycle_id===c.cycle_id);
 const d=await ok('b2_declare',{...c,obligation_id:ob.id,amount_xaf:30,method:'cash',reference:'FIXTURE-PRIVATE-56'},b2member);
 const {pdfBytes}=await import(path.resolve(__dirname,'../apps/web/cotiz/src/pdf-export.mjs'));
 const bytes=Buffer.from(pdfBytes('Fixture only',['No real member data']));
 const marker=Buffer.from('COTIZ_SYNTHETIC_BLOCKED_FILE_TEST_ONLY_20261130');
 const payload={...g,id:d.id,mime:'application/pdf',data:bytes.toString('base64')};
 const count=async()=>Number((await db.query("select count(*) n from storage.objects where bucket_id='cotiz-b2-proof-private' and name like $1",[g.group_id+'/%'])).rows[0].n);
 assert.equal(await count(),0);
 assert.notEqual((await scanned('b2_evidence_upload',payload,v.access_token)).status,200);
 assert.equal((await scanned('b2_evidence_upload',{...payload,data:Buffer.concat([bytes,marker]).toString('base64')},b2member)).status,400);
 assert.equal(await count(),0);
 settings.COTIZ_PRIVATE_SCANNER_URL='https://localhost:1/scan';
 try{assert.equal((await scanned('b2_evidence_upload',payload,b2member)).status,503)}finally{settings.COTIZ_PRIVATE_SCANNER_URL=fixture.url}
 assert.equal(await count(),0);
 corruptVerdict=true;try{assert.equal((await scanned('b2_evidence_upload',payload,b2member)).status,400,'a clean verdict for another digest must not authorize upload')}finally{corruptVerdict=false}
 assert.equal(await count(),0);
 const rid=crypto.randomUUID(),upload=await scanned('b2_evidence_upload',payload,b2member,rid);assert.equal(upload.status,200,JSON.stringify(upload.data));
 const eid=upload.data.id;assert(eid);assert.equal(await count(),1);
 assert.deepEqual(await scanned('b2_evidence_upload',payload,b2member,rid),upload);assert.equal(await count(),1);
 for(const token of [b2member,b2controller,uiToken]){const download=await scanned('b2_evidence_download_json',{...g,id:eid},token);assert.equal(download.status,200);assert.deepEqual(Buffer.from(download.data.data,'base64'),bytes)}
 assert.notEqual((await scanned('b2_evidence_download_json',{...g,id:eid},v.access_token)).status,200);
 const key=(await db.query('select object_key from public.cz_b2_evidence where id=$1',[eid])).rows[0].object_key;
 const direct=await fetch(apiUrl+'/storage/v1/object/authenticated/cotiz-b2-proof-private/'+key,{headers:{apikey:process.env.ANON_KEY,Authorization:'Bearer '+v.access_token}});assert(!direct.ok);
 console.log('COTIZ_B2_56_SCANNED_EVIDENCE_STORAGE_ACL_PASS');
 // Force a real authorization change between storage write and attachment, then verify cleanup.
 afterUpload=()=>db.query('update public.cz_b1_memberships set active=false where group_id=$1 and member_id=$2',[g.group_id,b2memberId]);
 try{const refused=await scanned('b2_evidence_upload',payload,b2member);assert.notEqual(refused.status,200);assert.equal(afterUpload,null);assert.equal(await count(),1)}finally{afterUpload=null;await db.query('update public.cz_b1_memberships set active=true where group_id=$1 and member_id=$2',[g.group_id,b2memberId])}
 assert.equal(Number((await db.query('select count(*) n from public.cz_b2_evidence where declaration_id=$1',[d.id])).rows[0].n),1);
 console.log('COTIZ_B2_56_REAL_STORAGE_CLEANUP_AFTER_REFUSAL_PASS');
 const goal=await ok('b2_case_create',{...c,kind:'goal',label:'Fixture private attachment',amount_xaf:100,due:'2027-04-01',reviewer:b2controllerId,goal_withdrawal_rule:'unpaid_only'},b2member);
 assert.notEqual((await gateway('b2_goal_withdraw_request',{...c,id:goal.id,reason:'Fixture unrelated member'},uiToken)).status,200,'member with no accepted engagement must not withdraw');
 assert.equal(Number((await db.query('select count(*) n from public.cz_b2_goal_withdrawals where case_id=$1',[goal.id])).rows[0].n),0);
 const privateUpload=await scanned('b2_private_document_upload',{...g,kind:'case',id:goal.id,mime:'application/pdf',data:bytes.toString('base64')},b2member);assert.equal(privateUpload.status,200,JSON.stringify(privateUpload.data));
 const doc=privateUpload.data.id,read={...g,kind:'case',id:doc};
 assert.equal((await scanned('b2_private_document_download',read,b2controller)).status,200);
 assert.notEqual((await scanned('b2_private_document_download',read,uiToken)).status,200,'manager not designated as examiner must not read a private goal document');
 assert.notEqual((await scanned('b2_private_document_upload',{...g,kind:'case',id:goal.id,mime:'application/pdf',data:bytes.toString('base64')},uiToken)).status,200,'manager must not attach to a private goal');
 assert.equal((await scanned('b2_private_document_download',read,b2member)).status,200,'owner can read own private document');
 assert.notEqual((await scanned('b2_private_document_download',read,v.access_token)).status,200,'nonmember must not read a private goal');
 assert.notEqual((await scanned('b2_private_document_download',read,peerToken)).status,200,'ordinary same-group member must not read private case');
 await db.query('update public.cz_b1_memberships set active=false where group_id=$1 and member_id=$2',[g.group_id,b2controllerId]);try{assert.notEqual((await scanned('b2_private_document_download',read,b2controller)).status,200,'revoked examiner must not read')}finally{await db.query('update public.cz_b1_memberships set active=true where group_id=$1 and member_id=$2',[g.group_id,b2controllerId])}
 assert.equal((await scanned('b2_private_document_download',read,b2controller)).status,200,'restored examiner must read');
 console.log('COTIZ_B2_56_PRIVATE_CASE_STRICT_NULL_ACL_PASS');
 await ok('b2_private_document_withdraw',{...c,id:doc,reason:'Fixture owner withdrawal'},b2member);
 assert.equal(Number((await db.query('select count(*) n from public.cz_b2_private_documents where id=$1 and withdrawn_at is not null',[doc])).rows[0].n),1,'withdrawal must persist');
 for(const token of [b2member,b2controller,uiToken])assert.notEqual((await scanned('b2_private_document_download',read,token)).status,200,'withdrawn document must be inaccessible to all');
 console.log('COTIZ_B2_56_PRIVATE_CASE_WITHDRAWAL_ACCESS_REVOKED_PASS');
 const turn=(await ok('b2_snapshot',g,b2member)).turns.find(x=>x.cycle_id===c.cycle_id);assert(turn);
 const turnPayload={...g,kind:'turn',id:turn.id,mime:'application/pdf',data:bytes.toString('base64')};
 assert.notEqual((await scanned('b2_private_document_upload',turnPayload,peerToken)).status,200,'unassigned member must not attach to another turn');
 const turnUpload=await scanned('b2_private_document_upload',turnPayload,b2member);assert.equal(turnUpload.status,200,JSON.stringify(turnUpload.data));
 const turnRead={...g,kind:'turn',id:turnUpload.data.id};
 for(const token of [b2member,b2controller,uiToken])assert.equal((await scanned('b2_private_document_download',turnRead,token)).status,200);
 assert.notEqual((await scanned('b2_private_document_download',turnRead,peerToken)).status,200,'unassigned member must not read another turn');
 await ok('b2_private_document_withdraw',{...c,id:turnUpload.data.id,reason:'Fixture turn attachment withdrawn'},b2member);
 for(const token of [b2member,b2controller,uiToken,peerToken])assert.notEqual((await scanned('b2_private_document_download',turnRead,token)).status,200,'withdrawn turn attachment must not read');
 await ok('logout',{},peerToken);
 console.log('COTIZ_B2_56_PRIVATE_TURN_STRICT_NULL_ACL_PASS');
 });

 await check('B2_57_VERSIONED_NATIONAL_CALENDAR_UPDATE_AND_FROZEN_DRAFT',async()=>{
 const g=await collectiveFixture('fixed','Fixture versioned national calendar','COTIZ:B2:holiday_policy=next_open_day; COTIZ:B2:holiday_calendar=CM','monthly');
 const payload={...g,label:'Fixture future calendar',mode:'fixed',amount_xaf:100,due:'2030-03-01',recurrence:'monthly'};
 assert.notEqual((await gateway('b2_cycle_create',payload,uiToken)).status,200,'no invented future calendar');
 const acl=(await db.query("select has_table_privilege('authenticated','public.cz_b2_holiday_calendars','SELECT') a,has_table_privilege('service_role','public.cz_b2_holiday_calendars','INSERT,UPDATE,DELETE,TRUNCATE') b")).rows[0];assert.equal(acl.a,false);assert.equal(acl.b,false);
 // These dates are deliberately synthetic and exist solely in the disposable test database.
 await db.query("insert into public.cz_b2_holiday_calendars(year,revision,official_source,confirmed_dates) values(2030,1,'SYNTHETIC TEST ONLY - NOT OFFICIAL',array[date '2030-03-01',date '2030-06-01'])");
 await assert.rejects(db.query("insert into public.cz_b2_holiday_calendars(year,revision,official_source,confirmed_dates) values(2030,2,'SYNTHETIC TEST INVALID',array[date '2031-03-01',date '2030-06-01'])"));
 const first=(await ok('b2_cycle_create',payload,uiToken)).id;
 const row=async id=>(await ok('b2_snapshot',g,b2member)).cycles.find(x=>x.id===id);
 assert.equal((await row(first)).due,'2030-03-02');assert.equal((await row(first)).national_calendar_version,'CM-2030-r1');
 const frozen=(await ok('b2_cycle_create',{...payload,label:'Fixture frozen revision'},uiToken)).id,c={...g,cycle_id:frozen};
 await ok('b2_parts_set',{...c,member_id:b2memberId,parts:1},uiToken);await ok('b2_turn_designate',{...c,member_id:b2memberId,part_no:1,position:1},uiToken);await ok('b2_turn_plan_approve',c,b2controller);
 await db.query("insert into public.cz_b2_holiday_calendars(year,revision,official_source,confirmed_dates) values(2030,2,'SYNTHETIC TEST REVISION ONLY',array[date '2030-03-02',date '2030-06-01'])");
 assert.equal((await row(frozen)).due,'2030-03-02');assert.equal((await row(frozen)).national_calendar_version,'CM-2030-r1');
 assert.notEqual((await gateway('b2_calendar_holiday',c,uiToken)).status,200,'approved plan cannot be changed');
 assert.notEqual((await gateway('b2_calendar_holiday',{...g,cycle_id:first},b2member)).status,200,'member cannot refresh calendar');
 await ok('b2_calendar_holiday',{...g,cycle_id:first},uiToken);const refreshed=await row(first);assert.equal(refreshed.due,'2030-03-01');assert.equal(refreshed.nominal_due,'2030-03-01');assert.equal(refreshed.calendar_anchor,'2030-03-01');assert.equal(refreshed.national_calendar_version,'CM-2030-r2');
 const latest=(await ok('b2_cycle_create',{...payload,label:'Fixture latest revision'},uiToken)).id;assert.equal((await row(latest)).national_calendar_version,'CM-2030-r2');assert.equal((await row(latest)).due,'2030-03-01');
 console.log('COTIZ_B2_57_CALENDAR_VERSION_UPDATE_FROZEN_PLAN_PASS');
 });
