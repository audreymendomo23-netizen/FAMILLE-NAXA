import type {Scope,Invoke,RecordRow} from './connected-contracts';
export function createOperationsCenter(scope:Scope,invoke:Invoke):Readonly<{alerts():Promise<RecordRow>;tickets():Promise<RecordRow[]>;finance():Promise<RecordRow>;margin(from:string,to:string):Promise<RecordRow>}>;
export function centralCatalog(scope:Scope,invoke:Invoke):Promise<RecordRow>;
