// Cloudflare Pages server-side route; configuration validated before any upstream traffic.
import {handlePagesSession} from "../../src/pages-session.mjs";
export async function onRequest(context:{request:Request;env:Record<string,string>}){
 return handlePagesSession(context.request,context.env);
}
