// Public marketplace only. Network-first navigation; no caching of user data, sessions or listings.
const CACHE="loyable-marketplace-offline-v1";
const OFFLINE="/marketplace-offline.html";
const ROUTES=new Set(["/marketplace","/marketplace/faq","/marketplace/contact"]);
self.addEventListener("install",event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);const response=await fetch(OFFLINE,{cache:"reload",credentials:"omit"});if(!response.ok||!response.headers.get("content-type")?.includes("text/html"))throw new Error("offline page unavailable");await cache.put(OFFLINE,response);await self.skipWaiting()})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("loyable-marketplace-offline-")&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=="GET"||request.mode!=="navigate"||url.origin!==self.location.origin||!ROUTES.has(url.pathname.replace(/\/$/,""))||request.headers.has("authorization"))return;
 event.respondWith((async()=>{try{return await fetch(request)}catch{const cache=await caches.open(CACHE);return await cache.match(OFFLINE)||Response.error()}})());
});
