const https=require('node:https'),fs=require('node:fs'),assert=require('node:assert/strict');
const api=new URL(process.env.API_URL);assert(['127.0.0.1','localhost'].includes(api.hostname)&&api.protocol==='http:');
const server=https.createServer({key:fs.readFileSync(process.env.COTIZ_TLS_KEY),cert:fs.readFileSync(process.env.COTIZ_TLS_CERT)},async(req,res)=>{
 try{if(req.method!=='POST'||req.url!=='/gateway'){res.writeHead(404);return res.end()}const chunks=[];let bytes=0;for await(const c of req){bytes+=c.length;if(bytes>8000000){res.writeHead(413);return res.end()}chunks.push(c)}const headers={apikey:process.env.ANON_KEY,'content-type':'application/json'};if(req.headers.authorization)headers.authorization=req.headers.authorization;const r=await fetch(api.origin+'/functions/v1/cotiz-b1',{method:'POST',headers,body:Buffer.concat(chunks)});res.writeHead(r.status,{'content-type':'application/json','cache-control':'no-store'});res.end(Buffer.from(await r.arrayBuffer()))}
 catch{res.writeHead(502);res.end('local gateway unavailable')}
});
server.listen(4443,'127.0.0.1',()=>console.log('COTIZ_NATIVE_LOCAL_PROXY_READY'));
