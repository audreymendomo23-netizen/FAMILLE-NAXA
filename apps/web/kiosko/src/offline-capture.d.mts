import type {Scope,Invoke,RecordRow} from './connected-contracts';
export function createCaptureVault(scope:Scope,invoke:Invoke,store?:unknown,cryptoApi?:Crypto,clock?:{wall:()=>number;mono:()=>number}):Promise<{authorize():Promise<RecordRow>;capture(fields:Record<string,unknown>):Promise<string>;restore():Promise<{id:string;expires_at:string}|null>;send(id:string):Promise<RecordRow>}>;
