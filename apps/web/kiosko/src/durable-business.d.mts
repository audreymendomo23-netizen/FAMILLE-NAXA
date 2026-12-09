import type {Scope,Invoke,Request,Pending} from './connected-contracts';
export const operationSections:Readonly<Record<string,string>>;
export function createDurableBusiness(scope:Scope,invoke:Invoke,submit:(req:Request)=>Promise<unknown>,store?:unknown,cryptoApi?:Crypto):Promise<Readonly<{restore():Promise<Pending|null>;stage(request:Request):Promise<Pending>;send(expected:string):Promise<unknown>}>>;
