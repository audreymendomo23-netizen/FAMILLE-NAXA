// Shared canonical candidate: reuse existing domain reducers, no client-supplied snapshots.
import {initial,applyFarm} from './farm.mjs';
import {applyMarket} from './market.mjs';
import {applyOperations} from './operations.mjs';
import {applySectors} from './sectors.mjs';
import {applySupply} from './supply.mjs';
import {applyLaunch} from './launch.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const same=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const rules={
 'plot.create':[applyFarm,['name','areaM2']],
 'cycle.create':[applyFarm,['plotId','crop','start']],
 'cycle.close':[applyFarm,['end']],
 'event.record':[applyFarm,['cycleId','date','note','type','quantity','unit']],
 'offer.create':[applyMarket,['lotId','title','quantityG','priceXafPerKg']],
 'offer.cancel':[applyMarket,[]], 'offer.close':[applyMarket,['reference']],
 'order.reserve':[applyMarket,['offerId','buyerAlias','quantityG']],
 'order.partial':[applyMarket,['quantityG','reference']], 'order.cancel':[applyMarket,[]],
 'order.deliver':[applyMarket,['reference']], 'order.cancelRemainder':[applyMarket,['reference']],
 'input.create':[applyOperations,['name','sku','category','unit']],
 'input.move':[applyOperations,['quantity','date','reference','type','cycleId','supplier']],
 'plan.create':[applyOperations,['cycleId','title','due','category']],
 'plan.complete':[applyOperations,['date','reference']], 'plan.cancel':[applyOperations,['date','reference']],
 'batch.create':[applySupply,['lotId','product','date','inputG','outputG','reference']],
 'batch.review':[applySupply,['decision','reference']], 'batch.hold':[applySupply,['date','reference']],
 'herd.create':[applySectors,['name','species','count','date']],
 'herd.event':[applySectors,['date','type','quantity','note']],
 'pond.create':[applySectors,['name','areaM2']],
 'fish.create':[applySectors,['pondId','species','count','date']],
 'fish.event':[applySectors,['date','type','quantity','note']],
 'fish.close':[applySectors,['date']],
 'group.create':[applySectors,['name','capacity']], 'member.add':[applySectors,['groupId','alias','reference']],
 'member.suspend':[applySectors,['date','reference']], 'member.restore':[applySectors,['date','reference']],
 'pledge.create':[applySectors,['memberId','amountXaf','purpose','due']], 'pledge.cancel':[applySectors,['date','reference']],
 'launch.create':[applyLaunch,['domain','fields']], 'launch.transition':[applyLaunch,['domain','to','reference']]
};
export const canonicalKinds=Object.freeze(Object.keys(rules));
export function canonicalSeed(siteId,name,structure='individual'){
 if(!uuid(siteId)||typeof name!=='string'||!name.trim()||name.trim().length>120||!['individual','family','employer','multisite','cooperative','industry','institution'].includes(structure))throw Error('INVALID_SITE');
 return {...initial(),farms:[{id:siteId,name:name.trim(),structure,version:1}]};
}
export function canonicalApply(state,siteId,c){
 if(!uuid(siteId)||state?.schema!==1||state.farms?.length!==1||state.farms[0].id!==siteId||!Array.isArray(state.outbox)||!plain(c)||!uuid(c.id)||!uuid(c.entityId)||c.farmId!==siteId||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0||!Object.hasOwn(rules,c.kind)||!plain(c.payload)||Object.keys(c).some(k=>!['id','entityId','farmId','kind','expectedVersion','payload'].includes(k)))return {ok:false,reason:'INVALID_SCOPE_OR_COMMAND'};
 const [reduce,keys]=rules[c.kind];
 if(Object.keys(c.payload).some(k=>!keys.includes(k)))return {ok:false,reason:'INVALID_PAYLOAD'};
 if(c.kind.startsWith('launch.')&&c.payload.domain!=='recall')return {ok:false,reason:'UNSUPPORTED_DOMAIN'};
 // Enforce UUID references in the interoperable protocol.
 for(const k of ['plotId','cycleId','lotId','offerId','groupId','memberId','pondId'])if(c.payload[k]!=null&&c.payload[k]!==''&&!uuid(c.payload[k]))return {ok:false,reason:'INVALID_REFERENCE'};
 if(JSON.stringify(c).length>4096)return {ok:false,reason:'COMMAND_TOO_LARGE'};
 const prior=state.outbox.find(x=>x.id===c.id);
 if(prior)return same(prior.command,c)?{ok:true,state,duplicate:true}:{ok:false,reason:'EVENT_ID_COLLISION'};
 if(state.outbox.length>=1000)return {ok:false,reason:'SITE_JOURNAL_LIMIT'};
 try{const result=reduce(state,c);if(!result.ok)return result;
  if(result.state.outbox.length!==state.outbox.length+1||JSON.stringify(result.state).length>2_000_000)return {ok:false,reason:'SNAPSHOT_LIMIT'};
  return result;
 }catch{return {ok:false,reason:'INVALID_COMMAND'}}
}
export function canonicalPreflight(s,siteId){
 if(!uuid(siteId)||!Array.isArray(s?.outbox))return null;
 const commands=[],unsupported=[];
 for(const row of s.outbox){const c=row?.command;if(c?.farmId!==siteId)continue;
  if(c.kind==='farm.create')continue;
  if(!Object.hasOwn(rules,c.kind)||c.kind.startsWith('launch.')&&c.payload?.domain!=='recall'){unsupported.push(c.id);continue}
  commands.push(c);
 }
 // Unsupported commands may affect invariants of supported commands; never silently upload a partial history.
 return {commands,unsupported,ready:unsupported.length===0,acknowledged:0};
}
