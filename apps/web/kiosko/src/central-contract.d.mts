import type {Scope,Invoke,Billing} from './connected-contracts';
export function readSubscription(scope:Scope,invoke:Invoke):Promise<Billing>;
export function readOrganizationSubscription(scope:{orgId:string;appId:string},invoke:Invoke):Promise<Billing>;

export function createBillingEvidence(scope:{orgId:string;appId:string;userId:string},invoke:Invoke):Readonly<{stableEvent(intent:string,provider:string,reference:string,amount:number):Promise<string>;history():Promise<any[]>;claims():Promise<any[]>;prepare(intent:string,provider:string,reference:string,amount:number,event:string):Record<string,unknown>;submit(args:Record<string,unknown>):Promise<any>;acknowledge(claim:string):Promise<any>}>;
