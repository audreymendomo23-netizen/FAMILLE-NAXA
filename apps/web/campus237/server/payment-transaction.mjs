import {paymentAudit} from '../src/payment-audit.mjs';
import {allocateSchoolPayment} from '../src/fee-allocation.mjs';
// Authoritative adapter must lock claim, fee, provider reference, receipt and audit in one transaction.
export async function reconcileSchoolPaymentCore({command,repository}={},deps){
 const fail=reason=>({status:'review_required',reason}),id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 if(!command||!['id','schoolId','studentId','yearId','claimId'].every(k=>id(command[k]))||!Number.isSafeInteger(command.expectedVersion)||command.expectedVersion<0||command.expectedVersion>=Number.MAX_SAFE_INTEGER||typeof repository?.transaction!=='function')return fail('INVALID_COMMAND');
 return repository.transaction(async tx=>{
  const ctx=await tx.lockAuthorizedPaymentContext(command),claim=ctx?.claim,fee=ctx?.fee;
  if(!ctx||ctx.authorized!==true||!claim||claim.id!==command.claimId||!['schoolId','studentId','yearId'].every(k=>claim[k]===command[k])||!ctx.actor||!id(ctx.actor.deviceId)||ctx.actor.schoolId!==command.schoolId||!fee||fee.id!==claim.feeId||!['schoolId','studentId','yearId'].every(k=>fee[k]===command[k]))return fail('SCOPE_REQUIRED');
  const prior=await tx.findPaymentCommit(command);
  if(prior){if(!['id','schoolId','studentId','yearId','claimId','expectedVersion'].every(k=>prior.command?.[k]===command[k])||prior.actorId!==ctx.actor.id||prior.deviceId!==ctx.actor.deviceId)return fail('COMMAND_COLLISION');return {status:'committed',receiptRef:prior.receiptRef,replayed:true}}
  if(fee.version!==command.expectedVersion||!Number.isSafeInteger(fee.outstanding)||fee.outstanding<0)return fail('FEE_VERSION_REVIEW');
  const audit=deps.paymentAudit({claim,source:ctx.source,actor:ctx.actor,priorRefs:ctx.priorRefs});
  if(audit.status!=='ready_for_atomic_server_reconciliation')return audit;
  // The source explicitly identifies one fee; no silent diversion of the payment to other fees.
  const plan=deps.allocateSchoolPayment(claim.amountXaf,[{id:fee.id,outstanding:fee.outstanding}],[fee.id]);
  if(plan.unallocated>0)return fail('SURPLUS_REQUIRES_REVIEW');
  const saved=await tx.commitPaymentAndReceipt({command,actor:ctx.actor,audit,allocation:plan.allocations[0],fee:{...fee,version:fee.version+1,outstanding:fee.outstanding-claim.amountXaf}});
  if(!saved||!id(saved.receiptRef)||saved.feeVersion!==fee.version+1)throw Error('PAYMENT_COMMIT_REQUIRED');
  return {status:'committed',receiptRef:saved.receiptRef,replayed:false};
 });
}
export const reconcileSchoolPayment=input=>reconcileSchoolPaymentCore(input,{paymentAudit,allocateSchoolPayment});
