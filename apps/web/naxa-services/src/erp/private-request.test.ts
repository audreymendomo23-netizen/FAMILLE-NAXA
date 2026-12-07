import {describe,it,expect,vi} from "vitest";
import {privateRequest,privateRequestDeadline} from "./private-request";
describe("private request lifecycle across RH, meetings and reports",()=>{
 it("does not send a request when scope changes during token refresh",async()=>{
  const c=new AbortController();let finish:(v:string)=>void=()=>{};const token=new Promise<string>(r=>{finish=r;});const send=vi.fn();
  const request=privateRequest(c.signal,()=>true,()=>token,send);c.abort();finish("old-token");
  await expect(request).rejects.toThrow("SESSION_CHANGED");expect(send).not.toHaveBeenCalled();
 });
 it("refuses a stale response even when the server already received the request",async()=>{
  const c=new AbortController();let active=true;
  const send=vi.fn(async()=>{active=false;return new Response(JSON.stringify({private:true}));});
  await expect(privateRequest(c.signal,()=>active,async()=>"token",send)).rejects.toThrow("SESSION_CHANGED");expect(send).toHaveBeenCalledTimes(1);
 });
 it("checks scope again after asynchronous JSON decoding",async()=>{
  const c=new AbortController();const send=vi.fn(async()=>({ok:true,json:async()=>{c.abort();return {private:true};}} as Response));
  await expect(privateRequest(c.signal,()=>true,async()=>"token",send)).rejects.toThrow("SESSION_CHANGED");
 });
 it("preserves valid responses and rejects server errors and absent lifecycle",async()=>{
  const c=new AbortController();const send=vi.fn(async()=>new Response(JSON.stringify({ok:true})));
  await expect(privateRequest(c.signal,()=>true,async()=>"token",send)).resolves.toEqual({ok:true});
  await expect(privateRequest(undefined,()=>true,async()=>"token",send)).rejects.toThrow("SESSION_CHANGED");
  await expect(privateRequest(c.signal,()=>true,async()=>"token",async()=>new Response("",{status:403}))).rejects.toThrow("PRIVATE_REQUEST_FAILED");
 });
});

it("does not transmit if a component is replaced without aborting the previous signal",async()=>{const c=new AbortController();let current=true;let finish:(v:string)=>void=()=>{};const token=new Promise<string>(r=>{finish=r;});const send=vi.fn();const pending=privateRequest(c.signal,()=>current,()=>token,send);current=false;finish("stale");await expect(pending).rejects.toThrow("SESSION_CHANGED");expect(send).not.toHaveBeenCalled();});

describe("bounded authorization refresh",()=>{
 it("invalidates a hung token request and prevents late transmission",async()=>{
  vi.useFakeTimers();try{
   const c=new AbortController();let finish:(v:string)=>void=()=>{};const token=new Promise<string>(r=>{finish=r;});const send=vi.fn();
   const pending=privateRequest(c.signal,()=>true,()=>token,send);
   const bounded=privateRequestDeadline(c,pending,4000);const failed=expect(bounded).rejects.toThrow("PRIVATE_REQUEST_TIMEOUT");
   await vi.advanceTimersByTimeAsync(4000);await failed;expect(c.signal.aborted).toBe(true);
   finish("late-token");await expect(pending).rejects.toThrow("SESSION_CHANGED");expect(send).not.toHaveBeenCalled();
  }finally{vi.useRealTimers();}
 });
 it("invalidates a hung transport even if it ignores abort",async()=>{
  vi.useFakeTimers();try{
   const c=new AbortController();let finish:(v:Response)=>void=()=>{};const response=new Promise<Response>(r=>{finish=r;});
   const pending=privateRequest(c.signal,()=>true,async()=>"token",()=>response);
   const bounded=privateRequestDeadline(c,pending,4000);const failed=expect(bounded).rejects.toThrow("PRIVATE_REQUEST_TIMEOUT");
   await vi.advanceTimersByTimeAsync(4000);await failed;expect(c.signal.aborted).toBe(true);
   finish(new Response(JSON.stringify({private:true})));await expect(pending).rejects.toThrow("SESSION_CHANGED");
  }finally{vi.useRealTimers();}
 });
 it("preserves successful refresh and clears its deadline",async()=>{
  vi.useFakeTimers();try{const c=new AbortController();await expect(privateRequestDeadline(c,Promise.resolve("valid"),4000)).resolves.toBe("valid");await vi.advanceTimersByTimeAsync(5000);expect(c.signal.aborted).toBe(false);}finally{vi.useRealTimers();}
 });
});
