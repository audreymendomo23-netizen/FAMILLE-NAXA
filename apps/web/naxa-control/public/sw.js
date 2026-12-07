// Never cache authenticated HTML, API responses, tokens or customer data.
const offlinePage='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#064b32"><title>My NAXA</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f8f4;color:#064b32;font-family:system-ui,sans-serif}main{padding:24px;max-width:400px;text-align:center}a{display:inline-block;padding:12px 24px;border-radius:8px;background:#064b32;color:white;text-decoration:none;font-weight:600}</style></head><body><main><h1>My NAXA</h1><h2>Connexion indisponible</h2><p>Vérifiez votre connexion Internet pour accéder à votre espace de travail.</p><a href="/">Réessayer</a></main></body></html>';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||request.mode!=='navigate'||new URL(request.url).origin!==self.location.origin)return;
 event.respondWith(fetch(request,{cache:'no-store'}).catch(()=>new Response(offlinePage,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
