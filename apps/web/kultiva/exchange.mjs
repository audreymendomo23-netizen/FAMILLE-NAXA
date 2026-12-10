import {applyMarket,priceTotal,lotAvailability} from './market.mjs';
import {passport} from './supply.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const no=reason=>({ok:false,reason});
export function publicLocalPassport(s,farmId,lotId){
 const p=passport(s,farmId,lotId);if(!p)return null;
 return {schema:'agricolte.local.trace.v2',lotId:p.lotId,crop:p.crop,harvestDate:p.harvestDate,harvestG:p.harvestG,availableG:p.availableG,held:p.held,batches:p.batches.map(b=>({id:b.id,product:b.product,inputG:b.inputG,outputG:b.outputG,quality:b.quality})),deliveredG:p.deliveries.reduce((n,x)=>n+x.quantityG,0),certified:false};
}
// Reviewed observations only; a descriptive median is not a market forecast.
export function localPriceSummary(s,farmId,asOf){
 if(!day(asOf)||!s.farms.some(x=>x.id===farmId))return [];
 const groups=new Map();
 for(const x of (s.launchDossiers??[]).filter(x=>x.farmId===farmId&&x.domain==='prices'&&x.status==='reviewed_local')){
  const p=x.fields;if(!label(p.f0)||!label(p.f2)||!label(p.f4)||!day(p.f3)||p.f3>asOf||!Number.isSafeInteger(p.f1)||p.f1<=0)continue;
  const k=JSON.stringify([p.f0.trim().toLowerCase(),p.f2.trim().toLowerCase()]),g=groups.get(k)??{product:p.f0,market:p.f2,rows:[]};
  g.rows.push({price:p.f1,date:p.f3,source:p.f4});groups.set(k,g);
 }
 return [...groups.values()].map(g=>{const v=g.rows.map(x=>x.price).sort((a,b)=>a-b),n=v.length,m=Math.floor(n/2);return {product:g.product,market:g.market,count:n,min:v[0],max:v[n-1],medianXaf:n%2?String(v[m]):((BigInt(v[m-1])+BigInt(v[m]))/2n).toString(),firstDate:g.rows.map(x=>x.date).sort()[0],lastDate:g.rows.map(x=>x.date).sort().at(-1),sources:[...new Set(g.rows.map(x=>x.source))],verified:false};});
}
export function applyExchange(s,c){
 if(s?.schema!==1||![c?.id,c?.farmId,c?.entityId].every(id)||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0)return no('INVALID_COMMAND');
 const old=s.outbox.find(x=>x.id===c.id);if(old)return JSON.stringify(stable(old.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{},own=k=>(s[k]??[]).filter(x=>x.farmId===c.farmId),get=k=>own(k).find(x=>x.id===c.entityId),fresh=k=>c.expectedVersion===0&&!(s[k]??[]).some(x=>x.id===c.entityId);
 if(!s.farms.some(x=>x.id===c.farmId)||!day(p.date)||!label(p.reference))return no('INVALID_EXCHANGE');
 let next=s;
 const add=(k,v)=>{next={...next,[k]:[...(next[k]??[]),{id:c.entityId,farmId:c.farmId,date:p.date,reference:p.reference.trim(),version:1,...v}]}};
 const patch=(k,x,v)=>{next={...next,[k]:next[k].map(y=>y.id===x.id&&y.farmId===c.farmId?{...y,...v,version:y.version+1}:y)}};
 const match=x=>x&&x.version===c.expectedVersion&&Number.isSafeInteger(x.version+1)&&p.date>=x.date;
 const terms=()=>priceTotal(p.quantityG,p.priceXafPerKg)!==null&&day(p.expiry)&&p.expiry>=p.date;
 switch(c.kind){
 case 'exchange.quote':{
  const h=s.events.find(x=>x.id===p.lotId&&x.farmId===c.farmId&&x.type==='harvest'&&x.unit==='g');
  if(!fresh('exchangeQuotes')||!h||p.date<h.date||!terms()||p.quantityG>h.quantity||!label(p.buyerAlias)||!label(p.title))return no('INVALID_QUOTE');
  add('exchangeQuotes',{lotId:h.id,title:p.title.trim(),buyerAlias:p.buyerAlias.trim(),quantityG:p.quantityG,priceXafPerKg:p.priceXafPerKg,expiry:p.expiry,status:'proposed',history:[]});break;}
 case 'exchange.counter':{
  const q=get('exchangeQuotes');if(!match(q)||q.status!=='proposed'||p.date>q.expiry||!terms()||p.quantityG>(s.events.find(x=>x.id===q.lotId&&x.farmId===c.farmId)?.quantity??0))return no('INVALID_COUNTER');
  patch('exchangeQuotes',q,{quantityG:p.quantityG,priceXafPerKg:p.priceXafPerKg,expiry:p.expiry,date:p.date,reference:p.reference.trim(),history:[...q.history,{date:q.date,reference:q.reference,quantityG:q.quantityG,priceXafPerKg:q.priceXafPerKg,expiry:q.expiry}]});break;}
 case 'exchange.accept':{
  const q=get('exchangeQuotes');if(!match(q)||q.status!=='proposed'||p.date>q.expiry||p.confirm!==true||!id(p.offerId)||!id(p.orderId)||p.offerId===p.orderId)return no('INVALID_ACCEPTANCE');
  const offered=applyMarket(s,{id:c.id,farmId:c.farmId,entityId:p.offerId,kind:'offer.create',expectedVersion:0,payload:{lotId:q.lotId,title:q.title,quantityG:q.quantityG,priceXafPerKg:q.priceXafPerKg}});
  if(!offered.ok||offered.duplicate)return no(offered.reason??'INVALID_OFFER');
  const reserved=applyMarket({...offered.state,outbox:s.outbox},{id:c.id,farmId:c.farmId,entityId:p.orderId,kind:'order.reserve',expectedVersion:1,payload:{offerId:p.offerId,buyerAlias:q.buyerAlias,quantityG:q.quantityG}});
  if(!reserved.ok||reserved.duplicate)return no(reserved.reason??'INVALID_ORDER');
  next=reserved.state;patch('exchangeQuotes',q,{status:'accepted_local',orderId:p.orderId,decisionDate:p.date,decisionReference:p.reference.trim()});break;}
 case 'exchange.reject':{const q=get('exchangeQuotes');if(!match(q)||q.status!=='proposed')return no('INVALID_QUOTE');patch('exchangeQuotes',q,{status:'rejected_local',decisionDate:p.date,decisionReference:p.reference.trim()});break;}
 case 'exchange.dispute':{
  const o=(s.orders??[]).find(x=>x.id===p.orderId&&x.farmId===c.farmId&&x.state!=='cancelled');
  if(!fresh('exchangeDisputes')||!o||!label(p.reason)||own('exchangeDisputes').some(x=>x.orderId===o.id&&x.status==='open'))return no('INVALID_DISPUTE');
  add('exchangeDisputes',{orderId:o.id,reason:p.reason.trim(),status:'open'});break;}
 case 'exchange.resolve':{const x=get('exchangeDisputes');if(!match(x)||x.status!=='open'||!['agreement_declared','unresolved_closed'].includes(p.outcome)||p.confirm!==true)return no('INVALID_RESOLUTION');patch('exchangeDisputes',x,{status:p.outcome,resolutionDate:p.date,resolutionReference:p.reference.trim()});break;}
 case 'exchange.intervention':{
  const b=(s.bookings??[]).find(x=>x.id===p.bookingId&&x.farmId===c.farmId&&['reserved','completed_declared'].includes(x.status));
  if(!fresh('exchangeInterventions')||!b||p.date<b.start||p.date>b.end||!label(p.note)||own('exchangeInterventions').some(x=>x.bookingId===b.id&&x.reference.toUpperCase()===p.reference.trim().toUpperCase()))return no('INVALID_INTERVENTION');
  if((p.operator!==undefined||p.condition!==undefined)&&(!label(p.operator)||!['good','damaged','unassessed'].includes(p.condition)))return no('INVALID_INTERVENTION_DETAILS');
  add('exchangeInterventions',{bookingId:b.id,equipmentId:b.equipmentId,note:p.note.trim(),...(p.operator===undefined?{}:{operator:p.operator.trim(),condition:p.condition})});break;}
 case 'exchange.interventionDispute':{const x=get('exchangeInterventions');if(!match(x)||x.disputeStatus||!label(p.reason)||p.confirm!==true)return no('INVALID_INTERVENTION_DISPUTE');patch('exchangeInterventions',x,{disputeStatus:'open',disputeReason:p.reason.trim(),disputeDate:p.date,disputeReference:p.reference.trim()});break;}
 case 'exchange.interventionResolve':{const x=get('exchangeInterventions');if(!match(x)||x.disputeStatus!=='open'||p.date<x.disputeDate||!['agreement_declared','unresolved_closed'].includes(p.outcome)||p.confirm!==true)return no('INVALID_INTERVENTION_RESOLUTION');patch('exchangeInterventions',x,{disputeStatus:p.outcome,resolutionDate:p.date,resolutionReference:p.reference.trim()});break;}
 case 'exchange.labProposal':{
  const trial=(s.experiments??[]).find(x=>x.id===p.experimentId&&x.farmId===c.farmId&&x.status==='closed'&&x.closureMode==='declared_measurements');
  const cycle=s.cycles.find(x=>x.id===p.cycleId&&x.farmId===c.farmId&&x.status==='active');
  const rows=(s.fieldTrials??[]).filter(x=>x.farmId===c.farmId&&x.experimentId===trial?.id);
  if(!fresh('labProposals')||!trial||!cycle||p.date<trial.closedDate||p.date<cycle.start||!['control','variant'].every(a=>rows.filter(x=>x.arm===a).length>=2)||p.confirm!==true||!label(p.note)||own('labProposals').some(x=>x.experimentId===trial.id&&x.cycleId===cycle.id))return no('MEASURED_TRIAL_REVIEW_REQUIRED');
  add('labProposals',{experimentId:trial.id,cycleId:cycle.id,note:p.note.trim(),status:'draft_review_required',scientificValidation:false,productionEffect:false});break;}
 case 'exchange.post':{if(!fresh('exchangePosts')||!label(p.note)||p.confirm!==true)return no('INVALID_POST');add('exchangePosts',{note:p.note.trim(),status:'visible_local'});break;}
 case 'exchange.report':{const x=own('exchangePosts').find(x=>x.id===p.postId&&x.status==='visible_local');if(!fresh('exchangeReports')||!x||p.date<x.date||!label(p.reason))return no('INVALID_REPORT');add('exchangeReports',{postId:x.id,reason:p.reason.trim(),status:'pending'});break;}
 case 'exchange.moderate':{const x=get('exchangeReports'),post=x&&own('exchangePosts').find(y=>y.id===x.postId);if(!match(x)||x.status!=='pending'||!post||!['hide','dismiss'].includes(p.outcome)||p.confirm!==true)return no('INVALID_MODERATION');patch('exchangeReports',x,{status:p.outcome,reviewDate:p.date,reviewReference:p.reference.trim()});if(p.outcome==='hide'&&post.status!=='hidden_local')patch('exchangePosts',post,{status:'hidden_local'});break;}
 case 'exchange.appeal':{
  const x=get('exchangeReports');if(!match(x)||x.status!=='hide'||x.appealDate||p.date<x.reviewDate||!label(p.reason)||p.confirm!==true)return no('INVALID_MODERATION_APPEAL');
  patch('exchangeReports',x,{status:'appealed',appealDate:p.date,appealReason:p.reason.trim(),appealReference:p.reference.trim()});break;}
 case 'exchange.appealReview':{
  const x=get('exchangeReports'),post=x&&own('exchangePosts').find(y=>y.id===x.postId);
  if(!match(x)||x.status!=='appealed'||!post||p.date<x.appealDate||!['restore','uphold'].includes(p.outcome)||p.confirm!==true)return no('INVALID_APPEAL_REVIEW');
  patch('exchangeReports',x,{status:p.outcome==='restore'?'restored':'upheld',appealReviewDate:p.date,appealReviewReference:p.reference.trim()});
  if(p.outcome==='restore'&&post.status==='hidden_local'&&!own('exchangeReports').some(y=>y.id!==x.id&&y.postId===post.id&&['hide','appealed','upheld'].includes(y.status)))patch('exchangePosts',post,{status:'visible_local'});break;}
 default:return no('UNKNOWN_KIND');
 }
 return {ok:true,state:{...next,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
