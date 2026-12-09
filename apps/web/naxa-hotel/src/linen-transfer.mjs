// CDC H5. Conservation of linen stock across states; no write.
export function linenTransfer({stock,actor,event,seenIds}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'rejected',reason});
 const states=['clean','dirty','laundry','lost','worn'];
 if(!stock||!['id','organizationId','siteId'].every(k=>id(stock[k]))||!Number.isSafeInteger(stock.version)||stock.version<0||!stock.counts||!states.every(k=>Number.isSafeInteger(stock.counts[k])&&stock.counts[k]>=0)||!actor||!id(actor.id)||actor.organizationId!==stock.organizationId||actor.siteId!==stock.siteId||!['housekeeping','governor','manager'].includes(actor.role)||!event||!id(event.id)||event.expectedVersion!==stock.version||!Number.isSafeInteger(event.quantity)||event.quantity<=0||!Array.isArray(seenIds)||seenIds.includes(event.id))return fail('INVALID_CONTEXT');
 const flows={clean:['dirty','lost','worn'],dirty:['laundry','lost','worn'],laundry:['clean','lost','worn'],lost:[],worn:[]};
 if(!states.includes(event.from)||!flows[event.from].includes(event.to))return fail('INVALID_TRANSITION');
 if(['lost','worn'].includes(event.to)&&(!['governor','manager'].includes(actor.role)||!id(event.reason)))return fail('APPROVAL_REQUIRED');
 if(stock.counts[event.from]<event.quantity)return fail('INSUFFICIENT_LINEN');
 const counts=Object.fromEntries(states.map(k=>[k,stock.counts[k]]));counts[event.from]-=event.quantity;counts[event.to]+=event.quantity;
 if(!Number.isSafeInteger(counts[event.to]))return fail('OVERFLOW');
 return {status:'ready_for_server_transaction',stockId:stock.id,organizationId:stock.organizationId,siteId:stock.siteId,actorId:actor.id,eventId:event.id,expectedVersion:stock.version,counts,quantity:event.quantity,from:event.from,to:event.to,reason:event.reason??null};
}
