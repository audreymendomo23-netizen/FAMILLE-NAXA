// Online recovery of all existing Web business commands, separate namespace from cash journal.
import {recoveryScope,indexedRecoveryStore} from './durable-treasury.mjs';
import {validateArgs} from './rpc-transport.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/i.test(x);
export const operationSections=Object.freeze({attach_service_draft_evidence:'service_payments',revoke_staff_link:'staff',request_remote_consent:'remote_consents',revoke_remote_consent:'remote_consents',create_product:'products',post_stock:'products',create_supplier:'suppliers',create_customer:'customers',post_credit:'customers',create_staff_profile:'staff',post_attendance:'staff',publish_shift:'planning',cancel_shift:'planning',prepare_pay:'pay',approve_pay:'pay',define_loyalty:'loyalty',record_loyalty_consent:'loyalty',declare_expense:'expenses',declare_commission:'commissions',request_float:'transfers',execute_float:'transfers',create_budget:'budget',configure_alerts:'operations',submit_support:'operations',declare_sale_settlement:'settlements',review_sale_settlement:'settlements',award_loyalty:'settlements',declare_operation:'declarations',review_declaration:'declarations',configure_declarations:'declaration_policy',create_service:'services',link_service_customer:'service_accounts',declare_service_payment:'service_payments',review_service_payment:'service_payments',service_commission:'service_payments',set_service_reminders:'service_accounts',link_staff_member:'staff',post_self_attendance:'staff_self'});
export async function createDurableBusiness(scope,invoke,submit,store=indexedRecoveryStore(),cryptoApi=globalThis.crypto){
 const s=await recoveryScope(scope,cryptoApi),id='business:'+ [s.orgId,s.appId,s.siteId,s.userId,s.scopeStamp].join(':');
 const enc=new TextEncoder(),dec=new TextDecoder(),aad=e=>enc.encode(id+':'+e);
 const transfer=op=>op==='request_float'||op==='execute_float';
 function normalize(req){
  if(!req||!Object.hasOwn(operationSections,req.op)||!req.args)throw Error('INVALID_REQUEST');
  const {op,args}=req;validateArgs(op,args);
  if(args.p_org!==s.orgId||args.p_app!==s.appId||(!transfer(op)&&args.p_site!==s.siteId))throw Error('INVALID_SCOPE');
  const clean={op,args:{...args}};
  if(transfer(op)){const row=req.row;if(!row||![row.source_site,row.target_site].includes(s.siteId)||row.source_site===row.target_site||!uuid(row.requested_by)||!uuid(row.source_site)||!uuid(row.target_site)||!['OM','MTN'].includes(row.network)||!Number.isSafeInteger(row.amount)||row.amount<=0)throw Error('INVALID_TRANSFER');clean.row=Object.fromEntries(['source_site','target_site','network','amount','requested_by'].map(k=>[k,row[k]]));if(op==='request_float'&&(args.p_source!==s.siteId||args.p_target!==row.target_site||args.p_source!==row.source_site||args.p_amount!==row.amount||args.p_network!==row.network||row.requested_by!==s.userId))throw Error('INVALID_TRANSFER')}
  return clean;
 }
 async function authorized(){const r=await invoke('read_treasury',{p_org:s.orgId,p_app:s.appId,p_site:s.siteId});if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.site_id!==s.siteId)throw Error('ACCESS_DENIED')}
 async function key(){let k=await store.getKey(id);if(!k){if(await store.get(id))throw Error('KEY_UNAVAILABLE');const p=await cryptoApi.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);try{await store.addKey(id,p);k=p}catch{k=await store.getKey(id)}}if(!k||k.extractable||k.algorithm?.name!=='AES-GCM'||k.algorithm.length!==256)throw Error('KEY_UNAVAILABLE');return k}
 async function read(){const row=await store.get(id);if(!row)return null;if(row.scopeKey!==id||!uuid(row.eventId))throw Error('SCOPE_MISMATCH');const plain=await cryptoApi.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:aad(row.eventId)},await key(),row.cipher);return {localId:row.eventId,request:normalize(JSON.parse(dec.decode(plain)))}}
 return Object.freeze({
 async restore(){await authorized();return read()},
 async stage(request){await authorized();const clean=normalize(request),eventId=cryptoApi.randomUUID(),iv=cryptoApi.getRandomValues(new Uint8Array(12)),cipher=await cryptoApi.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(eventId)},await key(),enc.encode(JSON.stringify(clean)));await store.add({scopeKey:id,eventId,iv,cipher});return {localId:eventId,request:clean}},
 async send(expected){await authorized();const p=await read();if(!p||p.localId!==expected)throw Error('STORAGE_CONFLICT');const r=await submit(p.request);if(!await store.remove(id,p.localId))throw Error('STORAGE_CONFLICT');return r}
 })
}
