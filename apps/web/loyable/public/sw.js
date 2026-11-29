const CACHE="loyable-shell-v1";
const STATIC=["/","/manifest.webmanifest","/loyable-logo.jpg"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC))));
self.addEventListener("activate",e=>e.waitUntil((async()=>{await Promise.all((await caches.keys()).filter(k=>k.startsWith("loyable-shell-")&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==self.location.origin||e.request.headers.has("authorization")||u.pathname.startsWith("/api/")||u.pathname.startsWith("/session/"))return;
if(e.request.mode==="navigate"){if(u.pathname!=="/")return;e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match("/")).then(r=>r||Response.error())));return}
if(!u.pathname.startsWith("/assets/")&&!STATIC.includes(u.pathname))return;e.respondWith((async()=>{const c=await caches.open(CACHE);const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok&&r.type==="basic")await c.put(e.request,r.clone());return r})())});
