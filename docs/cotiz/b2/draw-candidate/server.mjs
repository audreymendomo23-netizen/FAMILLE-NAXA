// Local-only HTTP adapter. Browser loopback is a secure context for WebCrypto.
// No service credentials are exposed, no production listener or external deployment.
import {createServer} from 'node:http';
import {createServer as createTlsServer} from 'node:https';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const directory=dirname(fileURLToPath(import.meta.url));
const allowed=new Set(['status','register_key','freeze','approve','participate','recover_request','recover_approve','continuity_request','continuity_vote','proposed_turns','publish_official','receipt','timestamp_request','timestamp_submit','finalize','certificate','verify','export','contest','resolve']);
const staticFiles={'/':['mobile.html','text/html; charset=utf-8'],'/mobile.bundle.js':['mobile.bundle.js','text/javascript; charset=utf-8'],'/mobile.css':['mobile.css','text/css; charset=utf-8']};
const safeCodes=new Set(['AUTH_REQUIRED','SESSION_REVOKED','GROUP_FORBIDDEN','DRAW_CYCLE_REQUIRED','INVALID_REQUEST','KEYS_OR_MEMBERS_INCOMPLETE','INELIGIBLE_PARTS','CONTROLLER_OR_ORGANIZER_MISSING','DRAW_RULE_OR_STATE_CHANGED','BAD_KEY_PROOF','KEY_REPLACEMENT_FORBIDDEN','DRAW_ALREADY_FROZEN','NOT_FROZEN','MANAGER_REQUIRED','ROLE_FORBIDDEN','ORGANIZER_FIRST','APPROVAL_DEADLINE','ROUND_NOT_AVAILABLE','APPROVALS_INCOMPLETE','PINNED_BEACON_UNAVAILABLE','IMMUTABLE_CONFLICT','NO_RESULT','NO_CONTEST','PARTICIPATION_CLOSED','PARTICIPATION_FORBIDDEN','BAD_PARTICIPATION_SIGNATURE','NO_ELIGIBLE_PART','CONTEST_FORBIDDEN','RESOLUTION_FORBIDDEN','TRUST_SNAPSHOT_MISMATCH','ELIGIBILITY_SNAPSHOT_MISMATCH','TIMESTAMP_TRUST_UNCONFIGURED','TIMESTAMP_OUTSIDE_WINDOW','TIMESTAMP_INVALID','TIMESTAMP_SIGNATURE_OR_IMPRINT_INVALID','RECOVERY_ROLE_FORBIDDEN','BAD_RECOVERY_PROOF','RECOVERY_KEY_IN_USE','INVALID_MEMBER','OFFICIAL_REVIEW_REQUIRED','OFFICIAL_REVIEW_INVALID','OFFICIAL_REVIEW_EXPIRED','OFFICIAL_TIMESTAMP_REQUIRED','OFFICIAL_DISPUTE_PENDING','OFFICIAL_TURNS_EXIST','CONTINUITY_WITNESSES_REQUIRED']);
export async function startMobile(draw,{fixtureBeacon=null,tls=null}={}){
 if(tls){const u=new URL(tls.origin);if(u.protocol!=='https:'||u.origin!==tls.origin||!tls.key||!tls.cert||fixtureBeacon||!Number.isInteger(tls.port)||tls.port<0||tls.port>65535)throw Error('INVALID_TLS_CONFIG')}
 const handler=async(req,res)=>{
  const origin=tls?.origin||'http://127.0.0.1:'+server.address().port;
  const reply=(code,value)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value))};
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' blob:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  try{
   if(req.headers.host!==new URL(origin).host)return reply(403,{error:'INVALID_HOST'});
   if(tls){if(!req.socket.encrypted)return reply(403,{error:'INVALID_TLS_CONFIG'});res.setHeader('Strict-Transport-Security','max-age=31536000');}
   if(req.method==='GET'&&Object.hasOwn(staticFiles,req.url)){const [file,type]=staticFiles[req.url];const data=await readFile(join(directory,file));res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});return res.end(data)}
   if(req.method!=='POST'||req.headers.origin!==origin||!String(req.headers['content-type']).startsWith('application/json'))return reply(403,{error:'INVALID_REQUEST'});
   let body='';for await(const chunk of req){body+=chunk.toString();if(body.length>400000)return reply(413,{error:'INVALID_REQUEST'})}
   const data=JSON.parse(body),token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
   if(req.url==='/api/login'||req.url==='/api/logout'){
    const action=req.url==='/api/login'?'login':'logout';
    const payload=action==='login'?{phone:data.phone,password:data.password,device_id:data.device_id,device_label:'COTIZ DRAW mobile'}:{};
    const r=await fetch(draw.apiUrl+'/functions/v1/'+(tls?'cotiz-gateway':'cotiz-b1'),{method:'POST',headers:{'Content-Type':'application/json',apikey:draw.anonKey,...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action,request_id:randomUUID(),payload}),signal:AbortSignal.timeout(15000)});
    const v=await r.json();return reply(r.ok?200:401,r.ok?(action==='login'?{access_token:v.access_token}:{state:'signed_out'}):{error:'AUTH_REQUIRED'});
   }
   if(req.url==='/api/list')return reply(200,await draw.list(token));
   if(req.url!=='/api/draw'||!allowed.has(data.action))return reply(400,{error:'INVALID_REQUEST'});
   const payload=data.payload??{};
   // Historical vector injection is a test-harness-only closure. No HTTP client can select a source.
   if(data.action==='finalize'){delete payload.beacon;if(fixtureBeacon)payload.beacon=fixtureBeacon;}
   return reply(200,await draw.run(token,data.action,data.group,data.cycle,payload));
  }catch(e){const code=safeCodes.has(e.message)?e.message:'REQUEST_REFUSED';reply(code==='AUTH_REQUIRED'||code==='SESSION_REVOKED'?401:400,{error:code})}
 };
 const server=tls?createTlsServer({key:tls.key,cert:tls.cert,minVersion:'TLSv1.2'},handler):createServer(handler);
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(tls?.port??0,'127.0.0.1',resolve)});
 return {url:tls?.origin||'http://127.0.0.1:'+server.address().port,port:server.address().port,close:()=>new Promise(r=>server.close(r))};
}
