// Only mutations with stable server-side idempotency and matching receipt IDs.
// A local draft is not a confirmed transaction, and never substitutes an approval.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function businessDraftPolicy(action,p){
 if(!p||typeof p!=='object'||Array.isArray(p))return null;
 const fields={
  'purchase-create':['order_id','order_id'],
  'purchase-group-create':['group_id','group_id'],
  'purchase-receive':['receipt_id','receipt_id'],
  'count-batch':['batch_id','batch_id'],
  'transfer-ship':['transfer_id','transfer_id'],
  'transfer-receive':['receipt_id','receipt_id'],
  'finance-account-create':['request_id','account_id'],
  'finance-post':['request_id','entry_id'],
  'objective-create':['request_id','event_id'],
  'followup-action':['request_id','event_id'],
  'return-action':['request_id','event_id'],
  'cash-action':['request_id','checkout_id']
 };
 if(action==='cash-action'&&(p.kind!=='checkout'||p.credit_due_date!=null||p.payments!==undefined&&!Array.isArray(p.payments)||p.payments?.some(x=>x?.method!=='cash')))return null;
 if(action==='return-action'&&p.kind!=='receive')return null;
 const pair=Object.hasOwn(fields,action)?fields[action]:null;
 if(!pair||typeof p[pair[0]]!=='string'||!uuid.test(p[pair[0]]))return null;
 return {id:p[pair[0]],idKey:pair[0],resultKey:pair[1]};
}
export function parseBusinessDraft(event){
 const draft=JSON.parse(event.payload),policy=businessDraftPolicy(draft.action,draft.payload);
 if(!policy||policy.id!==event.eventId||typeof draft.scopeStamp!=='string'||!/^[0-9a-f]{32}$/.test(draft.scopeStamp))throw Error('INVALID_BUSINESS_DRAFT');
 return {...draft,...policy};
}
export function businessReceipt(event,j){
 const d=parseBusinessDraft(event);
 if(!j||j.app_id!=='BOOTIK'||j.organization_id!==event.orgId||j.member_id!==event.memberId||j.site_id!==event.siteId||j.action!==d.action||j.state!=='acknowledged'||j.result?.approval_state||j.result?.[d.resultKey]!==d.id)throw Error('INVALID_BUSINESS_RECEIPT');
 return {...j,event_id:event.eventId,action:'sync-business',result:{business_id:d.id}};
}
