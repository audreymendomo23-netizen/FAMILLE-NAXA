// CDC Hotel H8 / Campus §§16.3,20.4. Purchase order extension of existing integer XAF / milli-quantity convention. No receipt or supplier settlement.
export function purchaseOrder({order,actor,action,expectedVersion,reference}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const reject=reason=>({status:'rejected',reason});
 if(!order||!['campus237','naxa-hotel'].includes(order.appId)||!['id','organizationId','siteId','supplierId'].every(k=>id(order[k]))||!Number.isSafeInteger(order.version)||order.version<0||order.version!==expectedVersion||!actor||!id(actor.id)||!['appId','organizationId','siteId'].every(k=>actor[k]===order[k])||!id(reference)||!Array.isArray(order.lines)||!order.lines.length)return reject('INVALID_CONTEXT');
 const rules={submit:['draft','submitted',['buyer','manager']],approve:['submitted','approved',['manager']],send:['approved','ordered',['buyer','manager']],cancel:['draft','cancelled',['buyer','manager']]};
 if(!Object.hasOwn(rules,action))return reject('INVALID_ACTION');
 const [from,to,roles]=rules[action];if(order.state!==from||!roles.includes(actor.role))return reject('TRANSITION_DENIED');
 const seen=new Set();let total=0;
 for(const line of order.lines){if(!line||!id(line.itemId)||seen.has(line.itemId)||!Number.isSafeInteger(line.quantityMilli)||line.quantityMilli<=0||!Number.isSafeInteger(line.priceXaf)||line.priceXaf<0)return reject('INVALID_LINE');seen.add(line.itemId);const product=BigInt(line.quantityMilli)*BigInt(line.priceXaf);if(product%1000n!==0n||product/1000n>BigInt(Number.MAX_SAFE_INTEGER))return reject('ROUNDING_RULE_REQUIRED');total+=Number(product/1000n);if(!Number.isSafeInteger(total))return reject('OVERFLOW')}
 return {status:'ready_for_server_transaction',orderId:order.id,appId:order.appId,siteId:order.siteId,organizationId:order.organizationId,supplierId:order.supplierId,actorId:actor.id,from,to,expectedVersion,reference,totalXaf:total};
}
