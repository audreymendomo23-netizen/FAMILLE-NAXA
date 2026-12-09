import {createBusinessPostgres} from '../../../../packages/core-web/src/operations/duo-business-postgres.mjs';
import {prepareCommittedSchoolNotices} from './payment-notices.mjs';
export function createSchoolPaymentPostgres(options){
 const base=createBusinessPostgres(options),clock=options.clock??Date.now;
 return {transaction(run){return base.transaction(async store=>{
  let ctx=null,bound=null;
  return run({
   async lockAuthorizedPaymentContext(c){const v=await store.bind('payment',c);if(!v||!v.context.claim)return null;bound=c;const claim=v.context.claim,fee=await store.record('fee',claim.feeId);if(!fee)return null;ctx={...v.context,actor:v.actor,authorized:true,fee,priorRefs:await store.paymentRef(claim.transactionRef)?[claim.transactionRef]:[]};return ctx},
   async findPaymentCommit(){return store.prior()},
   async commitPaymentAndReceipt({command:c,actor,audit,allocation,fee}){if(!ctx||c.id!==bound.id||actor.id!==ctx.actor.id||actor.deviceId!==ctx.actor.deviceId||audit.claimId!==c.claimId||audit.transactionRef!==ctx.claim.transactionRef||fee.id!==ctx.fee.id||fee.studentId!==c.studentId||fee.schoolId!==c.schoolId||fee.yearId!==c.yearId||allocation.id!==fee.id||allocation.amount!==audit.amountXaf||ctx.fee.outstanding-fee.outstanding!==audit.amountXaf)throw Error('PAYMENT_SCOPE');
    const ref='candidate-receipt:'+c.id;
    await store.update('fee',fee,c.expectedVersion);await store.commit({receiptRef:ref,feeVersion:fee.version});await store.paymentRef(audit.transactionRef,true);
    await store.effect('audit','payment',audit);await store.effect('receipt',ref,{receiptRef:ref,schoolId:c.schoolId,studentId:c.studentId,feeId:fee.id,amountXaf:audit.amountXaf,dueBefore:ctx.fee.outstanding,dueAfter:fee.outstanding,documentType:'non_fiscal_candidate'});
    const notices=prepareCommittedSchoolNotices({payment:{id:c.id,schoolId:c.schoolId,studentId:c.studentId,receiptRef:ref,status:'committed'},recipients:ctx.recipients??[],now:clock()});if(notices.status!=='ready_for_atomic_outbox')throw Error('NOTICE_REVIEW');for(const n of notices.entries)await store.effect('notice',n.recipientId,n);
    return {receiptRef:ref,feeVersion:fee.version}}
  });
 })}};
}
