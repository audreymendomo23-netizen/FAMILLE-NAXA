// Loopback-only disposable HTTP integration harness. No public binding or donor calls.
import {createServer} from 'node:http';
export async function startCollaborationHttpLab({gateway,environment}={}){
 if(environment!=='synthetic_lab'||typeof gateway?.prepare!=='function'||typeof gateway?.acknowledge!=='function')throw Error('LAB_CONFIGURATION_REQUIRED');
 const server=createServer(async(req,res)=>{
  const reply=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Connection':'close'});res.end(JSON.stringify(value))};
  const denied={ok:false,remoteEffect:false,remoteConfirmed:false,paymentConfirmed:false,accessGranted:false};
  try{
   if(req.method!=='POST'||!['/v11/prepare','/v11/acknowledge'].includes(req.url)){req.resume();return reply(404,denied)}
   if(req.headers['content-type']!=='application/json'||typeof req.headers.authorization!=='string'){req.resume();return reply(401,denied)}
   let size=0;const parts=[];for await(const chunk of req){size+=chunk.length;if(size>16384){reply(413,denied);return}parts.push(chunk)}
   const body=JSON.parse(Buffer.concat(parts).toString('utf8'));
   const result=(req.url==='/v11/prepare'?gateway.prepare:gateway.acknowledge)(req.headers.authorization,body);
   reply(result.ok?200:403,result);
  }catch{if(!res.headersSent)reply(400,denied);else res.end()}
 });
 server.requestTimeout=10000;server.headersTimeout=5000;server.maxHeadersCount=32;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()))};
}
