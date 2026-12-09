import {validatedReceiptSnapshot} from '../../../../packages/core-web/src/billing/duo-receipt.mjs';
// Projection of an already committed payment; caller must authorize access before loading it.
export function receiptForCommittedSchoolPayment({payment,expected}={},validate){
 const fail=reason=>({status:'review_required',reason});
 if(!payment||payment.status!=='committed'||!payment.snapshot||typeof validate!=='function'||expected?.appId!=='campus237')return fail('COMMITTED_RECEIPT_REQUIRED');
 try{const receipt=validate(expected,payment.snapshot);return {status:'available',receipt}}catch{return fail('RECEIPT_SCOPE_OR_TOTALS')}
}
export const getCommittedSchoolReceipt=input=>receiptForCommittedSchoolPayment(input,validatedReceiptSnapshot);
