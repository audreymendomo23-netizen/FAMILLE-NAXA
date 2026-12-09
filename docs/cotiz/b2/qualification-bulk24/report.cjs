// Fail closed: a mapped scenario is green only on one explicit PASS. No strict closure is inferred.
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');const manifest=require('./manifest.json');
const EXPECTED=["B2-10.05","B2-10.08","B2-11.03","B2-11.05","B2-12.04","B2-12.05","B2-13.03","B2-14.03","B2-15.04","B2-15.05","B2-16.01","B2-16.02","B2-20.03","B2-21.04","B2-21.05","B2-21.06","B2-22.03","B2-23.04","B2-24.01","B2-24.03","B2-24.04","B2-X.05","B2-X.07","B2-X.08"];
function buildReport(rows, manifest, expected, initialErrors=[]) {
  const validationErrors=[...initialErrors], found=new Map(), duplicates=new Set();
  if(!Array.isArray(rows)){validationErrors.push('Proof must be a JSON array');rows=[];}
  for(const row of rows){
    if(!row||typeof row.id!=='string'||!row.id){validationErrors.push('Invalid scenario row');continue;}
    if(found.has(row.id)){duplicates.add(row.id);validationErrors.push('Duplicate scenario: '+row.id);}
    if(!['PASS','FAIL'].includes(row.status))validationErrors.push('Invalid status: '+row.id+' / '+String(row.status));
    found.set(row.id,row);
  }
  const criteria=manifest?.criteria||{}, keys=Object.keys(criteria);
  if(keys.length!==expected.length||expected.some(id=>!Object.hasOwn(criteria,id)))validationErrors.push('Unexpected criterion inventory');
  const result=expected.map(criterion=>{
    const c=criteria[criterion], ids=c?.scenarios;
    if(!Array.isArray(ids)||!ids.length||ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length)validationErrors.push('Invalid scenario mapping: '+criterion);
    const scenarios=(Array.isArray(ids)?ids:[]).map(id=>{
      const row=found.get(id);
      const status=duplicates.has(id)?'INVALID':!row?'NOT_REACHED':['PASS','FAIL'].includes(row.status)?row.status:'INVALID';
      return {id,status,...(row?.error?{error:row.error}:{})};
    });
    const webEvidence=scenarios.some(x=>x.status==='FAIL')?'FAIL':!scenarios.length||scenarios.some(x=>x.status!=='PASS')?'INCOMPLETE':'MAPPED_WEB_TESTS_PASS';
    return {criterion,scenarios,webEvidence,residual:c?.residual||'Missing criterion mapping',strictClosure:'NOT_ATTESTED'};
  });
  const ok=validationErrors.length===0&&result.every(x=>x.webEvidence==='MAPPED_WEB_TESTS_PASS');
  return {ok,validationErrors,criteria:result};
}
function selfTest(build, check) {
  const m={criteria:{A:{scenarios:['s'],residual:'remaining'}}};
  const run=rows=>build(rows,m,['A']);
  check(run([{id:'s',status:'PASS'}]).ok,'explicit PASS');
  for(const status of ['SKIP','CANCELLED','UNKNOWN','',null])check(!run([{id:'s',status}]).ok,'reject '+status);
  check(!run([]).ok,'missing');
  check(!run([{id:'s',status:'FAIL'},{id:'s',status:'PASS'}]).ok,'duplicate masks failure');
  check(!run([{id:'s',status:'PASS'},{id:'s',status:'PASS'}]).ok,'duplicate success');
  check(!run([{id:'s',status:'FAIL'}]).ok,'failure');
  check(!run(null).ok,'malformed input');
  check(!build([{id:'s',status:'PASS'}],m,['A','B']).ok,'missing criterion');
  check(!build([{id:'s',status:'PASS'}],{criteria:{A:{scenarios:[]}}},['A']).ok,'empty mapping');
  check(!build([{id:'s',status:'PASS'}],m,['A'],['read error']).ok,'read error');
}
selfTest(buildReport,(value,message)=>assert.ok(value,message));
if(process.argv[2]==='--self-test'){console.log('COTIZ_B2_PROOF_REPORT_FAIL_CLOSED_PASS');process.exit(0);}
const input=process.argv[2],out=process.argv[3];let rows;const errors=[];
try{rows=JSON.parse(fs.readFileSync(input,'utf8'));}catch(e){errors.push('No valid Web proof file: '+e.message);}
const report=buildReport(rows,manifest,EXPECTED,errors);
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify({sha:process.env.GITHUB_SHA,run:process.env.GITHUB_RUN_ID,criteria:report.criteria,evidenceIntegrity:report.validationErrors.length?'INVALID':'VALID',validationErrors:report.validationErrors},null,2));
console.table(report.criteria.map(x=>({criterion:x.criterion,webEvidence:x.webEvidence,passed:x.scenarios.filter(s=>s.status==='PASS').length,failed:x.scenarios.filter(s=>s.status==='FAIL').length,notReached:x.scenarios.filter(s=>s.status==='NOT_REACHED').length,invalid:x.scenarios.filter(s=>s.status==='INVALID').length})));
if(!report.ok){console.error(report.validationErrors.join('\n'));process.exitCode=1;}
