import {nightAudit} from './night-audit.mjs';
// Derives expected cash from a complete verified register, not from operator input.
export function nightClosureCore({session,actor,opening,movements,count,exceptions,expectedVersion,at}={},audit){
 const fail=reason=>({status:'review_required',reason}),id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const scoped=x=>x&&x.organizationId===session.organizationId&&x.siteId===session.siteId&&x.sessionId===session.id&&x.businessDate===session.businessDate;
 if(!session||!id(session.id)||!scoped(opening)||opening.status!=='confirmed'||!Number.isSafeInteger(opening.amountXaf)||opening.amountXaf<0||!scoped(count)||count.status!=='verified'||!id(count.ref)||!Array.isArray(movements)||!Array.isArray(exceptions)||session.movementsComplete!==true||typeof audit!=='function')return fail('COMPLETE_REGISTER_REQUIRED');
 const seen=new Set();let cash=BigInt(opening.amountXaf);
 for(const m of movements){if(!scoped(m)||!id(m.id)||seen.has(m.id)||m.status!=='confirmed'||!['cash_in','cash_out'].includes(m.direction)||m.currency!=='XAF'||!Number.isSafeInteger(m.amountXaf)||m.amountXaf<=0||!id(m.evidenceRef))return fail('MOVEMENT_REVIEW');seen.add(m.id);cash+=(m.direction==='cash_in'?1n:-1n)*BigInt(m.amountXaf);if(cash<0n||cash>BigInt(Number.MAX_SAFE_INTEGER))return fail('CASH_BALANCE_REVIEW')}
 const result=audit({session,actor,expectedCash:Number(cash),countedCash:count.amountXaf,openExceptions:exceptions,expectedVersion,at});
 if(result.status!=='ready_for_server_transaction')return result;
 return {...result,status:'ready_for_atomic_daily_closure',cashCountRef:count.ref,movementIds:[...seen],blockBackdatedCash:true,reportDeliveryConfirmed:false};
}
export const prepareNightClosure=input=>nightClosureCore(input,nightAudit);
