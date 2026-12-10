import type {Scope,Invoke} from './connected-contracts';
export const transitions:Readonly<Record<string,readonly string[]>>;
export const supportFaq:readonly {question:string;answer:string}[];
export function supportAgentContext(context:{actor:string;app_id:string},invoke:Invoke):Promise<{org_id:string;site_id:string;name:string}[]>;
export function createSupportWorkflow(scope:Scope,invoke:Invoke):Readonly<{queue():Promise<any[]>;transition(cmd:{event:string;ticket:string;from:string;to:string;reason:string}):Promise<any>;timeline(ticketId:string):Promise<any[]>;messages(ticketId:string):Promise<{party:string;truncated:boolean;rows:any[]}>;sendMessage(cmd:SupportMessage):Promise<any>;attachment(ticketId:string,event:string):Promise<{name:string;content:string}>;close(ticketId:string):Promise<any>}>;

export type SupportMessage=Readonly<{ticket:string;event:string;body:string;name:string;attachment:string}>;
export function prepareSupportMessage(ticket:string,event:string,body:string,name?:string,attachment?:string):SupportMessage;
