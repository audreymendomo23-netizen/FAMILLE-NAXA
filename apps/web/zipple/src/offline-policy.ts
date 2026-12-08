// ZIPPLE offline P1: explicit server-supported intent contract. Never a grant.
export const ERP_OFFLINE_ACTIONS=["produce","lot_receive","count_lot","expense_record","expense_submit"] as const;
export type OfflineErpAction=typeof ERP_OFFLINE_ACTIONS[number];
export const OFFLINE_POLICY_VERSION=1;
export function isOfflineErpAction(action:string):action is OfflineErpAction{return (ERP_OFFLINE_ACTIONS as readonly string[]).includes(action)}
const fields:Record<OfflineErpAction,readonly string[]>={
 produce:["item_id","servings","expected_version"],
 lot_receive:["ingredient_id","label","supplier","qty_milli","cost_xaf","expires_on"],
 count_lot:["lot_id","expected_milli","counted_milli","reason"],
 expense_record:["category","label","method","amount_xaf","reference","expense_date"],
 expense_submit:["category","label","method","amount_xaf","reference","expense_date"]
};
const text=(v:unknown,min=1,max=500)=>typeof v==="string"&&v.trim().length>=min&&v.length<=max;
const int=(v:unknown,min=0,max=Number.MAX_SAFE_INTEGER)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const date=(v:unknown)=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
export function validateOfflineErpIntent(action:string,payload:unknown):asserts action is OfflineErpAction{
 if(!isOfflineErpAction(action)||!payload||typeof payload!=="object"||Array.isArray(payload))throw Error("OFFLINE_INTENT_UNSUPPORTED");
 const p=payload as Record<string,unknown>,keys=Object.keys(p),allowed=fields[action];
 if(keys.length!==allowed.length||!allowed.every(k=>Object.prototype.hasOwnProperty.call(p,k)))throw Error("OFFLINE_INTENT_FIELDS");
 let valid=false;
 switch(action){
 case "produce":valid=text(p.item_id,1,128)&&int(p.servings,1,10000)&&int(p.expected_version,1);break;
 case "lot_receive":valid=text(p.ingredient_id,1,128)&&text(p.label)&&text(p.supplier)&&int(p.qty_milli,1)&&int(p.cost_xaf)&&(p.expires_on===null||date(p.expires_on));break;
 case "count_lot":valid=text(p.lot_id,1,128)&&int(p.expected_milli)&&int(p.counted_milli)&&Number(p.counted_milli)<=Number(p.expected_milli)&&text(p.reason,5);break;
 case "expense_record":case "expense_submit":valid=text(p.category,1,100)&&text(p.label)&&text(p.method,1,100)&&int(p.amount_xaf,1)&&text(p.reference)&&date(p.expense_date);break;
 }
 if(!valid)throw Error("OFFLINE_INTENT_INVALID");
}
export function canQueueOfflineErp(role:string,permitted:boolean,current:boolean,blocked:boolean):boolean{
 return (role==="promoteur"||role==="manager")&&permitted&&current&&!blocked
}
export function canReadOfflineSnapshot(role:string,action:string,body:Record<string,unknown>):boolean{
 return (role==="promoteur"||role==="manager")&&(action==="snapshot"||action==="erp_snapshot")&&Object.keys(body).length===0
}
