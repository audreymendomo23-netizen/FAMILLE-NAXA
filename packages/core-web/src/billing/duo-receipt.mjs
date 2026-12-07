// Adaptation des invariants LOYABLE receipt-render et ZIPPLE GuestReceipt.
// Validation d'un justificatif déjà reçu via transport authentifié. Ne confirme
// jamais un paiement, ne produit pas de reçu fiscal et n'écrit aucune donnée.
const money=n=>Number.isSafeInteger(n)&&n>=0;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const codes={campus237:'school_fee','naxa-hotel':'stay_payment'};
const methods=new Set(['cash','mtn_momo','orange_money','bank','card']);
const same=(a,b)=>uuid(a)&&uuid(b)&&a.toLowerCase()===b.toLowerCase();
export function validatedReceiptSnapshot(expected,r){
 if(!expected||!Object.hasOwn(codes,expected.appId)||!r||r.appId!==expected.appId||r.kind!==codes[expected.appId]||r.status!=='confirmed'||r.currency!=='XAF')throw Error('RECEIPT_UNAVAILABLE');
 for(const k of ['organizationId','siteId','subjectId','paymentId'])if(!same(expected[k],r[k]))throw Error('RECEIPT_SCOPE_MISMATCH');
 if(!uuid(r.receiptId)||typeof r.confirmedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(r.confirmedAt)||!Number.isFinite(Date.parse(r.confirmedAt)))throw Error('INVALID_RECEIPT');
 if(![r.dueBefore,r.paid,r.dueAfter,r.unallocated].every(money)||r.paid===0||r.unallocated>r.paid||r.paid-r.unallocated>r.dueBefore||r.dueAfter!==r.dueBefore-(r.paid-r.unallocated))throw Error('INVALID_TOTALS');
 if(!Array.isArray(r.methods)||r.methods.length===0||r.methods.length>20)throw Error('INVALID_METHODS');
 let total=0;const safeMethods=[];
 for(const m of r.methods){if(!m||!methods.has(m.method)||!money(m.amount)||m.amount===0)throw Error('INVALID_METHODS');total+=m.amount;if(!money(total))throw Error('INVALID_TOTALS');safeMethods.push(Object.freeze({method:m.method,amount:m.amount}));}
 if(total!==r.paid)throw Error('INVALID_TOTALS');
 return Object.freeze({appId:r.appId,kind:r.kind,receiptId:r.receiptId,paymentId:r.paymentId,confirmedAt:r.confirmedAt,currency:'XAF',dueBefore:r.dueBefore,paid:r.paid,dueAfter:r.dueAfter,unallocated:r.unallocated,methods:Object.freeze(safeMethods),documentType:'payment_receipt_not_tax_invoice'});
}
