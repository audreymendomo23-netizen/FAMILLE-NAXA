import type {Scope,Invoke,TreasuryCommand,Receipt} from './connected-contracts';
export function recoveryMessage(error:unknown):string;
export function recoveryScope(scope:Scope,cryptoApi?:Crypto):Promise<Scope&{scopeStamp:string}>;
export function createDurableTreasury(scope:Scope,invoke:Invoke,store?:unknown,cryptoApi?:Crypto):Promise<Readonly<{restore():Promise<TreasuryCommand|null>;stage(command:TreasuryCommand):Promise<TreasuryCommand>;send(expectedEvent:string):Promise<Receipt>}>>;
