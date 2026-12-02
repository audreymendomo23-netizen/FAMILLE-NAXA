// Server-side email composition only. No credentials, transport, schedule or automatic send.
// The future worker must supply the official NAXA PNG and the authentic archived PDF.
const esc=v=>String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const labels={
 fr:{hello:"Bonjour",m:"M.",mme:"Mme",mlle:"Mlle",due:"Rappel de votre échéance de loyer",receipt:"Votre reçu de paiement",dueBody:"Votre échéance de loyer",balance:"présente un solde de",action:"Merci de régulariser votre paiement en accédant à votre espace LOYABLE et de contacter votre bailleur pour toute information complémentaire.",receiptBody:"Votre paiement a été confirmé. Veuillez trouver votre reçu de paiement en pièce jointe au format PDF.",link:"Accéder à mon espace",receiptLink:"Consulter mon reçu",warning:"Ceci est un message automatique. Merci de ne pas répondre à cet email. Pour toute information, contactez votre bailleur.",regards:"Cordialement,",team:"L’équipe NAXA"},
 en:{hello:"Hello",m:"Mr.",mme:"Mrs.",mlle:"Miss",due:"Rent payment reminder",receipt:"Your payment receipt",dueBody:"Your rent due on",balance:"has an outstanding balance of",action:"Please access your LOYABLE account to regularize your payment and contact your landlord for further information.",receiptBody:"Your payment has been confirmed. Your PDF payment receipt is attached.",link:"Open my account",receiptLink:"View my receipt",warning:"This is an automated message. Please do not reply to this email. Contact your landlord for further information.",regards:"Kind regards,",team:"L’équipe NAXA"},
 ar:{hello:"مرحباً",m:"السيد",mme:"السيدة",mlle:"الآنسة",due:"تذكير بموعد استحقاق الإيجار",receipt:"إيصال الدفع",dueBody:"موعد استحقاق الإيجار",balance:"المبلغ المتبقي",action:"يرجى تسوية المبلغ عبر حساب LOYABLE والتواصل مع المؤجر لمزيد من المعلومات.",receiptBody:"تم تأكيد دفعتك. يرجى الاطلاع على إيصال الدفع المرفق بصيغة PDF.",link:"الدخول إلى حسابي",receiptLink:"عرض إيصال الدفع",warning:"هذه رسالة آلية. يرجى عدم الرد عليها. للمزيد من المعلومات، يرجى التواصل مع المؤجر.",regards:"مع التحية،",team:"L’équipe NAXA"},
 "ff-CM":{hello:"Jam",m:"",mme:"",mlle:"",due:"Tintinol njoɓdi suudu",receipt:"Ɗerewol joɓdi maa",dueBody:"Njoɓdi suudu ñalngu",balance:"ko heddii",action:"Tiiɗno naat e LOYABLE, yoɓ ko heddii, jokkondir jom suudu maa ngam humpito.",receiptBody:"Njoɓdi maa tabbitinaama. Ɗerewol PDF jokkondiraama.",link:"Naatu LOYABLE",receiptLink:"Ƴeewto ɗerewol",warning:"Ɓatakuru otomatik. Tiiɗno hoto jaabo iimeel oo. Jokkondir jom suudu maa.",regards:"E teddungal,",team:"L’équipe NAXA"}
};
export function composeLoyableMail(job,{logoPng,receiptPdf,receiptFilename}={}){
 if(!job||!["due","receipt"].includes(job.kind)||typeof job.email!=="string"||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(job.email)||typeof job.name!=="string"||!job.name.trim())throw Error("INVALID_RECIPIENT");
 if(!(logoPng instanceof Uint8Array)||logoPng.length<8||![137,80,78,71,13,10,26,10].every((v,i)=>logoPng[i]===v))throw Error("NAXA_LOGO_REQUIRED");
 const t=labels[job.locale]??labels.fr,receipt=job.kind==="receipt";
 let body,link;
 if(receipt){
  if(!uuid.test(job.receipt?.lookup_id??"")||!(receiptPdf instanceof Uint8Array)||receiptPdf.length<5||String.fromCharCode(...receiptPdf.slice(0,5))!=="%PDF-"||typeof receiptFilename!=="string"||!/^LOYABLE_[A-Za-z0-9_-]+\.pdf$/.test(receiptFilename))throw Error("ARCHIVED_PDF_REQUIRED");
  body=t.receiptBody;link="https://loyable.naxa.cm/?receipt="+job.receipt.lookup_id;
 }else{
  if(!uuid.test(job.due_id??"")||!/^\d{4}-\d{2}-\d{2}$/.test(job.due_on??"")||!Number.isSafeInteger(job.balance)||job.balance<=0)throw Error("OUTSTANDING_DUE_REQUIRED");
  body=t.dueBody+" "+job.due_on+" "+t.balance+" "+job.balance+" FCFA. "+t.action;link="https://loyable.naxa.cm/?due="+job.due_id;
 }
 const salutation=[t.hello,job.civilite==="m"?t.m:job.civilite==="mme"?t.mme:job.civilite==="mlle"?t.mlle:"",job.name].filter(Boolean).join(" ")+",";
 const cta=receipt?t.receiptLink:t.link;
 const text=[salutation,body,link,t.warning,t.regards,t.team].join("\n\n");
 const html='<div lang="'+(job.locale==="ar"?"ar":job.locale==="en"?"en":job.locale==="ff-CM"?"ff":"fr")+'" dir="'+(job.locale==="ar"?"rtl":"ltr")+'" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#161616"><p>'+esc(salutation)+'</p><p>'+esc(body)+'</p><p><a style="display:inline-block;background:#ffdd00;color:#111;padding:12px 20px;text-decoration:none;border-radius:5px;font-weight:bold" href="'+esc(link)+'">'+esc(cta)+'</a></p><div style="background:#f1f1f1;color:#444;padding:12px;border-left:3px solid #ffdd00">'+esc(t.warning)+'</div><p>'+esc(t.regards)+'<br><strong>'+esc(t.team)+'</strong></p><img alt="NAXA" width="150" src="cid:naxa-official-logo" /></div>';
 const attachments=[{filename:"naxa-logo.png",contentType:"image/png",contentId:"naxa-official-logo",disposition:"inline",bytes:logoPng}];
 if(receipt)attachments.push({filename:receiptFilename,contentType:"application/pdf",disposition:"attachment",bytes:receiptPdf});
 return {from:"contact@naxa.cm",to:job.email,subject:receipt?t.receipt:t.due,text,html,attachments};
}
