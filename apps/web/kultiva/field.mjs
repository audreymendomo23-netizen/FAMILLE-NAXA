import {untrackedQuantity} from './input-lots.mjs';
import {herdBlocked} from './herd-safety.mjs';
// Additive field workflows. Existing farm/cycle/herd/fish/experiment records remain canonical.
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
const label=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=500;
const int=v=>Number.isSafeInteger(v)&&v>=0;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
const no=reason=>({ok:false,reason});
export const fieldState=s=>({nurseries:s.nurseries??[],irrigations:s.irrigations??[],animals:s.animals??[],animalChecks:s.animalChecks??[],waterChecks:s.waterChecks??[],fieldTrials:s.fieldTrials??[],climateDays:s.climateDays??[],fertilizations:s.fertilizations??[]});
export function climateImport(data,asOf){
 if(!day(asOf)||!data||typeof data!=='object'||JSON.stringify(data).length>250000||data.type!=='Feature'||data.geometry?.type!=='Point')return null;
 const [lon,lat]=data.geometry.coordinates??[];
 if(!Number.isFinite(lon)||Math.abs(lon)>180||!Number.isFinite(lat)||Math.abs(lat)>90)return null;
 const t=data.properties?.parameter?.T2M,r=data.properties?.parameter?.PRECTOTCORR;
 if(!t||!r||typeof t!=='object'||typeof r!=='object'||Object.keys(t).length>366||Object.keys(r).length>366)return null;
 const rows=[];let missing=0;
 for(const k of new Set([...Object.keys(t),...Object.keys(r)])){
  if(!/^\d{8}$/.test(k))return null;
  const date=k.slice(0,4)+'-'+k.slice(4,6)+'-'+k.slice(6);
  if(!day(date)||date>asOf)return null;
  if(!Number.isFinite(t[k])||t[k]<-100||t[k]>80||!Number.isFinite(r[k])||r[k]<0||r[k]>2000){missing++;continue}
  rows.push({date,temperatureDeciC:Math.round(t[k]*10),rainMicromm:Math.round(r[k]*1000)});
 }
 return rows.length?{rows:rows.sort((a,b)=>a.date.localeCompare(b.date)),missing,source:'NASA POWER JSON fourni',verifiedSource:false,forecast:false}:null;
}
export function fieldTrialSummary(s,farmId,experimentId){
 const rows=fieldState(s).fieldTrials.filter(x=>x.farmId===farmId&&x.experimentId===experimentId);
 return ['control','variant'].map(arm=>{const a=rows.filter(x=>x.arm===arm);const measured=a.reduce((n,x)=>n+BigInt(x.quantityG),0n);const area=a.reduce((n,x)=>n+BigInt(x.areaM2),0n);return {arm,count:a.length,quantityG:measured.toString(),areaM2:area.toString(),gPerM2:area?(measured/area).toString():null,scientificValidation:false}});
}
// Descriptive report of measured field mass/area only; no simulations, inference or scientific approval.
export function fieldTrialReport(s,farmId,experimentId){
 const e=(s.experiments??[]).find(x=>x.farmId===farmId&&x.id===experimentId);
 if(!e)return null;
 const rows=fieldState(s).fieldTrials.filter(x=>x.farmId===farmId&&x.experimentId===experimentId&&x.mode==='declared_measurement');
 const ratio=(n,d)=>d===0n?null:((n*1000n)/d).toString();
 const arms=['control','variant'].map(arm=>{
 const a=rows.filter(x=>x.arm===arm);const mass=a.reduce((n,x)=>n+BigInt(x.quantityG),0n),area=a.reduce((n,x)=>n+BigInt(x.areaM2),0n);
 const values=a.map(x=>BigInt(ratio(BigInt(x.quantityG),BigInt(x.areaM2)))).sort((x,y)=>x<y?-1:x>y?1:0);
 return {arm,count:a.length,massG:mass.toString(),areaM2:area.toString(),weightedMilliGPerM2:ratio(mass,area),minMilliGPerM2:values.length?values[0].toString():null,maxMilliGPerM2:values.length?values.at(-1).toString():null};
 });
 return {schema:'agricolte.field-report.v1',experimentId,unit:'milli_g_per_m2',status:e.status,arms,measures:rows.map(x=>({arm:x.arm,sample:x.sample,date:x.date,quantityG:x.quantityG,areaM2:x.areaM2,reference:x.reference})),scientificValidation:false,productionEffect:false};
}
export function applyField(s,c){
 if(!s||s.schema!==1||!c||!['id','farmId','entityId'].every(k=>id(c[k]))||!int(c.expectedVersion))return no('INVALID_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);if(prior)return JSON.stringify(canon(prior.command))===JSON.stringify(canon(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 if(!s.farms.some(x=>x.id===c.farmId))return no('UNKNOWN_FARM');
 const n=fieldState(s),p=c.payload??{},get=(k,i=c.entityId)=>(n[k]??s[k]??[]).find(x=>x.id===i&&x.farmId===c.farmId),fresh=k=>c.expectedVersion===0&&!n[k].some(x=>x.id===c.entityId),add=(k,v)=>{n[k]=[...n[k],{id:c.entityId,farmId:c.farmId,version:1,...v}]},patch=(k,x,v)=>{n[k]=n[k].map(y=>y.id===x.id&&y.farmId===x.farmId?{...y,...v,version:y.version+1}:y)};
 switch(c.kind){
 case 'field.nursery':{
  if(!fresh('nurseries')||!label(p.crop)||!label(p.seedLot)||!int(p.count)||!p.count||!day(p.date))return no('INVALID_NURSERY');
  add('nurseries',{crop:p.crop.trim(),seedLot:p.seedLot.trim(),initial:p.count,remaining:p.count,date:p.date,moves:[],losses:[]});break;}
 case 'field.nurseryLoss':{
  const x=get('nurseries');
  if(!x||x.version!==c.expectedVersion||!int(p.count)||!p.count||p.count>x.remaining||!day(p.date)||p.date<x.date||[...x.moves,...(x.losses??[])].some(y=>y.date>p.date)||!label(p.reference)||!['mortality','damage','other'].includes(p.reason))return no('INVALID_NURSERY_LOSS');
  patch('nurseries',x,{remaining:x.remaining-p.count,losses:[...(x.losses??[]),{count:p.count,date:p.date,reason:p.reason,reference:p.reference.trim()}]});break;}
 case 'field.nurseryMove':{
  const x=get('nurseries'),cycle=get('cycles',p.cycleId);
  if(!x||x.version!==c.expectedVersion||!cycle||cycle.status!=='active'||cycle.crop.trim().toLowerCase()!==x.crop.toLowerCase()||!int(p.count)||!p.count||p.count>x.remaining||!day(p.date)||p.date<x.date||p.date<cycle.start||[...x.moves,...(x.losses??[])].some(y=>y.date>p.date)||!label(p.reference))return no('INVALID_NURSERY_TRANSFER');
  patch('nurseries',x,{remaining:x.remaining-p.count,moves:[...x.moves,{cycleId:cycle.id,date:p.date,count:p.count,reference:p.reference.trim()}]});break;}
 case 'field.irrigate':{
  const cy=get('cycles',p.cycleId);
  if(!fresh('irrigations')||!cy||cy.status!=='active'||!day(p.date)||p.date<cy.start||!int(p.ml)||!p.ml||!label(p.reference))return no('INVALID_IRRIGATION');
  add('irrigations',{cycleId:cy.id,date:p.date,ml:p.ml,reference:p.reference.trim(),measurement:'declared'});break;}
 case 'field.fertilize':{
  const cy=get('cycles',p.cycleId),item=(s.inputs??[]).find(x=>x.id===p.inputId&&x.farmId===c.farmId);
  if(!fresh('fertilizations')||!cy||cy.status!=='active'||!item||item.category!=='fertilizer'||item.version!==p.inputVersion||!['g','ml'].includes(item.unit)||!int(p.quantity)||!p.quantity||p.quantity>untrackedQuantity(s,item)||!day(p.date)||p.date<cy.start||!label(p.reference))return no('INVALID_FERTILIZATION');
  add('fertilizations',{cycleId:cy.id,inputId:item.id,date:p.date,quantity:p.quantity,unit:item.unit,reference:p.reference.trim(),prescription:false});
  const inputs=s.inputs.map(x=>x.id===item.id&&x.farmId===c.farmId?{...x,quantity:x.quantity-p.quantity,version:x.version+1}:x);
  const movements=[...(s.movements??[]),{id:c.id,farmId:c.farmId,inputId:item.id,type:'issue',quantity:p.quantity,unit:item.unit,date:p.date,reference:p.reference.trim(),cycleId:cy.id,supplier:null,purpose:'fertilization'}];
  return {ok:true,state:{...s,...n,inputs,movements,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};}
 case 'field.animal':{
  const herd=get('herds',p.herdId);
  if(!fresh('animals')||!herd||!day(p.date)||p.date<herd.start||!label(p.tag)||n.animals.some(x=>x.farmId===c.farmId&&x.tag.toLowerCase()===p.tag.trim().toLowerCase())||n.animals.filter(x=>x.herdId===herd.id&&x.farmId===c.farmId&&x.status==='registered').length>=herd.count)return no('INVALID_ANIMAL');
  add('animals',{herdId:herd.id,tag:p.tag.trim(),date:p.date,status:'registered'});break;}
 case 'field.animalCheck':{
  const a=get('animals',p.animalId);
  if(!fresh('animalChecks')||!a||a.status!=='registered'||!day(p.date)||p.date<a.date||n.animalChecks.some(x=>x.farmId===c.farmId&&x.animalId===a.id&&x.date>p.date)||!['observation','quarantine','reproduction','veterinary_review'].includes(p.type)||!label(p.reference))return no('INVALID_ANIMAL_CHECK');
  add('animalChecks',{animalId:a.id,date:p.date,type:p.type,reference:p.reference.trim(),verification:'declared'});break;}
 case 'field.animalExit':{
  const a=get('animals'),herd=a&&get('herds',a.herdId);
  if(!a||a.status!=='registered'||a.version!==c.expectedVersion||!herd||herd.version!==p.herdVersion||herd.count<1||!['death','departure'].includes(p.type)||!day(p.date)||p.date<a.date||!label(p.reference)||(s.animalEvents??[]).some(x=>x.farmId===c.farmId&&x.herdId===herd.id&&x.date>p.date)||n.animalChecks.some(x=>x.animalId===a.id&&x.farmId===c.farmId&&x.date>p.date))return no('INVALID_ANIMAL_EXIT');
  if(p.type==='departure'&&herdBlocked(s,c.farmId,herd.id,p.date))return no('HERD_HEALTH_HOLD');
  patch('animals',a,{status:p.type,exitDate:p.date,exitReference:p.reference.trim()});
  const herds=s.herds.map(x=>x.id===herd.id&&x.farmId===c.farmId?{...x,count:x.count-1,version:x.version+1}:x);
  const animalEvents=[...(s.animalEvents??[]),{id:c.id,farmId:c.farmId,herdId:herd.id,animalId:a.id,type:p.type,date:p.date,note:p.reference.trim(),quantity:1,unit:'head',verification:'declared'}];
  return {ok:true,state:{...s,...n,herds,animalEvents,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};}
 case 'field.water':{
  const f=get('fishCycles',p.cycleId);
  if(!fresh('waterChecks')||!f||f.status!=='active'||!day(p.date)||p.date<f.start||!int(p.phHundredths)||p.phHundredths>1400||!Number.isSafeInteger(p.temperatureDeciC)||p.temperatureDeciC< -100||p.temperatureDeciC>600||!int(p.oxygenMilli)||p.oxygenMilli>100000||!label(p.reference))return no('INVALID_WATER_CHECK');
  add('waterChecks',{cycleId:f.id,date:p.date,phHundredths:p.phHundredths,temperatureDeciC:p.temperatureDeciC,oxygenMilli:p.oxygenMilli,reference:p.reference.trim(),assessment:'not_assessed'});break;}
 case 'field.trial':{
  const e=get('experiments',p.experimentId);
  if(!fresh('fieldTrials')||!e||e.status!=='running'||!['control','variant'].includes(p.arm)||!day(p.date)||!int(p.quantityG)||!int(p.areaM2)||!p.areaM2||!label(p.sample)||!label(p.reference)||n.fieldTrials.some(x=>x.farmId===c.farmId&&x.experimentId===e.id&&x.arm===p.arm&&x.sample===p.sample.trim()))return no('INVALID_FIELD_TRIAL');
  add('fieldTrials',{experimentId:e.id,arm:p.arm,date:p.date,quantityG:p.quantityG,areaM2:p.areaM2,sample:p.sample.trim(),reference:p.reference.trim(),mode:'declared_measurement'});break;}
 case 'field.climate':{
  if(!fresh('climateDays')||p.consent!==true||!label(p.reference))return no('INVALID_CLIMATE');
  const result=climateImport(p.data,p.asOf);if(!result)return no('INVALID_CLIMATE');
  add('climateDays',{...result,reference:p.reference.trim()});break;}
 default:return no('UNKNOWN_KIND');
 }
 return {ok:true,state:{...s,...n,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}

// Trends only: measured observations, no biological threshold or prescription.
export function pondTrend(s,farmId,cycleId){const cycle=(s.fishCycles??[]).find(x=>x.id===cycleId&&x.farmId===farmId);if(!cycle)return null;const rows=fieldState(s).waterChecks.filter(x=>x.farmId===farmId&&x.cycleId===cycleId).slice().sort((a,b)=>a.date.localeCompare(b.date));const first=rows[0],last=rows.at(-1);return {count:rows.length,firstDate:first?.date??null,lastDate:last?.date??null,delta:rows.length>=2?{phHundredths:last.phHundredths-first.phHundredths,temperatureDeciC:last.temperatureDeciC-first.temperatureDeciC,oxygenMilli:last.oxygenMilli-first.oxygenMilli}:null,assessment:'not_assessed'};}
