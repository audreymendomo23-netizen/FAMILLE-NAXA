// UI-facing adapter, transport injected; never points to production automatically.
import {treasuryCommand,submitTreasury} from './treasury-contract.mjs';
import {readSubscription} from './central-contract.mjs';
const safe=x=>Number.isSafeInteger(x)&&x>=0;
export function createWorkspaceBridge(scope,invoke){
 const p=treasuryCommand(scope,{eventId:scope.userId,kind:'open',network:null,amount:0,version:0});
 if(typeof invoke!=='function')throw Error('GATEWAY_UNAVAILABLE');
 const s=Object.freeze({...scope}),args={p_org:p.p_org,p_app:p.p_app,p_site:p.p_site};
 return Object.freeze({
 async treasury(){const r=await invoke('read_treasury',args);if(r?.org_id!==args.p_org||r.app_id!==args.p_app||r.site_id!==args.p_site||![r.cash,r.om,r.mtn,r.version].every(safe)||typeof r.shift_open!=='boolean')throw Error('INVALID_TREASURY');return r},
 post(c){return submitTreasury(s,c,invoke)},
 subscription(){return readSubscription(s,invoke)},
 async budget(month){if(typeof month!=='string'||!/^\d{4}-\d{2}-01$/.test(month))throw Error('INVALID_MONTH');const r=await invoke('budget_report',{...args,p_month:month});if(r?.org_id!==args.p_org||r.app_id!==args.p_app||r.site_id!==args.p_site||r.month!==month||r.basis!=='declared_unverified'||!Array.isArray(r.lines))throw Error('INVALID_BUDGET_REPORT');return r}
 })
}
