import type {Scope,Invoke} from './connected-contracts';
export function readAdvice(scope:Scope,invoke:Invoke):Promise<{from:string;to:string;rows:{code:string;action:string;reason:string}[]}>;

export function readModelAdvice(scope:Scope,consent:boolean):Promise<{from:string;to:string;rows:{code:string;action:string;reason:string}[]}>;
