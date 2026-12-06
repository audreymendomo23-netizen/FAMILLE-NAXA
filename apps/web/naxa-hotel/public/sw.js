// Retire the legacy generic cache only; do not cache authenticated content.
// This validation workspace is not an offline PWA qualification.
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(Promise.all([caches.delete("famille-shell-v1"),self.clients.claim()])));
