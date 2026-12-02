/* Select the public marketplace install identity before the app renders. */
(function(){
 const market=["/marketplace","/marketplace/faq","/marketplace/contact"].includes(location.pathname.replace(/\/$/,""));
 const manifest=document.createElement("link");manifest.rel="manifest";manifest.href=market?"/marketplace-manifest.webmanifest?v=brand2026":"/manifest.webmanifest";document.head.append(manifest);
 if(!market)return;
 const addMeta=(name,content)=>{const m=document.createElement("meta");m.name=name;m.content=content;document.head.append(m)};
 addMeta("theme-color","#082A5D");addMeta("apple-mobile-web-app-capable","yes");addMeta("apple-mobile-web-app-title","LOYABLE Marketplace");
 const icon=document.createElement("link");icon.rel="apple-touch-icon";icon.href="/marketplace-icon-2026-180.png";document.head.append(icon);
})();