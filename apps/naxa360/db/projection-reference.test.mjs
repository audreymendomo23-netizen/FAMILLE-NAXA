import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {calculate,snapshot} from '../domain/domain.mjs';
const sql=(q,role='n360_project_a')=>execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',env:{...process.env,PGUSER:role},stdio:['ignore','pipe','pipe']}).trim();
function project({tenant='A',seller='alice',currency='XAF',lo='2026-11-01',hi='2026-12-01',cut='2026-12-03',known='2026-12-05'}={}){return JSON.parse(sql("select naxa360_ref.project_sales('"+[tenant,'P',seller,currency,lo,hi,cut,known].join("','")+"')"))}
const p=project(),at='2026-12-03T00:00:00.000Z';
const policy=(type,payload)=>({tenantId:'A',policyId:type,version:1,type,scope:{productId:'P'},priority:1,validFrom:'2026-01-01T00:00:00.000Z',validTo:null,status:'published',payload});
let n=0;function check(label,f){f();n++;console.log('PASS',label)}
check('confirmed sale net of reversal',()=>assert.deepEqual([p.confirmedCount,p.reversedCount,p.netCount,p.netMinor],['2','1','1','2000']));
check('declared activity and boundary excluded',()=>assert.equal(p.eventRefs.length,3));
check('reference to original and reversal',()=>assert.ok(p.eventRefs.some(x=>x[1]==='r1'&&x[2]==='sale.reversed')));
check('before reversal',()=>assert.equal(project({cut:'2026-12-01',known:'2026-12-01'}).netMinor,'3000'));
check('late reversal not known yet',()=>assert.equal(project({known:'2026-12-03'}).netCount,'2'));
check('other commercial separate',()=>assert.equal(project({seller:'bob'}).netMinor,'3000'));
check('currency isolated',()=>assert.equal(project({currency:'EUR'}).netMinor,'50'));
check('complete empty cohort explicit zero',()=>assert.equal(project({seller:'no-sales'}).netCount,'0'));
check('missing coverage unavailable',()=>assert.equal(project({known:'2026-12-06'}).status,'DATA_UNAVAILABLE'));
check('unattributed sale unavailable',()=>assert.equal(project({lo:'2026-12-01',hi:'2026-12-02'}).status,'DATA_UNAVAILABLE'));
check('foreign tenant denied',()=>assert.throws(()=>project({tenant:'B'}),/FORBIDDEN/));
check('invalid interval denied',()=>assert.throws(()=>project({lo:'2026-12-01'}),/INVALID_PROJECTION/));
check('projection cannot alter source',()=>assert.throws(()=>sql('update naxa360_ref.source_event set amount_minor=0'),/permission denied/));
check('projection cannot write coverage',()=>assert.throws(()=>sql('delete from naxa360_ref.projection_coverage'),/permission denied/));
check('reuse existing target calculation',()=>{const actual=Number(p.netCount);assert.equal(calculate(policy('target',{target:2,direction:'higher'}),{actual}).achievementBps,'5000');assert.equal(calculate(policy('target',{target:4,direction:'higher'}),{actual}).achievementBps,'2500');});
check('reuse existing commission calculation',()=>{const input={eligibleMinor:Number(p.netMinor),currency:p.currency};assert.equal(snapshot(policy('commission',{rateBps:500,currency:'XAF',rounding:'half_up'}),input,at).result.amountMinor,'100');assert.equal(calculate(policy('commission',{rateBps:1000,currency:'XAF',rounding:'half_up'}),input).amountMinor,'200');});
console.log('NAXA360_PROJECTION_PASS '+n);
