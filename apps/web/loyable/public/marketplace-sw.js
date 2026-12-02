// Public marketplace navigation only: do not cache account data, listings, or API replies.
const CACHE="loyable-marketplace-offline-v2";
const OFFLINE="/marketplace-offline.html";
const ROUTES=new Set(["/marketplace","/marketplace/faq","/marketplace/contact"]);
self.addEventListener("install",event=>event.waitUntil((async()=>{try{const cache=await caches.open(CACHE);const response=await fetch(OFFLINE,{cache:"reload",credentials:"omit"});if(response.ok&&response.headers.get("content-type")?.includes("text/html"))await cache.put(OFFLINE,response)}catch{}await self.skipWaiting()})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("loyable-marketplace-offline-")&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=="GET"||request.mode!=="navigate"||url.origin!==self.location.origin||!ROUTES.has(url.pathname.replace(/\/$/,""))||request.headers.has("authorization"))return;
 event.respondWith((async()=>{try{return await fetch(request,{cache:"no-cache"})}catch{const cache=await caches.open(CACHE);return await cache.match(OFFLINE)||new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Loyable IMMO</title><h1>Loyable IMMO</h1><p>Connexion indisponible. Reconnectez-vous puis réessayez.</p><a href="/marketplace/">Réessayer</a>',{headers:{"Content-Type":"text/html; charset=utf-8"}})}})());
});
