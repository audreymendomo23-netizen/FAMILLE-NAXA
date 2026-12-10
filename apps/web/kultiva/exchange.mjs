import {applyMarket,priceTotal,lotAvailability,offerAvailability,deliveredQuantity,allocatedQuantity} from './market.mjs';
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
const committedDemandQuantity=(s,q)=>{const o=(s.orders??[]).find(x=>x.id===q.orderId&&x.farmId===q.farmId);return !o?q.quantityG:o.state==='cancelled'?0:allocatedQuantity(o)};
export function remainingDemand(s,d){return Number(BigInt(d.quantityG)-(s.exchangeQuotes??[]).filter(q=>q.farmId===d.farmId&&q.demandId===d.id&&q.status==='accepted_local').reduce((n,q)=>n+BigInt(committedDemandQuantity(s,q)),0n))}
export function contractCurrent(s,c){const o=(s.orders??[]).find(x=>x.id===c.orderId&&x.farmId===c.farmId);return !!o&&o.version===c.orderVersion&&o.state==='reserved'}
const usableDemand=(s,d,date,qty)=>d.status==='reviewed_local'&&date>=d.reviewDate&&date<=d.due&&Number.isSafeInteger(qty)&&qty>0&&qty<=remainingDemand(s,d);
export function catalogQuantity(s,x){if(x.mode==='future')return x.quantityG;const o=(s.offers??[]).find(o=>o.id===x.targetId&&o.farmId===x.farmId);return o?offerAvailability(s,o)??0:0}
// Reviewed observations only; a descriptive median is not a market forecast.
export function localPriceSummary(s,farmId,asOf){
 if(!day(asOf)||!s.farms.some(x=>x.id===farmId))return [];
 const groups=new Map();
 for(const x of (s.launchDossiers??[]).filter(x=>x.farmId===farmId&&x.domain==='prices'&&x.status==='reviewed_local')){
  const p=x.fields;if(!label(p.f0)||!label(p.f2)||!label(p.f4)||!day(p.f3)||p.f3>asOf||!Number.isSafeInteger(p.f1)||p.f1<=0)continue;
  const k=JSON.stringify([p.f0.trim().toLowerCase(),p.f2.trim().toLowerCase(),'unclassified','kg']),g=groups.get(k)??{product:p.f0,market:p.f2,grade:'unclassified',unit:'kg',rows:[]};
  g.rows.push({price:p.f1,date:p.f3,source:p.f4});groups.set(k,g);
 }
 for(const p of (s.exchangePrices??[]).filter(x=>x.farmId===farmId&&x.date<=asOf)){
  const k=JSON.stringify([p.product.toLowerCase(),p.market.toLowerCase(),p.grade.toLowerCase(),p.unit]),g=groups.get(k)??{product:p.product,market:p.market,grade:p.grade,unit:p.unit,rows:[]};g.rows.push({price:p.price,date:p.date,source:p.reference});groups.set(k,g);
 }
 return [...groups.values()].map(g=>{const v=g.rows.map(x=>x.price).sort((a,b)=>a-b),n=v.length,m=Math.floor(n/2);return {product:g.product,market:g.market,grade:g.grade,unit:g.unit,count:n,min:v[0],max:v[n-1],medianXaf:n%2?String(v[m]):((BigInt(v[m-1])+BigInt(v[m]))/2n).toString(),firstDate:g.rows.map(x=>x.date).sort()[0],lastDate:g.rows.map(x=>x.date).sort().at(-1),sources:[...new Set(g.rows.map(x=>x.source))],verified:false};});
}
export function groupLineCurrent(s,g,l){
 const o=(s.orders??[]).find(x=>x.id===l.orderId&&x.farmId===g.farmId),m=(s.members??[]).find(x=>x.id===l.memberId&&x.farmId===g.farmId&&x.groupId===g.groupId&&x.status==='active');
 return !!o&&!!m&&o.state==='reserved'&&o.version===l.orderVersion&&m.version===l.memberVersion&&m.alias.toLowerCase()===o.buyerAlias.toLowerCase()&&offerAvailability(s,(s.offers??[]).find(x=>x.id===o.offerId&&x.farmId===g.farmId)??{state:'closed'})!==null&&!((s.launchDossiers??[]).some(x=>x.farmId===g.farmId&&x.domain==='recall'&&x.fields.f0===o.lotId&&x.status==='reviewed_local'));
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
 case 'exchange.catalog':{
  if(!fresh('exchangeCatalog')||!['present','future'].includes(p.mode)||!label(p.grade)||!label(p.location)||!day(p.available)||p.available<p.date||p.confirm!==true||own('exchangeCatalog').some(x=>x.targetId===p.targetId&&x.mode===p.mode))return no('INVALID_CATALOG');
  const offer=(s.offers??[]).find(x=>x.id===p.targetId&&x.farmId===c.farmId&&x.state==='open');
  const cycle=s.cycles.find(x=>x.id===p.targetId&&x.farmId===c.farmId&&x.status==='active');
  if(p.mode==='present'){if(!offer||!(offerAvailability(s,offer)>0))return no('INVALID_CATALOG');add('exchangeCatalog',{mode:p.mode,targetId:offer.id,product:offer.title,grade:p.grade.trim(),location:p.location.trim(),available:p.available,quantityG:offer.quantityG,priceXafPerKg:offer.priceXafPerKg,forecast:false});}
  else{if(!cycle||p.available<cycle.start||priceTotal(p.quantityG,p.priceXafPerKg)===null)return no('INVALID_CATALOG');add('exchangeCatalog',{mode:p.mode,targetId:cycle.id,product:cycle.crop,grade:p.grade.trim(),location:p.location.trim(),available:p.available,quantityG:p.quantityG,priceXafPerKg:p.priceXafPerKg,forecast:true});}break;}
 case 'exchange.demand':{
  if(!fresh('exchangeDemands')||!label(p.product)||!label(p.buyerAlias)||!label(p.location)||!['B2C','B2B'].includes(p.audience)||!Number.isSafeInteger(p.quantityG)||p.quantityG<=0||!day(p.due)||p.due<p.date||p.confirm!==true||own('exchangeDemands').some(x=>x.reference.toLowerCase()===p.reference.trim().toLowerCase()))return no('INVALID_DEMAND');
  add('exchangeDemands',{product:p.product.trim(),buyerAlias:p.buyerAlias.trim(),location:p.location.trim(),audience:p.audience,quantityG:p.quantityG,due:p.due,status:'draft_local'});break;}
 case 'exchange.demandReview':{
  const d=get('exchangeDemands');if(!match(d)||d.status!=='draft_local'||p.date>d.due||p.confirm!==true)return no('INVALID_DEMAND_REVIEW');patch('exchangeDemands',d,{status:'reviewed_local',reviewDate:p.date,reviewReference:p.reference.trim()});break;}
 case 'exchange.demandCancel':{
  const d=get('exchangeDemands');if(!match(d)||d.status==='cancelled'||p.date<(d.reviewDate??d.date)||p.confirm!==true||own('exchangeQuotes').some(q=>q.demandId===d.id&&q.status==='accepted_local'&&committedDemandQuantity(s,q)>0))return no('INVALID_DEMAND_CANCEL');patch('exchangeDemands',d,{status:'cancelled',cancelDate:p.date,cancelReference:p.reference.trim()});break;}
 case 'exchange.priceDetailed':{
  if(!fresh('exchangePrices')||!label(p.product)||!label(p.market)||!label(p.grade)||!['kg','piece','litre'].includes(p.unit)||!Number.isSafeInteger(p.price)||p.price<=0||p.confirm!==true||own('exchangePrices').some(x=>x.product.toLowerCase()===p.product.trim().toLowerCase()&&x.market.toLowerCase()===p.market.trim().toLowerCase()&&x.grade.toLowerCase()===p.grade.trim().toLowerCase()&&x.unit===p.unit&&x.date===p.date&&x.reference.toLowerCase()===p.reference.trim().toLowerCase()))return no('INVALID_PRICE');
  add('exchangePrices',{product:p.product.trim(),market:p.market.trim(),grade:p.grade.trim(),unit:p.unit,price:p.price});break;}
 case 'exchange.quote':{
  const h=s.events.find(x=>x.id===p.lotId&&x.farmId===c.farmId&&x.type==='harvest'&&x.unit==='g');
  if(!fresh('exchangeQuotes')||!h||p.date<h.date||!terms()||p.quantityG>h.quantity||!label(p.buyerAlias)||!label(p.title))return no('INVALID_QUOTE');
  const d=p.demandId===undefined?null:own('exchangeDemands').find(x=>x.id===p.demandId);
  if(p.demandId!==undefined&&(!d||!usableDemand(s,d,p.date,p.quantityG)||p.expiry>d.due||d.buyerAlias.toLowerCase()!==p.buyerAlias.trim().toLowerCase()||d.product.toLowerCase()!==(s.cycles.find(x=>x.id===h.cycleId&&x.farmId===c.farmId)?.crop??'').toLowerCase()))return no('INVALID_DEMAND_LINK');
  add('exchangeQuotes',{lotId:h.id,title:p.title.trim(),buyerAlias:p.buyerAlias.trim(),quantityG:p.quantityG,priceXafPerKg:p.priceXafPerKg,expiry:p.expiry,status:'proposed',history:[],...(d?{demandId:d.id}:{})});break;}
 case 'exchange.counter':{
  const q=get('exchangeQuotes');if(!match(q)||q.status!=='proposed'||p.date>q.expiry||!terms()||p.quantityG>(s.events.find(x=>x.id===q.lotId&&x.farmId===c.farmId)?.quantity??0))return no('INVALID_COUNTER');
  if(q.demandId){const d=own('exchangeDemands').find(x=>x.id===q.demandId);if(!d||!usableDemand(s,d,p.date,p.quantityG)||p.expiry>d.due)return no('INVALID_DEMAND_LINK')}
  patch('exchangeQuotes',q,{quantityG:p.quantityG,priceXafPerKg:p.priceXafPerKg,expiry:p.expiry,date:p.date,reference:p.reference.trim(),history:[...q.history,{date:q.date,reference:q.reference,quantityG:q.quantityG,priceXafPerKg:q.priceXafPerKg,expiry:q.expiry}]});break;}
 case 'exchange.accept':{
  const q=get('exchangeQuotes');if(!match(q)||q.status!=='proposed'||p.date>q.expiry||p.confirm!==true||!id(p.offerId)||!id(p.orderId)||p.offerId===p.orderId)return no('INVALID_ACCEPTANCE');
  if(q.demandId){const d=own('exchangeDemands').find(x=>x.id===q.demandId);if(!d||!usableDemand(s,d,p.date,q.quantityG))return no('INVALID_DEMAND_LINK')}
  const offered=applyMarket(s,{id:c.id,farmId:c.farmId,entityId:p.offerId,kind:'offer.create',expectedVersion:0,payload:{lotId:q.lotId,title:q.title,quantityG:q.quantityG,priceXafPerKg:q.priceXafPerKg}});
  if(!offered.ok||offered.duplicate)return no(offered.reason??'INVALID_OFFER');
  const reserved=applyMarket({...offered.state,outbox:s.outbox},{id:c.id,farmId:c.farmId,entityId:p.orderId,kind:'order.reserve',expectedVersion:1,payload:{offerId:p.offerId,buyerAlias:q.buyerAlias,quantityG:q.quantityG}});
  if(!reserved.ok||reserved.duplicate)return no(reserved.reason??'INVALID_ORDER');
  next=reserved.state;patch('exchangeQuotes',q,{status:'accepted_local',orderId:p.orderId,decisionDate:p.date,decisionReference:p.reference.trim()});break;}
 case 'exchange.contractDraft':{
  const q=own('exchangeQuotes').find(x=>x.id===p.quoteId&&x.status==='accepted_local');
  const o=q&&(s.orders??[]).find(x=>x.id===q.orderId&&x.farmId===c.farmId&&x.state==='reserved');
  if(!fresh('exchangeContracts')||!q||!o||o.version!==p.orderVersion||p.date<q.decisionDate||p.confirm!==true||!label(p.note)||own('exchangeContracts').some(x=>x.orderId===o.id&&x.orderVersion===o.version))return no('INVALID_CONTRACT_DRAFT');
  add('exchangeContracts',{quoteId:q.id,orderId:o.id,orderVersion:o.version,lotId:o.lotId,buyerAlias:o.buyerAlias,quantityG:o.quantityG,totalXaf:o.totalXaf,note:p.note.trim(),status:'draft_local',signed:false});break;}
 case 'exchange.reject':{const q=get('exchangeQuotes');if(!match(q)||q.status!=='proposed')return no('INVALID_QUOTE');patch('exchangeQuotes',q,{status:'rejected_local',decisionDate:p.date,decisionReference:p.reference.trim()});break;}
 case 'exchange.dispute':{
  const o=(s.orders??[]).find(x=>x.id===p.orderId&&x.farmId===c.farmId&&x.state!=='cancelled');
  if(!fresh('exchangeDisputes')||!o||!label(p.reason)||own('exchangeDisputes').some(x=>x.orderId===o.id&&['open','mediating','appealed'].includes(x.status)))return no('INVALID_DISPUTE');
  add('exchangeDisputes',{orderId:o.id,reason:p.reason.trim(),status:'open'});break;}
 case 'exchange.resolve':{const x=get('exchangeDisputes');if(!match(x)||!['open','mediating'].includes(x.status)||p.date<(x.mediationDate??x.date)||!['agreement_declared','unresolved_closed'].includes(p.outcome)||p.confirm!==true)return no('INVALID_RESOLUTION');patch('exchangeDisputes',x,{status:p.outcome,resolutionDate:p.date,resolutionReference:p.reference.trim()});break;}
 case 'exchange.mediate':{
  const x=get('exchangeDisputes');if(!match(x)||x.status!=='open'||!label(p.mediator)||!label(p.note)||p.confirm!==true)return no('INVALID_MEDIATION');
  patch('exchangeDisputes',x,{status:'mediating',mediator:p.mediator.trim(),mediationNote:p.note.trim(),mediationDate:p.date,mediationReference:p.reference.trim()});break;}
 case 'exchange.disputeAppeal':{
  const x=get('exchangeDisputes');if(!match(x)||!['agreement_declared','unresolved_closed'].includes(x.status)||x.appealDate||p.date<x.resolutionDate||!label(p.reason)||p.confirm!==true||own('exchangeDisputes').some(y=>y.id!==x.id&&y.orderId===x.orderId&&['open','mediating','appealed'].includes(y.status)))return no('INVALID_DISPUTE_APPEAL');
  patch('exchangeDisputes',x,{status:'appealed',priorOutcome:x.status,appealDate:p.date,appealReason:p.reason.trim(),appealReference:p.reference.trim()});break;}
 case 'exchange.disputeReview':{
  const x=get('exchangeDisputes');if(!match(x)||x.status!=='appealed'||p.date<x.appealDate||!['agreement_declared','unresolved_closed'].includes(p.outcome)||!label(p.note)||p.confirm!==true)return no('INVALID_DISPUTE_REVIEW');
  patch('exchangeDisputes',x,{status:p.outcome,appealReviewDate:p.date,appealReviewReference:p.reference.trim(),appealReviewNote:p.note.trim()});break;}
 case 'exchange.rating':{
  const o=(s.orders??[]).find(x=>x.id===p.orderId&&x.farmId===c.farmId&&['delivered','remainder_cancelled'].includes(x.state)&&deliveredQuantity(x)>0);
  if(!fresh('exchangeRatings')||!o||!Number.isInteger(p.score)||p.score<1||p.score>5||!label(p.note)||p.confirm!==true||own('exchangeRatings').some(x=>x.orderId===o.id)||own('exchangeDisputes').some(x=>x.orderId===o.id&&['open','mediating','appealed'].includes(x.status)))return no('INVALID_RATING');
  add('exchangeRatings',{orderId:o.id,score:p.score,note:p.note.trim(),status:'declared_local',verified:false});break;}
 case 'exchange.groupage':{
  const g=own('groups').find(x=>x.id===p.groupId);
  if(!fresh('exchangeGroupages')||!g||!label(p.note)||p.confirm!==true)return no('INVALID_GROUPAGE');
  add('exchangeGroupages',{groupId:g.id,note:p.note.trim(),status:'draft_local',lines:[]});break;}
 case 'exchange.groupageAdd':{
  const g=get('exchangeGroupages'),o=(s.orders??[]).find(x=>x.id===p.orderId&&x.farmId===c.farmId&&x.state==='reserved'),m=own('members').find(x=>x.id===p.memberId&&x.groupId===g?.groupId&&x.status==='active');
  if(!match(g)||g.status!=='draft_local'||!o||!m||o.version!==p.orderVersion||m.version!==p.memberVersion||p.date<(g.lastDate??g.date)||p.confirm!==true||g.lines.length>=100||own('exchangeGroupages').some(x=>x.status!=='cancelled'&&x.lines.some(l=>l.orderId===o.id))||g.lines.some(l=>l.reference.toLowerCase()===p.reference.trim().toLowerCase()))return no('INVALID_GROUPAGE_LINE');
  const line={orderId:o.id,orderVersion:o.version,memberId:m.id,memberVersion:m.version,quantityG:o.quantityG,totalXaf:o.totalXaf,date:p.date,reference:p.reference.trim()};
  if(!groupLineCurrent(s,g,line))return no('INVALID_GROUPAGE_LINE');
  patch('exchangeGroupages',g,{lines:[...g.lines,line],lastDate:p.date});break;}
 case 'exchange.groupageFinalize':case 'exchange.groupageCancel':{
  const g=get('exchangeGroupages');if(!match(g)||g.status!=='draft_local'||p.date<(g.lastDate??g.date)||p.confirm!==true)return no('INVALID_GROUPAGE_DECISION');
  if(c.kind==='exchange.groupageFinalize'&&(new Set(g.lines.map(l=>l.memberId)).size<2||!g.lines.every(l=>groupLineCurrent(s,g,l))))return no('STALE_OR_INCOMPLETE_GROUPAGE');
  patch('exchangeGroupages',g,{status:c.kind==='exchange.groupageFinalize'?'prepared_local':'cancelled',decisionDate:p.date,decisionReference:p.reference.trim()});break;}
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
