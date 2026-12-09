// Local agricultural domain. Adaptation of NAXA contracts' explicit conflict policy
// and BOOTIK-derived duo-stock-movement integer units and scope checks.
// No authentication or server acknowledgement is claimed by this local module.
export const initial=()=>({schema:1,farms:[],plots:[],cycles:[],events:[],outbox:[]});
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
const label=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=120;
const qty=v=>Number.isSafeInteger(v)&&v>0;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const fail=reason=>({ok:false,reason});
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function applyFarm(state,command){
 if(!state||state.schema!==1||!command||!id(command.id)||!id(command.farmId)||!id(command.entityId)||!Number.isSafeInteger(command.expectedVersion)||command.expectedVersion<0)return fail('INVALID_COMMAND');
 const previous=state.outbox.find(e=>e.id===command.id);
 if(previous)return eq(previous.command,command)?{ok:true,state,duplicate:true}:fail('EVENT_ID_COLLISION');
 const farm=state.farms.find(f=>f.id===command.farmId),p=command.payload??{}; let collection,record;
 switch(command.kind){
 case 'farm.create':
  if(farm||command.entityId!==command.farmId||command.expectedVersion!==0||!label(p.name)||!['individual','family','employer','multisite','cooperative','industry','institution'].includes(p.structure))return fail('INVALID_FARM');
  collection='farms';record={id:command.entityId,name:p.name.trim(),structure:p.structure,version:1};break;
 case 'plot.create':
  if(!farm||state.plots.some(x=>x.id===command.entityId)||command.expectedVersion!==0||!label(p.name)||!qty(p.areaM2))return fail('INVALID_PLOT');
  collection='plots';record={id:command.entityId,farmId:farm.id,name:p.name.trim(),areaM2:p.areaM2,version:1};break;
 case 'cycle.create':
  if(!farm||!state.plots.some(x=>x.id===p.plotId&&x.farmId===farm.id)||state.cycles.some(x=>x.id===command.entityId)||command.expectedVersion!==0||!label(p.crop)||!date(p.start))return fail('INVALID_CYCLE');
  if(state.cycles.some(x=>x.plotId===p.plotId&&x.status==='active'))return fail('ACTIVE_CYCLE_EXISTS');
  collection='cycles';record={id:command.entityId,farmId:farm.id,plotId:p.plotId,crop:p.crop.trim(),start:p.start,status:'active',version:1};break;
 case 'cycle.close':{
  const cycle=state.cycles.find(x=>x.id===command.entityId&&x.farmId===command.farmId);
  if(!cycle||cycle.status!=='active')return fail('INVALID_CYCLE');
  if(cycle.version!==command.expectedVersion)return fail('VERSION_CONFLICT');
  if((state.plans??[]).some(x=>x.cycleId===cycle.id&&x.status==='planned'))return fail('OPEN_PLANS');
  if((state.irrigations??[]).some(x=>x.cycleId===cycle.id&&x.farmId===cycle.farmId&&x.date>p.end)||(state.nurseries??[]).some(x=>x.farmId===cycle.farmId&&x.moves.some(m=>m.cycleId===cycle.id&&m.date>p.end)))return fail('INVALID_DATE');
  if((state.varietyDeclarations??[]).some(x=>x.farmId===cycle.farmId&&x.cycleId===cycle.id&&x.date>p.end))return fail('INVALID_DATE');
  if(!date(p.end)||p.end<cycle.start||state.events.some(e=>e.cycleId===cycle.id&&e.date>p.end)||(state.movements??[]).some(e=>e.cycleId===cycle.id&&e.date>p.end)||(state.plans??[]).some(x=>x.cycleId===cycle.id&&x.closedDate&&x.closedDate>p.end))return fail('INVALID_DATE');
  collection='cycles';record={...cycle,status:'closed',end:p.end,version:cycle.version+1};break;}
 case 'event.record':{
  const cycle=state.cycles.find(x=>x.id===p.cycleId&&x.farmId===command.farmId);
  if(!cycle||cycle.status!=='active'||state.events.some(x=>x.id===command.entityId)||command.expectedVersion!==0||!date(p.date)||p.date<cycle.start||!label(p.note)||!['observation','input','harvest','expense'].includes(p.type))return fail('INVALID_EVENT');
  if(p.type!=='observation'&&(!qty(p.quantity)||!({input:['g','ml','piece'],harvest:['g'],expense:['XAF']}[p.type].includes(p.unit))))return fail('INVALID_QUANTITY');
  collection='events';record={id:command.entityId,farmId:cycle.farmId,cycleId:cycle.id,date:p.date,note:p.note.trim(),type:p.type,quantity:p.type==='observation'?null:p.quantity,unit:p.type==='observation'?null:p.unit,version:1};break;}
 default:return fail('UNKNOWN_KIND');
 }
 const entries=state[collection];const next=entries.some(x=>x.id===record.id)?entries.map(x=>x.id===record.id?record:x):[...entries,record];
 return {ok:true,state:{...state,[collection]:next,outbox:[...state.outbox,{id:command.id,command:JSON.parse(JSON.stringify(command)),state:'local_only'}]}};
}
export function farmSummary(state,farmId){
 const events=state.events.filter(x=>x.farmId===farmId);
 return {plots:state.plots.filter(x=>x.farmId===farmId).length,activeCycles:state.cycles.filter(x=>x.farmId===farmId&&x.status==='active').length,harvestG:events.filter(x=>x.type==='harvest').reduce((a,x)=>a+x.quantity,0),expensesXaf:events.filter(x=>x.type==='expense').reduce((a,x)=>a+x.quantity,0)};
}
