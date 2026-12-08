import {documentWriter} from "./VenuePdf";
import type {VenueDesign} from "./VenueDesign";
type Receipt = {design?:VenueDesign;available:boolean;receipt_id:string;order_number:number;site_name:string;settled_at:string;total_xaf:number;paid_xaf:number;refunded_xaf:number;credit_note_xaf:number;methods:{method:string;amount_xaf:number}[];lines:{name:string;qty:number;price_xaf:number}[]};
export async function downloadGuestReceipt(r:Receipt,en:boolean){
 if(!r?.available||!r.receipt_id||!Number.isSafeInteger(r.paid_xaf)||r.paid_xaf<=0)throw Error("UNCONFIRMED");
 const t=(a:string,b:string)=>en?b:a;
 const w=await documentWriter(t("Reçu de paiement","Payment receipt"),r.site_name,r.design??null,en,r.design?.style==="express"?"ticket":"a4");
 const {pdf,line}=w;
 const xaf=(n:number)=>String(n)+" FCFA";
 line(t("Reçu : ","Receipt: ")+r.receipt_id);line(t("Commande : ","Order: ")+r.order_number);
 line(t("Règlement confirmé : ","Settlement confirmed: ")+new Date(r.settled_at).toLocaleString(en?"en-CM":"fr-CM",{timeZone:"Africa/Douala"}));w.gap();
 for(const l of r.lines??[])line(l.qty+" × "+l.name+" — "+xaf(l.qty*l.price_xaf));
 w.gap();line(t("Total commande : ","Order total: ")+xaf(r.total_xaf));
 const labels:Record<string,[string,string]>={cash:["Espèces","Cash"],mtn_momo:["MTN MoMo","MTN MoMo"],orange_money:["Orange Money","Orange Money"],bank:["Banque","Bank"],card:["Carte","Card"]};
 for(const m of r.methods??[])line((labels[m.method]?.[en?1:0]??m.method)+" : "+xaf(m.amount_xaf));
 line(t("Montant encaissé : ","Amount collected: ")+xaf(r.paid_xaf),true);
 if(r.credit_note_xaf>0)line(t("Avoirs : ","Credit notes: ")+xaf(r.credit_note_xaf));
 if(r.refunded_xaf>0){line(t("Remboursements : ","Refunds: ")+xaf(r.refunded_xaf));line(t("Net encaissé : ","Net collected: ")+xaf(r.paid_xaf-r.refunded_xaf),true)}
 w.gap();line(t("Merci pour votre visite. Justificatif de paiement, non une facture fiscale.","Thank you for your visit. Payment receipt, not a tax invoice."));
 await w.qr("ZIPPLE:RECEIPT:"+r.receipt_id,t("Référence interne du reçu — pas un lien de paiement ni une vérification publique.","Internal receipt reference — not a payment link or public verification."));
 pdf.save("zipple-recu-"+r.receipt_id+".pdf");
}

/** Informational group summary, not an individual payer attestation or tax invoice. */
export async function downloadGroupSummary(g:{group_id:string;paid_xaf:number;refunded_xaf:number;settled_at:string;method:string},en:boolean){
 if(!/^[0-9a-f-]{36}$/i.test(g?.group_id??"")||!Number.isSafeInteger(g.paid_xaf)||g.paid_xaf<=0||!Number.isSafeInteger(g.refunded_xaf)||g.refunded_xaf<0||g.refunded_xaf>g.paid_xaf||!Number.isFinite(Date.parse(g.settled_at)))throw Error("UNCONFIRMED");
 const {jsPDF}=await import("jspdf");const pdf=new jsPDF({unit:"mm",format:"a4"});
 const t=(fr:string,eng:string)=>en?eng:fr;
 const lines=[t("ZIPPLE - Récapitulatif de règlement commun","ZIPPLE - Group payment summary"),g.group_id,new Date(g.settled_at).toLocaleString(en?"en-CM":"fr-CM",{timeZone:"Africa/Douala"}),t("Montant encaissé : ","Amount collected: ")+g.paid_xaf+" FCFA",t("Remboursements : ","Refunds: ")+g.refunded_xaf+" FCFA",t("Net encaissé : ","Net collected: ")+(g.paid_xaf-g.refunded_xaf)+" FCFA",t("Ce document ne prouve pas qui a payé. Il ne remplace ni le reçu individuel ni la facture fiscale.","This document does not establish who paid. It replaces neither an individual receipt nor a tax invoice.")];
 let y=18;for(const line of lines){for(const part of pdf.splitTextToSize(line,174)){pdf.text(part,18,y);y+=8}}
 pdf.save("zipple-recapitulatif-"+g.group_id+".pdf");
}
