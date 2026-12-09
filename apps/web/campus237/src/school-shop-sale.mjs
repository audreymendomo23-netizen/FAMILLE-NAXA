// §16.3: atomic school shop sale candidate with verified payment and versioned stock.
export function schoolShopSale({student,actor,order,catalogue,payment}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!student||!id(student.id)||!id(student.schoolId)||student.active!==true||!actor||!id(actor.id)||actor.schoolId!==student.schoolId||actor.role!=='shop_agent'||!order||!id(order.id)||order.schoolId!==student.schoolId||order.studentId!==student.id||!Array.isArray(order.lines)||!order.lines.length||!Array.isArray(catalogue))return fail('INVALID_SCOPE');
 const seen=new Set(),items=new Map();let total=0;
 for(const c of catalogue){if(!c||!id(c.id)||items.has(c.id)||c.schoolId!==student.schoolId||!Number.isSafeInteger(c.available)||c.available<0||!Number.isSafeInteger(c.priceXaf)||c.priceXaf<0||!Number.isSafeInteger(c.version)||c.version<0)return fail('INVALID_CATALOGUE');items.set(c.id,c)}
 const lines=[];for(const l of order.lines){const c=items.get(l?.itemId);if(!c||c.status!=='active'||seen.has(c.id)||!Number.isSafeInteger(l.quantity)||l.quantity<1||l.quantity>c.available||l.expectedVersion!==c.version)return fail('ITEM_REVIEW');seen.add(c.id);const amount=l.quantity*c.priceXaf;total+=amount;if(!Number.isSafeInteger(amount)||!Number.isSafeInteger(total))return fail('OVERFLOW');lines.push({itemId:c.id,quantity:l.quantity,amountXaf:amount,expectedVersion:c.version})}
 if(!payment||payment.orderId!==order.id||payment.schoolId!==student.schoolId||payment.studentId!==student.id||payment.status!=='confirmed'||payment.currency!=='XAF'||payment.amount!==total||payment.alreadyConsumed!==false||!id(payment.id))return fail('PAYMENT_REQUIRED');
 return {status:'ready_for_atomic_server_transaction',orderId:order.id,studentId:student.id,schoolId:student.schoolId,paymentId:payment.id,lines,totalXaf:total,receiptIssued:false};
}
