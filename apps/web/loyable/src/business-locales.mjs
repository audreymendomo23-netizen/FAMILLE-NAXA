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
    "Le modèle, le firmware et chaque capacité doivent être vérifiés. Une caméra hors ligne ne diffuse pas.",
    "Is my equipment compatible?",
    "The model, firmware and each capability must be verified. An offline camera cannot stream.",
    "Kaɓirgol am ena yahda?",
    "Ƴeewto model, firmware e baawɗe kaɓirgol. Kamera nde seŋaaki waawataa hollude.",
    "هل جهازي متوافق؟",
    "يجب التحقق من الطراز والبرنامج الثابت وكل وظيفة. الكاميرا غير المتصلة لا تبث."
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
