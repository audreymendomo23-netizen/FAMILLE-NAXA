/** Bind token acquisition, fetch and decoding to the same component/session lifecycle.
 * Aborting a request does not undo an already committed server mutation; retries
 * must retain the existing idempotency identifiers and reconcile server state.
 */
export function assertPrivateRequestCurrent(signal:AbortSignal|undefined,isCurrent:()=>boolean):void{
 if(!signal||signal.aborted||!isCurrent())throw Error("SESSION_CHANGED");
}
export async function privateRequest<T>(signal:AbortSignal|undefined,isCurrent:()=>boolean,getToken:()=>Promise<string>,fetchWithToken:(token:string,signal:AbortSignal)=>Promise<Response>):Promise<T>{
 assertPrivateRequestCurrent(signal,isCurrent);
 const token=await getToken();
 assertPrivateRequestCurrent(signal,isCurrent);
 if(!token)throw Error("SESSION_CHANGED");
 const response=await fetchWithToken(token,signal!);
 assertPrivateRequestCurrent(signal,isCurrent);
 if(!response.ok)throw Error("PRIVATE_REQUEST_FAILED");
 const result=await response.json() as T;
 assertPrivateRequestCurrent(signal,isCurrent);
 return result;
}

/** Bound an authorization refresh even when token acquisition or a transport ignores abort.
 * A timeout invalidates the supplied scope; callers must discard its state.
 */
export async function privateRequestDeadline<T>(scope:AbortController,pending:Promise<T>,ms:number):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  return await Promise.race([pending,new Promise<never>((_,reject)=>{timer=setTimeout(()=>{reject(Error("PRIVATE_REQUEST_TIMEOUT"));scope.abort();},ms);})]);
 }finally{if(timer!==undefined)clearTimeout(timer);}
}
