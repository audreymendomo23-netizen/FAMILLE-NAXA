/* Select the route-specific install identity before the app renders. */
(function(){
 const market=["/marketplace","/marketplace/faq","/marketplace/contact"].includes(location.pathname.replace(/\/$/,""));
 const tenant=location.pathname.replace(/\/$/,"")==="/locataire";
 if(!document.querySelector('link[rel="manifest"]')){const manifest=document.createElement("link");manifest.rel="manifest";manifest.href=market?"/marketplace-manifest.webmanifest?v=brand-house-2":tenant?"/tenant-manifest.webmanifest?v=brand-house-2":"/manifest.webmanifest?v=brand-house-2";document.head.append(manifest)}
 if(!market&&!tenant){const icon=document.createElement("link");icon.rel="apple-touch-icon";icon.href="/loyable-icon-house-180.png";document.head.append(icon);return;}
 const addMeta=(name,content)=>{const m=document.createElement("meta");m.name=name;m.content=content;document.head.append(m)};
 addMeta("theme-color","#082A5D");addMeta("apple-mobile-web-app-capable","yes");addMeta("apple-mobile-web-app-title",tenant?"Loyable accès":"Loyable IMMO");if(tenant)document.title="Loyable accès";
 const icon=document.createElement("link");icon.rel="apple-touch-icon";icon.href="/loyable-icon-house-180.png";document.head.append(icon);
})();