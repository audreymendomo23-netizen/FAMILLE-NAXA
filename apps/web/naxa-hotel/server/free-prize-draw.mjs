import {randomInt} from 'node:crypto';
// H10: free promotion, approved policy, bounded prize stock; cryptographic server draw under transactional lock.
export function freePrizeDrawCore({campaign,stay,actor,request,priorDraws,now}={},randomInt){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!campaign||!['id','organizationId','siteId','legalApprovalRef','policyVersion'].every(k=>id(campaign[k]))||campaign.status!=='approved'||campaign.entryFeeXaf!==0||campaign.purchaseRequired!==false||!Number.isSafeInteger(campaign.from)||!Number.isSafeInteger(campaign.until)||!Number.isSafeInteger(now)||now<campaign.from||now>=campaign.until||!Number.isSafeInteger(campaign.version)||campaign.version<0||!Number.isSafeInteger(campaign.maxPrizeValueXaf)||campaign.maxPrizeValueXaf<0||!Number.isSafeInteger(campaign.remainingBudgetXaf)||campaign.remainingBudgetXaf<0||!Array.isArray(campaign.outcomes)||!campaign.outcomes.length||!stay||!id(stay.id)||!id(stay.customerId)||stay.organizationId!==campaign.organizationId||stay.siteId!==campaign.siteId||stay.status!=='closed'||!actor||actor.customerId!==stay.customerId||actor.organizationId!==campaign.organizationId||actor.eligibilityVerified!==true||!request||!id(request.id)||request.campaignId!==campaign.id||request.expectedVersion!==campaign.version||!Array.isArray(priorDraws)||typeof randomInt!=='function')return fail('APPROVED_FREE_CAMPAIGN_REQUIRED');
 if(priorDraws.some(d=>!d||d.campaignId!==campaign.id||d.customerId===stay.customerId||d.id===request.id))return fail('DUPLICATE_OR_SCOPE');
 // No stake, no repeat draw, no secret alteration of odds when stock is exhausted.
 const seen=new Set();let total=0;
 for(const p of campaign.outcomes){if(!p||!id(p.id)||seen.has(p.id)||!Number.isSafeInteger(p.weight)||p.weight<=0||!Number.isSafeInteger(p.valueXaf)||p.valueXaf<0||p.valueXaf>campaign.maxPrizeValueXaf||p.valueXaf>campaign.remainingBudgetXaf||!Number.isSafeInteger(p.remaining)||p.remaining<1)return fail('OUTCOME_REVIEW');seen.add(p.id);total+=p.weight;if(!Number.isSafeInteger(total)||total>2147483647)return fail('WEIGHT_OVERFLOW')}
 const n=randomInt(total);if(!Number.isInteger(n)||n<0||n>=total)return fail('INVALID_RANDOM_SOURCE');
 let offset=n;for(const p of campaign.outcomes){if(offset<p.weight)return {status:'ready_for_atomic_draw_commit',drawId:request.id,campaignId:campaign.id,customerId:stay.customerId,expectedVersion:campaign.version,outcomeId:p.id,remaining:p.remaining-1,budgetAfterXaf:campaign.remainingBudgetXaf-p.valueXaf,policyVersion:campaign.policyVersion,awardConfirmed:false};offset-=p.weight}
 return fail('DRAW_REVIEW');
}
export const prepareFreePrizeDraw=input=>freePrizeDrawCore(input,randomInt);
