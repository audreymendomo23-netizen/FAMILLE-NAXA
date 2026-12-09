// H4: deferred corporate billing candidate; numbering and taxes reviewed server-side.
export function corporateInvoice({account,stays,actor,invoice,priorStayIds}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!account||!['id','organizationId','siteId','companyRef'].every(k=>id(account[k]))||account.status!=='approved'||!Number.isSafeInteger(account.creditLimitXaf)||account.creditLimitXaf<0||!Number.isSafeInteger(account.outstandingXaf)||account.outstandingXaf<0||!actor||!id(actor.id)||actor.organizationId!==account.organizationId||actor.siteId!==account.siteId||!['accountant','finance_manager'].includes(actor.role)||!invoice||!id(invoice.id)||invoice.accountId!==account.id||!id(invoice.periodId)||!Array.isArray(stays)||!stays.length||!Array.isArray(priorStayIds))return fail('INVALID_CONTEXT');
 let total=0;const seen=new Set(),lines=[];
 for(const s of stays){if(!s||!id(s.id)||seen.has(s.id)||priorStayIds.includes(s.id)||s.organizationId!==account.organizationId||s.siteId!==account.siteId||s.corporateAccountId!==account.id||s.status!=='closed'||s.billingAuthorized!==true||s.currency!=='XAF'||!Number.isSafeInteger(s.billableXaf)||s.billableXaf<=0)return fail('INVALID_STAY');seen.add(s.id);total+=s.billableXaf;if(!Number.isSafeInteger(total))return fail('OVERFLOW');lines.push({stayId:s.id,amountXaf:s.billableXaf});}
 if(BigInt(total)+BigInt(account.outstandingXaf)>BigInt(account.creditLimitXaf))return fail('CREDIT_LIMIT');
 return {status:'ready_for_server_invoice_review',invoiceId:invoice.id,accountId:account.id,periodId:invoice.periodId,actorId:actor.id,lines,totalXaf:total,currency:'XAF',numberAssigned:false,taxValidated:false};
}
