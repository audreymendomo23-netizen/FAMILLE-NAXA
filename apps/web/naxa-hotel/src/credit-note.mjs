// H4: append-only credit note with cumulative cap.
export function creditNote({invoice,actor,request,priorNotes}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!invoice||!['id','organizationId','siteId','number'].every(k=>id(invoice[k]))||invoice.status!=='issued'||invoice.currency!=='XAF'||!Number.isSafeInteger(invoice.totalXaf)||invoice.totalXaf<=0||!actor||!id(actor.id)||actor.organizationId!==invoice.organizationId||actor.siteId!==invoice.siteId||actor.role!=='finance_manager'||!request||!id(request.id)||request.invoiceId!==invoice.id||!id(request.reasonRef)||!id(request.approvalRef)||!Number.isSafeInteger(request.amountXaf)||request.amountXaf<=0||!Array.isArray(priorNotes))return fail('INVALID_CONTEXT');
 const seen=new Set();let remaining=BigInt(invoice.totalXaf);
 for(const n of priorNotes){if(!n||!id(n.id)||n.id===request.id||seen.has(n.id)||n.invoiceId!==invoice.id||n.organizationId!==invoice.organizationId||n.siteId!==invoice.siteId||n.status!=='issued'||!Number.isSafeInteger(n.amountXaf)||n.amountXaf<=0)return fail('INVALID_HISTORY');seen.add(n.id);remaining-=BigInt(n.amountXaf)}
 if(BigInt(request.amountXaf)>remaining)return fail('CREDIT_EXCEEDS_INVOICE');
 return {status:'ready_for_append_only_invoice_review',invoiceId:invoice.id,creditNoteId:request.id,amountXaf:request.amountXaf,remainingXaf:Number(remaining-BigInt(request.amountXaf)),currency:'XAF',originalPreserved:true,numberAssigned:false};
}
