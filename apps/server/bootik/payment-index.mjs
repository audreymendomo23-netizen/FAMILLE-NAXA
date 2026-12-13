import{createServer}from'node:http';import{createHash,timingSafeEqual}from'node:crypto';import pg from'pg';import{captureCredit,reconcilePending,confirmRefund,paymentServiceMode,verifyMerchantGateway}from'./payment-worker.mjs';
const config=paymentServiceMode(process.env);
const db=new pg.Pool({connectionString:config.url,max:config.mode==='merchant'?3:2});
if(config.mode==='merchant')try{await verifyMerchantGateway(db)}catch(e){await db.end();throw e;}
const digest=v=>createHash('sha256').update(v).digest();
let reconciling=false;
async function runReconciliation(){if(reconciling)return;reconciling=true;try{await reconcilePending(db,{restricted:true})}catch{console.error('BOOTIK payment reconciliation requires inspection')}finally{reconciling=false}}
if(config.mode==='merchant'){const timer=setInterval(runReconciliation,15000);timer.unref();}
createServer(async(req,res)=>{
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(req.method!=='POST'||req.url!==(config.mode==='merchant'?'/capture-credit':'/confirm-refund')){res.writeHead(404,headers).end();return}
 try{let data='';for await(const c of req){data+=c;if(Buffer.byteLength(data)>16384){res.writeHead(413,headers).end();return}}
 const token=String(req.headers.authorization||'').replace(/^Bearer /,'');
 if(req.url==='/confirm-refund'){
 if(!timingSafeEqual(digest(token),digest(config.token))){res.writeHead(403,headers).end();return}
 const id=await confirmRefund(db,JSON.parse(data));res.writeHead(200,headers).end(JSON.stringify({app_id:'BOOTIK',state:'refunded',paid_period_id:id}));return;
 }
 const id=await captureCredit(db,token,JSON.parse(data),{restricted:true});await runReconciliation();
 res.writeHead(200,headers).end(JSON.stringify({app_id:'BOOTIK',state:'captured',capture_id:id}));
 }catch{res.writeHead(400,headers).end(JSON.stringify({error:'CAPTURE_REJECTED'}))}
}).listen(Number(process.env.BOOTIK_PAYMENT_PORT||8788),'127.0.0.1');
