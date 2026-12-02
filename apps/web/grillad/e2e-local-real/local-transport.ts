import type {Route} from '@playwright/test';
export const localBrowserEndpoint='https://grillad-local-ci.supabase.co/functions/v1/grillad';
const localGateway='http://127.0.0.1:4182/functions/v1/grillad';
// A separate Node HTTP transport owns the response until the browser receives its bytes.
// No fabricated status, body or CORS headers; no fallback to an external origin.
export async function forwardRealLocal(route:Route){
 const req=route.request();
 if(req.url()!==localBrowserEndpoint||process.env.GRILLAD_CI_LOCAL!=='1'||process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REPOSITORY!=='audreymendomo23-netizen/FAMILLE-NAXA'||process.env.GITHUB_REF!=='refs/heads/work/grillad-foundation-20261127')throw Error('LOCAL_TRANSPORT_SCOPE');
 const method=req.method();
 if(!['POST','OPTIONS','GET','HEAD'].includes(method))throw Error('LOCAL_TRANSPORT_METHOD');
 const incoming=await req.allHeaders();
 const headers:Record<string,string>={};
 for(const name of ['authorization','apikey','content-type','accept','origin','access-control-request-method','access-control-request-headers'])if(incoming[name])headers[name]=incoming[name];
 const requestBody=req.postDataBuffer();
 const response=await fetch(localGateway,{method,headers,...(method==='POST'&&requestBody?{body:new Uint8Array(requestBody)}:{}),redirect:'error',signal:AbortSignal.timeout(20000)});
 const outgoing=Object.fromEntries(response.headers);
 for(const name of ['content-length','content-encoding','transfer-encoding','connection'])delete outgoing[name];
 const body=Buffer.from(await response.arrayBuffer());
 await route.fulfill({status:response.status,headers:outgoing,body});
}
// Stop accepting application requests at test teardown, then drain in-flight forwarding.
// Keep the route installed until context closure, so no network escape is possible.
export function scopedLocalTransport(){
 const pending=new Set<Promise<void>>();let stopped=false;
 return {
  handle(route:Route){if(stopped)return route.abort('aborted');const p=forwardRealLocal(route);pending.add(p);return p.finally(()=>pending.delete(p));},
  async drain(){stopped=true;await Promise.all([...pending]);}
 };
}
