// Only cache static assets; never cache auth, RPC or private responses.
const CACHE="kiosko-shell-v2";
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(["/","/manifest.webmanifest"]))));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("kiosko-shell-")&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==self.location.origin)return;
 if(u.pathname.startsWith("/assets/")||u.pathname==="/manifest.webmanifest")e.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok&&r.type==="basic")await c.put(e.request,r.clone());return r}));
 if(e.request.mode==="navigate"&&u.pathname==="/")e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match("/")).then(r=>r||Response.error())));
});
