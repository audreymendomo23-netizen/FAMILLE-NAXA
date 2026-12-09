// Shared structural types for checked UI boundary. Runtime adapters retain strict receipt validation.
export interface Scope {appCode:string;orgId:string;appId:string;siteId:string;userId:string}
export type Args=Record<string,unknown>;
export type Invoke=(operation:string,args:Args)=>Promise<unknown>;
export interface Site {org_id:string;site_id:string;name:string;read:boolean;write:boolean}
export interface Context {app_code:'kiosko';app_id:string;actor:string;sites:Site[];billing_orgs?:{org_id:string;name:string}[]}
export interface TreasuryCommand {eventId:string;kind:string;network:string|null;amount:number;version:number;varianceReason?:string}
export interface TreasurySnapshot {org_id:string;app_id:string;site_id:string;cash:number;om:number;mtn:number;version:number;shift_open:boolean;declarative_enabled?:boolean}
export interface Receipt {org_id:string;app_id:string;site_id:string;event_id:string;actor:string;kind:string;network:string|null;amount:number;expected_version:number;result_version:number;status:'recorded_unverified';cash_after:number;om_after:number;mtn_after:number;shift_open:boolean;counted:number|null;variance:number|null;variance_reason?:string|null}
export type RecordRow=Record<string,unknown>;
export interface Records {org_id:string;app_id:string;site_id:string;section:string;truncated:boolean;rows:RecordRow[]}
export interface Request {op:string;args:Args;row?:RecordRow}
export interface Pending {localId:string;request:Request}
export interface Billing {org_id:string;app_id:string;source:'famille_core';workspace_allowed:boolean;subscriptions:{id:string;plan_code:string;status:string;amount_xaf:string}[]}
export interface Budget {org_id:string;app_id:string;site_id:string;month:string;basis:'declared_unverified';lines:{category:string;budget_xaf:string|null;declared_expense_xaf:string}[]}
