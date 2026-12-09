import type {Args,Invoke,Context} from './connected-contracts';
export function validateArgs(operation:string,args:Args):Args;
export function createRpcTransport(config:{origin:string;publishableKey:string;getAccessToken:()=>Promise<string>;fetcher?:typeof fetch;allowLoopback?:boolean}):Invoke;
export function readWorkspaceContext(invoke:Invoke):Promise<Context>;
