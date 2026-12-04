// LOYABLE business locale data. FF and AR translations are candidates for language review.
export const locales=Object.freeze(["fr","en","ff-CM","ar"]);
export function localeSettings(locale){if(!locales.includes(locale))throw Error("UNSUPPORTED_LOCALE");return {locale,direction:locale==="ar"?"rtl":"ltr",currency:"XAF",timeZone:"Africa/Douala"};}
const content=[
  [
    "account",
    "Comment accéder à mon compte ?",
    "Utilisez votre identifiant LOYABLE. En cas de perte d'accès, demandez une récupération.",
    "How do I access my account?",
    "Use your LOYABLE ID. Request account recovery if access is lost.",
    "Hol no mi naatata e konte am?",
    "Huutoro innol LOYABLE maa. Ɗaɓɓu ballal so a waawataa naatude.",
    "كيف أدخل إلى حسابي؟",
    "استخدم معرّف LOYABLE واطلب استعادة الوصول عند الحاجة."
  ],
  [
    "rent",
    "Comment déclarer un loyer ?",
    "Déclarez le règlement avec sa preuve. Le bailleur contrôle et confirme le paiement.",
    "How do I declare rent?",
    "Submit the payment and its evidence. The landlord reviews and confirms it.",
    "Hol no mi winndirta yoɓde suudu?",
    "Neldu humpito yoɓde e seedamfaagu. Joom suudu ƴeewta yoɓde nde.",
    "كيف أصرّح بدفع الإيجار؟",
    "أرسل بيانات الدفع وإثباته، ثم يراجع المؤجر العملية ويؤكدها."
  ],
  [
    "subscription",
    "Que se passe-t-il à l'expiration ?",
    "Les fonctions de gestion et les annonces sont suspendues selon les droits. Le dossier locataire reste limité.",
    "What happens at expiry?",
    "Management and listings are suspended according to entitlements. Limited tenant dossier access remains.",
    "Hol ko waɗata so abonma gasii?",
    "Golle njiylawu e jeeyngol mbaawi dartude; jooɗiiɗo heɓata dosiye mum e keerol.",
    "ماذا يحدث عند انتهاء الاشتراك؟",
    "تتوقف وظائف الإدارة والإعلانات حسب الصلاحيات، ويبقى وصول المستأجر محدودًا."
  ],
  [
    "documents",
    "Où trouver mon reçu ?",
    "Consultez les documents de votre dossier. Un reçu est émis après confirmation.",
    "Where is my receipt?",
    "Open your dossier documents. A receipt is issued after confirmation.",
    "Hol to mi heɓata seedamfaagu am?",
    "Ƴeewto ɗerewol e dosiye maa. Ɗerewol heɓata caggal tabbitinol.",
    "أين أجد إيصال الدفع؟",
    "افتح مستندات ملفك. يصدر الإيصال بعد تأكيد الدفع."
  ],
  [
    "maintenance",
    "Comment signaler une panne ?",
    "Ouvrez le centre de maintenance de votre logement et décrivez le problème.",
    "How do I report a fault?",
    "Open your unit's maintenance centre and describe the issue.",
    "Hol no mi humpitorta caɗeele?",
    "Uddit nokkuure moƴƴitugol suudu maa, hollu caɗeele.",
    "كيف أبلغ عن عطل؟",
    "افتح مركز صيانة وحدتك واشرح المشكلة."
  ],
  [
    "camera",
    "Mon équipement est-il compatible ?",
    "Vérifiez que votre caméra et les fonctions souhaitées sont compatibles. Une caméra hors ligne ne peut pas diffuser d’images.",
    "Is my equipment compatible?",
    "Check that your camera supports the features you need. An offline camera cannot show live video.",
    "Kaɓirgol am ena yahda?",
    "Ƴeewto kamera e baawɗe mum. Kamera nde seŋaaki waawataa hollude.",
    "هل جهازي متوافق؟",
    "تحقق من توافق الكاميرا مع الوظائف المطلوبة. الكاميرا غير المتصلة لا تبث."
  ],
  [
    "technical",
    "Comment joindre le support ?",
    "Créez une demande dans Assistance. Suivez son état et les réponses de l'agent.",
    "How do I contact support?",
    "Create a request in Support and follow its status and agent replies.",
    "Hol no mi jokkondirta e ballal?",
    "Sos ɗaɓɓitannde e ballal, rewindo jaabawol.",
    "كيف أتواصل مع الدعم؟",
    "أنشئ طلبًا في قسم الدعم وتابع حالته وردود الموظف."
  ]
];
export function faqFor(locale,query=""){const index=locales.indexOf(locale);if(index<0)throw Error("UNSUPPORTED_LOCALE");const q=String(query).normalize("NFKC").toLocaleLowerCase(locale).trim();return content.map(row=>({id:row[0],question:row[1+index*2],answer:row[2+index*2]})).filter(x=>!q||(x.question+" "+x.answer).normalize("NFKC").toLocaleLowerCase(locale).includes(q));}
export function formatMoney(amount,locale){localeSettings(locale);if(!Number.isSafeInteger(amount))throw Error("INVALID_AMOUNT");return new Intl.NumberFormat(locale,{style:"currency",currency:"XAF",maximumFractionDigits:0}).format(amount);}

const notificationTitles={
  "rent.due": [
    "Échéance de loyer",
    "Rent due",
    "Ñalngu yoɓde suudu",
    "موعد استحقاق الإيجار"
  ],
  "rent.overdue": [
    "Loyer en retard",
    "Overdue rent",
    "Yoɓde suudu ɓooynde",
    "إيجار متأخر"
  ],
  "rent.declared": [
    "Paiement déclaré",
    "Payment declared",
    "Yoɓde humpitaande",
    "تم التصريح بالدفع"
  ],
  "rent.confirmed": [
    "Paiement confirmé",
    "Payment confirmed",
    "Yoɓde tabbitinaande",
    "تم تأكيد الدفع"
  ],
  "rent.rejected": [
    "Déclaration rejetée",
    "Declaration rejected",
    "Humpito salaango",
    "تم رفض التصريح"
  ],
  "rent.receipt_available": [
    "Reçu disponible",
    "Receipt available",
    "Seedamfaagu ena heɓoo",
    "إيصال الدفع متاح"
  ],
  "rent.discharge_available": [
    "Quittance disponible",
    "Rent discharge available",
    "Ɗerewol yoɓde ena heɓoo",
    "مخالصة الإيجار متاحة"
  ],
  "rent.reminder_published": [
    "Rappel de loyer",
    "Rent reminder",
    "Ciiftinol yoɓde suudu",
    "تذكير بالإيجار"
  ],
  "mail.accepted": [
    "Courriel accepté par le fournisseur",
    "Email accepted by provider",
    "Ɓatakuru jaɓaangu",
    "تم قبول البريد من مزود الخدمة"
  ],
  "mail.failed": [
    "Envoi de courriel à vérifier",
    "Email delivery needs review",
    "Ƴeewto neldol ɓatakuru",
    "إرسال البريد يحتاج إلى مراجعة"
  ],
  "lease.requested": [
    "Demande relative au bail",
    "Lease request",
    "Ɗaɓɓitannde dow sarɗi suudu",
    "طلب متعلق بعقد الإيجار"
  ],
  "lease.decided": [
    "Décision concernant le bail",
    "Lease decision",
    "Ñaawoore dow sarɗi",
    "قرار بشأن عقد الإيجار"
  ],
  "lease.expiring": [
    "Échéance du bail",
    "Lease expiry",
    "Gasirde sarɗi suudu",
    "انتهاء عقد الإيجار"
  ],
  "lease.changed": [
    "Bail mis à jour",
    "Lease updated",
    "Sarɗi hesɗitinaandi",
    "تم تحديث عقد الإيجار"
  ],
  "lease.contract_available": [
    "Contrat disponible",
    "Contract available",
    "Sarɗi ena heɓoo",
    "العقد متاح"
  ],
  "deposit.changed": [
    "Caution mise à jour",
    "Deposit updated",
    "Ko reenaama hesɗitinaama",
    "تم تحديث مبلغ الضمان"
  ],
  "advance.changed": [
    "Avance mise à jour",
    "Advance updated",
    "Yoɓde yeeso hesɗitinaande",
    "تم تحديث الدفعة المقدمة"
  ],
  "charge.rebilled": [
    "Charge refacturée",
    "Charge allocated",
    "Njoɓdi hesɗitinaandi",
    "تم تخصيص رسوم إضافية"
  ],
  "maintenance.created": [
    "Nouveau signalement",
    "New maintenance request",
    "Ɗaɓɓitannde moƴƴitugol hesere",
    "طلب صيانة جديد"
  ],
  "maintenance.assigned": [
    "Intervention affectée",
    "Work assigned",
    "Golle hokkaaɗe",
    "تم تعيين مهمة الصيانة"
  ],
  "maintenance.updated": [
    "Intervention mise à jour",
    "Maintenance updated",
    "Golle hesɗitinaaɗe",
    "تم تحديث مهمة الصيانة"
  ],
  "maintenance.quote_review": [
    "Devis à examiner",
    "Quote to review",
    "Ƴeewto limgal njoɓdi",
    "عرض سعر للمراجعة"
  ],
  "mission.remote_status": [
    "État de mission actualisé",
    "Mission status updated",
    "Ngonka golle hesɗitinaama",
    "تم تحديث حالة المهمة"
  ],
  "message.received": [
    "Nouveau message",
    "New message",
    "Ɓatakuru hesere",
    "رسالة جديدة"
  ],
  "subscription.expiring": [
    "Abonnement bientôt expiré",
    "Subscription expiring",
    "Abonma ena waawi gasude",
    "الاشتراك على وشك الانتهاء"
  ],
  "subscription.changed": [
    "Abonnement mis à jour",
    "Subscription updated",
    "Abonma hesɗitinaama",
    "تم تحديث الاشتراك"
  ],
  "listing.changed": [
    "Annonce mise à jour",
    "Listing updated",
    "Jeeyngol hesɗitinaangol",
    "تم تحديث الإعلان"
  ],
  "publication.review": [
    "Publication à examiner",
    "Publication to review",
    "Ƴeewto jeeyngol",
    "إعلان للمراجعة"
  ],
  "referral.changed": [
    "Parrainage mis à jour",
    "Referral updated",
    "Jokkondiral hesɗitinaangol",
    "تم تحديث الإحالة"
  ],
  "account.security": [
    "Sécurité du compte",
    "Account security",
    "Kisal konte",
    "أمان الحساب"
  ],
  "tenant.membership": [
    "Rattachement locataire",
    "Tenant membership",
    "Jokkondiral jooɗiiɗo",
    "ارتباط المستأجر"
  ],
  "associate.changed": [
    "Participation ou versement actualisé",
    "Share or payment updated",
    "Geɓal walla yoɓde hesɗitinaande",
    "تم تحديث الحصة أو الدفعة"
  ],
  "supervision.assigned": [
    "Nouvelle tâche affectée",
    "New task assigned",
    "Golle kese hokkaaɗe",
    "تم تعيين مهمة جديدة"
  ],
  "camera.health": [
    "État de caméra modifié",
    "Camera status changed",
    "Ngonka kamera wayliima",
    "تغيّرت حالة الكاميرا"
  ],
  "camera.alert": [
    "Alerte de sécurité",
    "Security alert",
    "Tintinol kisal",
    "تنبيه أمني"
  ],
  "camera.access": [
    "Droit vidéo modifié",
    "Video access changed",
    "Yamiroore kamera wayliima",
    "تم تعديل صلاحية الفيديو"
  ],
  "support.created": [
    "Nouvelle demande d'assistance",
    "New support request",
    "Ɗaɓɓitannde ballal hesere",
    "طلب دعم جديد"
  ],
  "support.reply": [
    "Réponse du support",
    "Support reply",
    "Jaabawol ballal",
    "رد من الدعم"
  ],
  "support.status": [
    "Demande d'assistance actualisée",
    "Support request updated",
    "Ɗaɓɓitannde ballal hesɗitinaande",
    "تم تحديث طلب الدعم"
  ],
  "backup.failed": [
    "Sauvegarde à vérifier",
    "Backup needs review",
    "Ƴeewto danndugol",
    "النسخ الاحتياطي يحتاج إلى مراجعة"
  ]
};
export function notificationTitle(kind,locale){const index=locales.indexOf(locale);if(index<0||!Object.hasOwn(notificationTitles,kind))throw Error("UNKNOWN_NOTIFICATION_OR_LOCALE");return notificationTitles[kind][index];}
export function genericPush(locale){const i=locales.indexOf(locale);if(i<0)throw Error("UNSUPPORTED_LOCALE");return ["Une nouvelle information vous attend dans LOYABLE.","New information is available in LOYABLE.","Humpito keso ena woodi e LOYABLE.","تتوفر معلومات جديدة في LOYABLE."][i];}
