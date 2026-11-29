import QRCode from "qrcode";
export {stickerPng,stickerPdf} from "./landlord-sticker.mjs";
const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function receiptLink(r){if(!id.test(r.lookup_id??""))throw Error("invalid receipt");return "https://loyable.naxa.cm/?receipt="+r.lookup_id}
export function receiptFilename(r,ext){
 if(!["png","pdf"].includes(ext)||!/^(LY-RCP|LY-QT|LY-CAU)-[0-9a-f]{32}$/i.test(r.number))throw Error("invalid filename");
 const clean=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,36)||"Document";
 const kind=r.document_kind==="deposit"?"Caution":r.document_kind==="quittance"?"Quittance":"Recu";
 const date=r.document_kind==="deposit"?r.due_on:r.document_kind==="quittance"?r.period:new Intl.DateTimeFormat("sv-SE",{timeZone:"Africa/Douala",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(r.confirmed_at));
 return ["LOYABLE",kind,clean(r.tenant),clean(r.unit),clean(date),r.number.replace(/^LY-/,"")].join("_")+"."+ext;
}
export async function receiptCanvas(r){
 const link=receiptLink(r);if(r.template_version!==1||!/^(LY-RCP|LY-QT|LY-CAU)-[0-9a-f]{32}$/i.test(r.number)||!(r.document_kind==="deposit"?r.channel==="unspecified":["cash","mtn_momo","orange_money"].includes(r.channel)))throw Error("invalid receipt");
 for(const k of ["arrears","rent","due_balance_before","total_before","paid","remaining"])if(!Number.isSafeInteger(r[k])||r[k]<0)throw Error("invalid amount");
 if((r.document_kind==="deposit"?r.total_before!==r.paid||r.due_balance_before!==0:r.total_before!==r.arrears+r.due_balance_before)||r.remaining!==r.total_before-r.paid||r.paid<1)throw Error("invalid totals");
 const dep=r.document_kind==="deposit";if(dep&&(!Number.isSafeInteger(r.deposit_before)||r.deposit_before<0||r.deposit_after!==r.deposit_before+r.paid))throw Error("invalid deposit");
 const canvas=document.createElement("canvas");canvas.width=1055;canvas.height=1491;const x=canvas.getContext("2d",{alpha:false});if(!x)throw Error("canvas");
 const rect=(a,b,w,h,color)=>{x.fillStyle=color;x.fillRect(a,b,w,h)};
 const text=(v,a,b,size=28,bold=false,max=900)=>{x.fillStyle="#141414";x.font=(bold?"700 ":"400 ")+size+"px Arial,sans-serif";x.textAlign="left";let s=String(v??"");if(x.measureText(s).width>max){while(s.length>1&&x.measureText(s+"…").width>max)s=s.slice(0,-1);s+="…"}x.fillText(s,a,b)};
 const line=(label,v,y)=>{text(label,84,y,27,true,480);x.font="700 29px Arial,sans-serif";const w=x.measureText(v).width;text(v,965-w,y,29,true,450)};
 const money=n=>new Intl.NumberFormat("fr-FR").format(n)+" FCFA";
 const yellow="#FFCC00";rect(0,0,1055,1491,"#fff");rect(50,46,12,128,yellow);
 async function logo(path,w,h){const q=await fetch(path);if(!q.ok)throw Error("logo");const b=await createImageBitmap(await q.blob());if(b.width!==w||b.height!==h){b.close();throw Error("logo size")}return b}
 const [ly,na]=await Promise.all([logo("/loyable-logo.jpg",1920,1280),logo("/naxa-sticker-logo.png",680,172)]);
 x.drawImage(ly,610,115,700,725,78,50,100,104);x.drawImage(ly,405,875,1120,325,190,54,330,96);text("by",190,178,20);x.drawImage(na,225,154,120,30);ly.close();na.close();
 text(dep?"REÇU DE CAUTION":r.document_kind==="quittance"?"QUITTANCE DE LOYER":"REÇU DE PAIEMENT",55,246,55,true);rect(55,263,945,6,yellow);rect(55,285,945,130,"#f3f3f3");
 text(r.number,82,326,25,true,880);text(dep?"Versement de caution confirmé":r.document_kind==="quittance"?"Période intégralement réglée":r.remaining===0?"Paiement soldé confirmé":"Paiement confirmé — solde restant",82,369,30,true);text("Émis : "+new Date(r.issued_at).toLocaleString("fr-CM",{timeZone:"Africa/Douala"}),82,400,21);
 function section(s,y){rect(55,y,945,4,yellow);rect(55,y,430,36,yellow);text(s,69,y+27,23,true,410)}
 section("PARTIES ET LOGEMENT",451);text("Bailleur : "+r.landlord,70,525,25,true,455);text("Locataire : "+r.tenant,70,563,25,true,455);text("Site : "+r.site,535,525,25,true,450);text("Logement : "+r.unit,535,563,25,true,450);text("Période : "+r.period,535,601,25,false,450);text((dep?"Date du versement : ":"Échéance : ")+r.due_on,535,639,25,false,450);
 section("DÉTAIL DES MONTANTS",676);rect(55,716,945,308,"#fff9e6");if(dep){line("Caution détenue avant versement",money(r.deposit_before),763);line("Versement reçu",money(r.paid),857);rect(70,966,915,48,yellow);line("Caution détenue après versement",money(r.deposit_after),1002)}else{line(r.document_kind==="quittance"?"Arriérés hors période":"Arriérés antérieurs",r.document_kind==="quittance"?"Non couverts":money(r.arrears),763);line("Loyer du mois",money(r.rent),810);line(r.due_kind==="opening_arrears"?"Arriéré repris avant paiement":"Solde du mois avant paiement",money(r.due_balance_before),857);line("Total dû avant paiement",money(r.total_before),904);line(r.document_kind==="quittance"?"Total payé pour la période":"Montant payé",money(r.paid),951);rect(70,966,915,48,yellow);line(r.document_kind==="quittance"?"Reste dû pour la période":"Reste à payer",money(r.remaining),1002)};
 section("DÉTAILS DU PAIEMENT",1056);text(dep?"Dépôt de garantie — hors loyer":r.payment_source==="advance_allocation"?"Affectation d’avance — aucun nouvel encaissement":(r.document_kind==="quittance"?"Dernier règlement : ":"Mode : ")+({cash:"Espèces",mtn_momo:"MTN MoMo",orange_money:"Orange Money"}[r.channel]),70,1128,25,true,490);text("Référence :",70,1172,25,true);text(r.payment_source==="advance_allocation"?r.advance_reference:r.reference,70,1208,25,false,490);text("Confirmé par : "+r.confirmed_by,70,1250,25,true,490);text(new Date(r.confirmed_at).toLocaleString("fr-CM",{timeZone:"Africa/Douala"}),70,1288,24);text("QR D’ARCHIVAGE",660,1100,23,true,330);
 const m=QRCode.create(link,{errorCorrectionLevel:"M"}).modules,n=m.size,scale=Math.floor(255/(n+8)),offset=4*scale;rect(705,1120,255,255,"#fff");for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(m.get(i,j))rect(705+offset+j*scale,1120+offset+i*scale,scale,scale,"#000");
 text("Scan : connexion requise",670,1395,19,false,315);rect(55,1421,945,42,"#f3f3f3");text(dep?"Archive du versement de caution — référence stable, données privées.":"Archive du paiement confirmé — référence stable, données privées.",70,1450,22,false,915);return canvas
}
