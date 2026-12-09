import type {Scope,Site,Invoke,Request,RecordRow} from './connected-contracts';
export function createTransferBridge(scope:Scope,sites:Site[],invoke:Invoke):Readonly<{request(target:string,network:string,amount:number,id:string):Request;approval(row:RecordRow):Promise<Request>;submit(request:Request):Promise<RecordRow>}>;
