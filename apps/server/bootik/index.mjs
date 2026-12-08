import {createServer} from 'node:http';
import pg from 'pg';
import {createBootikService} from './service.mjs';
import {runtimeConfig,verifyRuntimePools} from './runtime-config.mjs';
const config=runtimeConfig(process.env);
const pools=Object.fromEntries(Object.entries(config.pools).map(([kind,p])=>[kind,new pg.Pool(p.options)]));
for(const pool of Object.values(pools))pool.on('error',()=>console.error('BOOTIK pool requires inspection'));
const handle=createBootikService(pools.runtime,{securityDb:pools.security??null,provisionDb:pools.provision??null,provisionToken:config.token,activationKey:config.activationKey,legalDocuments:config.legalDocuments,requireLegalDocuments:config.production});
if(config.production)try{await verifyRuntimePools(pools,config)}catch(e){await Promise.allSettled(Object.values(pools).map(p=>p.end()));throw e}
const origin=config.origin;
const server=createServer(async(req,res)=>{
 const headers={'Cache-Control':'no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'};
 if(origin&&req.headers.origin===origin){headers['Access-Control-Allow-Origin']=origin;headers['Vary']='Origin';headers['Access-Control-Allow-Headers']='Authorization, Content-Type';headers['Access-Control-Allow-Methods']='POST, OPTIONS'}
 if(req.method==='GET'&&req.url==='/healthz'){res.writeHead(200,headers).end(JSON.stringify({status:'ok'}));return}
 if(req.headers.origin&&req.headers.origin!==origin){res.writeHead(403,headers).end();return}
 if(req.method==='OPTIONS'){res.writeHead(204,headers).end();return}
 if(req.method!=='POST'||!['/login','/logout','/recovery','/refresh','/operation','/change-password','/family-provision','/family-pending','/onboarding-state','/onboarding-step'].includes(req.url)){res.writeHead(404,headers).end();return}
 try{let data='';for await(const chunk of req){data+=chunk;if(Buffer.byteLength(data)>16384){res.writeHead(413,headers).end();return}}
 const result=await handle(req.url.slice(1),JSON.parse(data),String(req.headers.authorization||'').replace(/^Bearer /,''),req.socket.remoteAddress||'local');
 res.writeHead(result.status,headers).end(result.status===204?'':JSON.stringify(result.body));
 }catch{res.writeHead(400,headers).end(JSON.stringify({error:'REQUEST_REJECTED'}))}
});
server.requestTimeout=20000;
server.headersTimeout=10000;
server.listen(config.port,config.host);
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{server.close(async()=>{await Promise.allSettled(Object.values(pools).map(p=>p.end()));process.exit(0)});setTimeout(()=>process.exit(1),10000).unref()});
