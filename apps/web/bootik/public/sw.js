// The build replaces the release marker with a content-addressed static manifest.
// Never cache API responses, authenticated data, or requests outside this origin.
const RELEASE=/* BOOTIK_RELEASE */null;
const CACHE='bootik-shell-'+(RELEASE?.id||'unbuilt');
const files=new Set(RELEASE?.files||[]);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 if(!RELEASE||!files.has('/index.html'))throw Error('BOOTIK_RELEASE_MANIFEST_MISSING');
 const cache=await caches.open(CACHE);
 await cache.addAll([...files].map(path=>new Request(path,{cache:'reload',credentials:'same-origin'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(key=>key.startsWith('bootik-shell-')&&key!==CACHE).map(key=>caches.delete(key)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/bootik-api/'))return;
 if(req.mode==='navigate'&&(url.pathname==='/'||url.pathname==='/index.html')){
  event.respondWith(fetch(req).catch(async()=> (await caches.open(CACHE)).match('/index.html').then(hit=>hit||Response.error())));
  return;
 }
 if(!url.search&&files.has(url.pathname))event.respondWith((async()=> (await caches.open(CACHE)).match(req).then(hit=>hit||fetch(req)))());
});
