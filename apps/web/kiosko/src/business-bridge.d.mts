import type {Scope,Invoke,Records,Request,Args,RecordRow} from './connected-contracts';
export function createBusinessBridge(scope:Scope,invoke:Invoke):Readonly<{records(section:string,limit?:number):Promise<Records>;prepare(op:string,fields:Args,id:string):Request;submit(request:Request):Promise<RecordRow>}>;
