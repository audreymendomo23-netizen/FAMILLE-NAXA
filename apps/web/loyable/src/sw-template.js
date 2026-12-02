// Build injects a versioned, public-only app shell. Never cache credentials or API responses.
const CACHE=__LOYABLE_CACHE__;
const STATIC=__LOYABLE_STATIC__;
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC))));
self.addEventListener("activate",e=>e.waitUntil((async()=>{await Promise.all((await caches.keys()).filter(k=>k.startsWith("loyable-shell-")&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);
 if(u.pathname.startsWith("/marketplace")||e.request.method!=="GET"||u.origin!==self.location.origin||e.request.headers.has("authorization")||u.search||!STATIC.includes(u.pathname))return;
 if(u.pathname.startsWith("/api/")||u.pathname.startsWith("/session/"))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);const hit=await c.match(u.pathname);return hit||fetch(e.request)})());
});
