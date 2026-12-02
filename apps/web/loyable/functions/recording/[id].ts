// Same-origin streaming bridge. Media tokens stay in an authorization header, never a URL.
import {handlePagesRecording} from "../../src/pages-recording.mjs";
export async function onRequest(context:{request:Request;env:Record<string,string>;params:{id:string}}){
 return handlePagesRecording(context.request,context.env,context.params.id);
}
