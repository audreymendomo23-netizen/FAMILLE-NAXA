import type {Scope,Invoke,Billing} from './connected-contracts';
export function readSubscription(scope:Scope,invoke:Invoke):Promise<Billing>;
export function readOrganizationSubscription(scope:{orgId:string;appId:string},invoke:Invoke):Promise<Billing>;
