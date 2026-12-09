// Explicit scoped read contracts; no data sent to an external connector.
import {treasuryCommand} from './treasury-contract.mjs';
const amount=x=>typeof x==='string'&&/^\d+$/.test(x);
export function createOperationsCenter(s,invoke){
 const p=treasuryCommand(s,{eventId:s.userId,kind:'open',network:null,amount:0,version:0}),scope={p_org:p.p_org,p_app:p.p_app,p_site:p.p_site};
 const scoped=r=>{if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.site_id!==s.siteId)throw Error('INVALID_SCOPE');return r};
 return Object.freeze({
 async alerts(){const r=scoped(await invoke('alert_snapshot',scope));if(typeof r.configured!=='boolean'||r.delivery!=='in_app_snapshot_only'||['cash','om','mtn'].some(k=>r.configured?(!Number.isSafeInteger(r[k+'_min'])||r[k+'_min']<0||typeof r[k+'_low']!=='boolean'):(r[k+'_min']!==null||r[k+'_low']!==null)))throw Error('INVALID_ALERTS');return r},
 async tickets(){const r=scoped(await invoke('support_snapshot',scope));if(!Array.isArray(r.rows)||r.rows.length>100||r.rows.some(x=>typeof x.subject!=='string'||!['open','in_progress','waiting_user','resolved','closed'].includes(x.status)))throw Error('INVALID_TICKETS');return r.rows},
 async finance(){const r=scoped(await invoke('management_summary',scope));if(r.status!=='partial_unverified'||r.profit_xaf!==null||!['declared_commissions_xaf','declared_expenses_xaf','outstanding_credit_xaf'].every(k=>amount(r[k])))throw Error('INVALID_FINANCE');return r},
 async margin(from,to){const r=scoped(await invoke('commercial_margin',{...scope,p_from:from,p_to:to}));if(r.period_from!==from||r.period_to!==to||r.basis!=='fifo_declared_unverified'||r.profit_xaf!==null||r.settlement_verified!==false||!amount(r.declared_sales_xaf)||!(r.declared_cogs_xaf===null||amount(r.declared_cogs_xaf))||!(r.declared_gross_margin_xaf===null||typeof r.declared_gross_margin_xaf==='string'&&/^-?\d+$/.test(r.declared_gross_margin_xaf)))throw Error('INVALID_MARGIN');return r}
 })
}
export async function centralCatalog(s,invoke){const r=await invoke('billing_catalog',{p_org:s.orgId,p_app:s.appId});if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.source!=='famille_core'||r.payment_submission_available!==false||!Number.isSafeInteger(r.confirmed_payment_count)||r.confirmed_payment_count<0||!Array.isArray(r.plans)||r.plans.some(p=>typeof p.name!=='string'||!amount(p.amount_xaf)||!['monthly','yearly'].includes(p.billing_period)))throw Error('INVALID_CATALOG');return r}
