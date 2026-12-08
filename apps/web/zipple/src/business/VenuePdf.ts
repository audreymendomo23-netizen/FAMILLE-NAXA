import {type VenueDesign,parseDesign,imageSrc,menuQrLink,ink} from "./VenueDesign";
type PDF=any;
const safe=(s:unknown)=>String(s??"").replace(/[\u0000-\u001f\u007f]/g," ");
const money=(n:number)=>String(n)+" FCFA";
export async function documentWriter(title:string,site:string,design:VenueDesign|null,en:boolean,format:"a4"|"ticket"="a4",cover=false){
 const {jsPDF}=await import("jspdf");const pdf=new jsPDF({unit:"mm",format:format==="ticket"?[80,210]:"a4"});
 let d:VenueDesign|null=null;try{d=design?parseDesign(design):null}catch{}
 const width=pdf.internal.pageSize.getWidth(),height=pdf.internal.pageSize.getHeight(),margin=format==="ticket"?6:15,max=width-margin*2;let y=margin;
 const primary=d?.primary_color??"#142744",accent=d?.accent_color??"#A43B08";
 const line=(value:unknown,bold=false)=>{pdf.setFont("helvetica",bold?"bold":"normal");pdf.setFontSize(bold?12:10);pdf.setTextColor("#181818");for(const part of pdf.splitTextToSize(safe(value),max)){if(y>height-margin-6){pdf.addPage();y=margin}pdf.text(part,margin,y);y+=6}};
 const image=(data:string|null,w:number,h:number)=>{if(!data)return;try{pdf.addImage(imageSrc(data),"JPEG",margin,y,w,h);y+=h+5}catch{/* A corrupt decoration must never block a valid document. */}};
 if(cover&&d?.cover&&format==="a4")image(d.cover,max,Math.min(75,max*432/768));
 if(d?.logo)image(d.logo,format==="ticket"?18:24,format==="ticket"?18:24);
 pdf.setFillColor(primary);pdf.rect(margin,y,max,14,"F");pdf.setTextColor(ink(primary));pdf.setFont("helvetica","bold");pdf.setFontSize(format==="ticket"?11:14);pdf.text(safe(title),margin+3,y+9,{maxWidth:max-6});y+=21;
 line(site,true);pdf.setDrawColor(accent);pdf.line(margin,y,width-margin,y);y+=7;
 async function qr(payload:string,label:string){
  const QR=(await import("qrcode")).default;const size=format==="ticket"?30:34;if(y+size+16>height-margin){pdf.addPage();y=margin}
  const data=await QR.toDataURL(payload,{errorCorrectionLevel:"M",margin:4,width:360,color:{dark:"#000000",light:"#ffffff"}});pdf.addImage(data,"PNG",margin,y,size,size);y+=size+5;line(label);
 }
 return {pdf,line,qr,gap:()=>{y+=4}};
}
export async function downloadMenuPdf(menu:any,design:VenueDesign|null,en:boolean,link:string|null){
 if(typeof menu?.site_name!=="string"||!Array.isArray(menu.menu))throw Error("MENU_UNCONFIRMED");
 const w=await documentWriter(en?"Menu":"Carte du restaurant",menu.site_name,design,en,"a4",true);
 const categories=[...new Set<string>(menu.menu.map((i:any)=>String(i.category??(en?"Menu":"Carte"))))];
 for(const category of categories){w.line(category,true);for(const item of menu.menu.filter((i:any)=>String(i.category??(en?"Menu":"Carte"))===category)){w.line(item.name+(item.variant?" · "+item.variant:"")+" — "+money(item.price_xaf)+(item.available===false?(en?" · Unavailable":" · Indisponible"):""));if(item.description)w.line(item.description);if(item.components?.length)w.line(item.components.map((x:any)=>x.qty+" × "+x.name).join(" + "));for(const g of item.groups??[]){w.line(g.name+(g.required?" *":"")+" : "+(g.options??[]).map((x:any)=>x.name+(x.delta_xaf?" ("+(x.delta_xaf>0?"+":"")+money(x.delta_xaf)+")":"")+(x.available===false?(en?" (unavailable)":" (indisponible)"):"")).join(", "))}}w.gap()}
 w.line(en?"Prices and availability at time of export; the live menu prevails.":"Prix et disponibilités à la date d’export ; la carte en ligne fait foi.");w.line(new Date().toLocaleString(en?"en-CM":"fr-CM",{timeZone:"Africa/Douala"}));
 if(link){let url:URL|null=null;try{url=new URL(link)}catch{}const q=url?new URLSearchParams(url.hash.slice(1)).get("table"):null;if(!url||!q||menuQrLink(q,url.origin)!==link)throw Error("QR_INVALID");await w.qr(link,en?"Scan to view live menu and order at this point.":"Scannez pour consulter la carte et commander à ce point.")}
 w.pdf.save("zipple-carte.pdf");
}
export async function downloadOrderPdf(order:any,site:string,design:VenueDesign|null,en:boolean){
 if(!order?.id||order.status==="cancelled"||!Array.isArray(order.commercial_lines)||!Number.isSafeInteger(order.total_xaf))throw Error("ORDER_UNCONFIRMED");
 const w=await documentWriter(en?"Order summary":"Bon de commande",site,design,en);
 w.line((en?"Order: ":"Commande : ")+order.number,true);w.line(new Date(order.created_at).toLocaleString(en?"en-CM":"fr-CM",{timeZone:"Africa/Douala"}));
 for(const l of order.commercial_lines){w.line(l.qty+" × "+l.name+" — "+money(l.qty*l.price_xaf));if(l.note)w.line(l.note);for(const c of l.choices??[])w.line(c.group+" : "+c.name)}
 w.line((en?"Total: ":"Total : ")+money(order.total_xaf),true);w.line(en?"Order summary only; not proof of payment.":"Bon de commande uniquement ; ne constitue pas une preuve de paiement.");
 await w.qr("ZIPPLE:ORDER:"+order.id,en?"Internal reference only — not a payment or access link.":"Référence interne uniquement — ni paiement ni lien d’accès.");
 w.pdf.save("zipple-commande-"+String(order.number??"")+".pdf");
}
