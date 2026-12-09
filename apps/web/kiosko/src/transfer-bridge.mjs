import {validateArgs} from './rpc-transport.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const safe=x=>Number.isSafeInteger(x)&&x>=0;
export function createTransferBridge(s,sites,invoke){
 if(s?.appCode!=='kiosko'||![s.orgId,s.appId,s.siteId,s.userId].every(uuid)||typeof invoke!=='function')throw Error('INVALID_SCOPE');
 const allowed=new Map(sites.filter(x=>x.org_id===s.orgId&&x.read===true&&uuid(x.site_id)).map(x=>[x.site_id,x]));
 const scope={p_org:s.orgId,p_app:s.appId};
 const check=(source,target,execute=false)=>{if(source===target||![source,target].includes(s.siteId)||!allowed.get(source)?.write||!allowed.has(target)||execute&&!allowed.get(target)?.write)throw Error('INVALID_SITES')};
 const pack=(op,args,row)=>{validateArgs(op,args);return Object.freeze({op,args:Object.freeze(args),row:Object.freeze(row)})};
 async function snapshot(id){const x=await invoke('read_treasury',{...scope,p_site:id});if(x?.org_id!==s.orgId||x.app_id!==s.appId||x.site_id!==id||!safe(x.version)||x.shift_open!==true)throw Error('INVALID_TREASURY');return x}
 return Object.freeze({
 request(target,network,amount,id){check(s.siteId,target);if(!uuid(id)||!['OM','MTN'].includes(network)||!safe(amount)||amount===0)throw Error('INVALID_TRANSFER');return pack('request_float',{...scope,p_source:s.siteId,p_target:target,p_id:id,p_network:network,p_amount:amount},{source_site:s.siteId,target_site:target,network,amount,requested_by:s.userId})},
 async approval(row){check(row.source_site,row.target_site,true);if(row.status!=='requested'||!uuid(row.transfer_id)||!uuid(row.requested_by)||row.requested_by===s.userId||!safe(row.amount)||row.amount===0||!['OM','MTN'].includes(row.network))throw Error('INVALID_APPROVAL');const [a,b]=await Promise.all([snapshot(row.source_site),snapshot(row.target_site)]);return pack('execute_float',{...scope,p_id:row.transfer_id,p_source_version:a.version,p_target_version:b.version},{source_site:row.source_site,target_site:row.target_site,network:row.network,amount:row.amount,requested_by:row.requested_by})},
 async submit(req){const {op,args,row}=req;const approve=op==='execute_float';if(!approve&&op!=='request_float'||args.p_org!==s.orgId||args.p_app!==s.appId)throw Error('INVALID_SCOPE');check(row.source_site,row.target_site,approve);validateArgs(op,args);if(!approve&&(args.p_source!==row.source_site||args.p_target!==row.target_site||args.p_network!==row.network||args.p_amount!==row.amount||row.requested_by!==s.userId))throw Error('INVALID_TRANSFER');
 const r=await invoke(op,args);if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.transfer_id!==args.p_id||Object.entries(row).some(([k,v])=>r[k]!==v))throw Error('RECEIPT_MISMATCH');
 if(approve?(r.status!=='recorded_unverified'||r.executed_by!==s.userId||r.source_version!==args.p_source_version||r.target_version!==args.p_target_version||r.requested_by===s.userId):!['requested','recorded_unverified'].includes(r.status))throw Error('RECEIPT_MISMATCH');return r}
 })
}
