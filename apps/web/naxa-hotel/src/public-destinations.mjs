// Build-controlled public destinations only. Never use a URL from QR or guest payload.
export function publicHotelDestinations({pharmacyUrl,pharmacyPublicUrl}={}){
 const loyable='https://loyable-r0g.pages.dev/marketplace';
 let pharmacy=null;
 // The independent, trusted deployment manifest must specify the exact public route.
 // No fallback to a professional home, auth page or arbitrary redirect.
 try{const u=new URL(pharmacyUrl),p=new URL(pharmacyPublicUrl);if(u.href===p.href&&u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname!=='/'&&/^\/[-a-zA-Z0-9/]+$/.test(u.pathname)&&!/(?:admin|login|auth|dashboard|professional|workspace|staff|account)/i.test(u.pathname)&&(/(^|\.)naxa\.cm$/.test(u.hostname)||/^naxa(?:-[a-z0-9-]+)?\.pages\.dev$/.test(u.hostname)))pharmacy=u.href}catch{}
 return {loyable_marketplace:loyable,naxa_pharmacy:pharmacy};
}
