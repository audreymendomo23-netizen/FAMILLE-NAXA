// Dedicated tenant navigation: never cache credentials, session, personal data or API responses.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=="GET"||request.mode!=="navigate"||url.origin!==self.location.origin||url.pathname.replace(/\/$/,"")!=="/locataire"||request.headers.has("authorization"))return;
 event.respondWith((async()=>{try{return await fetch(request,{cache:"no-store"})}catch{return new Response('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Loyable accès</title><body><h1>Loyable accès</h1><p>Connexion indisponible. Reconnectez-vous pour accéder à votre espace locataire.</p><a href="/locataire/">Réessayer</a></body></html>',{status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})}})());
});
