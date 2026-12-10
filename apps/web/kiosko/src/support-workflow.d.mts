import type {Scope,Invoke} from './connected-contracts';
export const transitions:Readonly<Record<string,readonly string[]>>;
export const supportFaq:readonly {question:string;answer:string}[];
export function supportAgentContext(context:{actor:string;app_id:string},invoke:Invoke):Promise<{org_id:string;site_id:string;name:string}[]>;
export function createSupportWorkflow(scope:Scope,invoke:Invoke):Readonly<{queue():Promise<any[]>;transition(cmd:{event:string;ticket:string;from:string;to:string;reason:string}):Promise<any>;timeline(ticketId:string):Promise<any[]>;close(ticketId:string):Promise<any>}>;
