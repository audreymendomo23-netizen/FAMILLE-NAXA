// Bounded declarative arithmetic; simulation only, exact integers with explicit unit checking.
// No executable code, data access, automatic policy activation, or silent missing values.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const num=x=>typeof x==='string'&&/^(0|-?[1-9][0-9]{0,29})$/.test(x);
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
export const formulaKinds=['formula-studio'];
function evaluate(v,values,validateOnly=false){
 const units=new Map(v.inputs.map(x=>[x.id,x.unit])),used=new Set();let nodes=0;
 const bounded=x=>{need(x.toString().replace('-','').length<=30,'INVALID_INPUT');return x};
 function walk(n,depth){
  need(n&&typeof n==='object'&&!Array.isArray(n)&&++nodes<=64&&depth<=12);
  if(n.op==='input'){need(exact(n,['op','id'])&&units.has(n.id));used.add(n.id);return {unit:units.get(n.id),value:validateOnly?1n:BigInt(values[n.id])}}
  if(n.op==='constant'){need(exact(n,['op','value'])&&num(n.value));return {unit:'scalar',value:BigInt(n.value)}}
  need(['add','sub','mul','div','min','max'].includes(n.op)&&exact(n,['op','left','right']));
  const a=walk(n.left,depth+1),b=walk(n.right,depth+1);
  if(['add','sub','min','max'].includes(n.op)){need(a.unit===b.unit);return {unit:a.unit,value:validateOnly?1n:bounded(n.op==='add'?a.value+b.value:n.op==='sub'?a.value-b.value:n.op==='min'?(a.value<b.value?a.value:b.value):(a.value>b.value?a.value:b.value))}}
  if(n.op==='mul'){need(a.unit==='scalar'||b.unit==='scalar');return {unit:a.unit==='scalar'?b.unit:a.unit,value:validateOnly?1n:bounded(a.value*b.value)}}
  need(b.unit==='scalar'||a.unit===b.unit);const unit=b.unit==='scalar'?a.unit:'scalar';
  if(validateOnly){need(!(n.right.op==='constant'&&b.value===0n));return {unit,value:1n}}
  need(b.value!==0n);const sign=(a.value<0n)!==(b.value<0n)?-1n:1n,an=a.value<0n?-a.value:a.value,bn=b.value<0n?-b.value:b.value;
  const value=v.rounding==='half_up'?(an*2n+bn)/(2n*bn):an/bn;return {unit,value:bounded(sign*value)};
 }
 const result=walk(v.expression,0);need(result.unit===v.outputUnit&&used.size===units.size);
 return {unit:result.unit,value:result.value.toString()};
}
export function validateFormula(kind,v){
 need(kind==='formula-studio'&&exact(v,['inputs','outputUnit','rounding','expression'])&&Array.isArray(v.inputs)&&v.inputs.length>=1&&v.inputs.length<=16&&id(v.outputUnit)&&['toward_zero','half_up'].includes(v.rounding));
 const seen=new Set();for(const x of v.inputs){need(exact(x,['id','unit'])&&id(x.id)&&id(x.unit)&&!seen.has(x.id));seen.add(x.id)}evaluate(v,null,true);
}
export function simulateFormula(s,ctx,d){
 need(exact(d,['id','version','values'])&&id(d.id)&&Number.isSafeInteger(d.version)&&d.version>=1&&ctx.capabilities.some(x=>['config-author','config-approve'].includes(x)),'FORBIDDEN');
 const p=s.policies.find(x=>x.kind==='formula-studio'&&x.id===d.id&&x.version===d.version);need(p,'CONFIGURATION_REQUIRED');validateFormula(p.kind,p.value);
 need(exact(d.values,p.value.inputs.map(x=>x.id))&&Object.values(d.values).every(num));
 return {status:'OK',classification:'DECLARED_INPUT_SIMULATION_NO_EFFECT',policyId:p.id,version:p.version,configurationStatus:p.status,...evaluate(p.value,d.values)};
}

// Server-side consumer: only an explicitly referenced current published version may run.
// Caller owns authorization and the semantic bounds of its business output.
export function evaluatePublishedFormula(s,ref,inputs,outputUnit){
 need(exact(ref,['id','version'])&&id(ref.id)&&Number.isSafeInteger(ref.version)&&ref.version>=1,'CONFIGURATION_REQUIRED');
 const p=s.policies.find(x=>x.kind==='formula-studio'&&x.id===ref.id&&x.version===ref.version&&x.status==='published');
 need(p&&!s.policies.some(x=>x.kind===p.kind&&x.id===p.id&&x.status==='published'&&x.version>p.version),'CONFIGURATION_REQUIRED');
 validateFormula(p.kind,p.value);
 need(p.value.outputUnit===outputUnit&&Array.isArray(inputs)&&inputs.length===p.value.inputs.length&&p.value.inputs.every(x=>inputs.some(y=>y.id===x.id&&y.unit===x.unit&&num(y.value))),'CONFIGURATION_REQUIRED');
 const result=evaluate(p.value,Object.fromEntries(inputs.map(x=>[x.id,x.value])));
 return {...result,formulaId:p.id,formulaVersion:p.version};
}
