import React,{useEffect,useState} from 'react';
const words={
 fr:['Votre espace professionnel','Connectez-vous à votre espace interne.','Identifiant','Mot de passe','Se connecter','Connexion…','Afficher le mot de passe','Masquer le mot de passe','Accès professionnel sécurisé','Langue','Thème','Votre espace de travail NAXA.','Protégez vos identifiants professionnels.','Vérification de sécurité','Configurer Google Authenticator','Authentificateur','Code de sécurité','Vérifier','Annuler et se déconnecter','Configuration du service requise','Aucun accès ouvert.','Accès refusé ou service indisponible.','Ajoutez un compte My NAXA (NAXA CONTROL dans votre authentificateur). Utilisez cette clé TOTP confidentielle et saisissez le code de six chiffres.'],
 en:['Your professional workspace','Sign in to your internal workspace.','ID','Password','Sign in','Signing in…','Show password','Hide password','Secure professional access','Language','Theme','Your NAXA workspace.','Keep your professional credentials safe.','Security verification','Set up Google Authenticator','Authenticator','Security code','Verify','Cancel and sign out','Service configuration required','No access is open.','Access denied or service unavailable.','Add a My NAXA account (NAXA CONTROL in your authenticator). Use this confidential TOTP key and enter the six-digit code.'],
 'ff-CM':['Nokku golle maa','Naatu e nokku golle maa.','Innol','Finnde','Naatu','Naatude…','Hollu finnde','Suuɗu finnde','Naatirgal golle koolniingal','Ɗemngal','No mbaydi','Nokku golle maa NAXA.','Reenu finnde maa.','Ƴeewtagol kisal','Heɓtinir Google Authenticator','Ƴeewtirgal','Kod kisal','Ƴeewto','Haaytu, yaltu','Feewnitorde carwol ina sokli','Naatirgal alaa.','Naatirgal salaama walla carwol alaa.','Ɓeydu konte My NAXA (NAXA CONTROL) e ƴeewtirgal maa. Huutoro kelal TOTP suturo ngal, naatnu kod limoore jeegom.'],
 ar:['مساحة عملك المهنية','سجّل الدخول إلى مساحة العمل الداخلية.','معرّف المستخدم','كلمة المرور','تسجيل الدخول','جارٍ تسجيل الدخول…','إظهار كلمة المرور','إخفاء كلمة المرور','دخول مهني آمن','اللغة','المظهر','مساحة عملك في NAXA.','حافظ على سرية بيانات الدخول المهنية.','التحقق الأمني','إعداد Google Authenticator','تطبيق المصادقة','رمز الأمان','تحقق','إلغاء وتسجيل الخروج','يلزم إعداد الخدمة','لا يوجد دخول متاح.','تم رفض الدخول أو الخدمة غير متاحة.','أضف حساب My NAXA (NAXA CONTROL في تطبيق المصادقة). استخدم مفتاح TOTP السري وأدخل الرمز المكون من ستة أرقام.']
} as const;
const entryTips={
 fr:['Votre espace de travail NAXA.','Une équipe, une vision commune.','Avançons ensemble, chaque jour.','L’excellence commence par la rigueur.','La confiance se construit par nos actions.','Chaque contribution compte.','La collaboration fait notre force.','Votre engagement fait la différence.','Protégez vos identifiants professionnels.','Ne partagez jamais votre code de sécurité.','Déconnectez-vous après utilisation.','Signalez toute activité inhabituelle.','Utilisez uniquement votre accès personnel.','La confidentialité est notre responsabilité.','La qualité de service est notre priorité.','Grandissons ensemble avec NAXA.'],
 en:['Your NAXA workspace.','One team, one shared vision.','Moving forward together, every day.','Excellence begins with discipline.','Trust is built through our actions.','Every contribution matters.','Collaboration is our strength.','Your commitment makes a difference.','Keep your professional credentials safe.','Never share your security code.','Sign out after use.','Report any unusual activity.','Use only your personal account.','Confidentiality is our responsibility.','Service quality is our priority.','Grow together with NAXA.'],
 'ff-CM':['Nokku golle maa NAXA.','Fedde wootere, anniya gooto.','En njahda yeeso kala ñalawma.','Moƴƴugol golle fuɗɗata e ɗowtanaare.','Hoolaare mahata e golle men.','Kala ballal ina waɗi maana.','Gollondiral woni semmbe men.','Tiinaare maa ina waɗa ceertuɗum.','Reenu finnde maa.','Hoto hokku goɗɗo kod kisal maa.','Yaltu caggal kuutorgol.','Tintin kala huunde nde anndaa.','Huutoro konte maa tan.','Suturo woni ɗowtanaare men.','Moƴƴugol carwol woni ko adii.','En mawnodira e NAXA.'],
 ar:['مساحة عملك في NAXA.','فريق واحد ورؤية مشتركة.','نتقدم معًا كل يوم.','التميز يبدأ بالانضباط.','نبني الثقة من خلال أعمالنا.','لكل مساهمة قيمة.','التعاون مصدر قوتنا.','التزامك يصنع الفرق.','حافظ على سرية بيانات الدخول المهنية.','لا تشارك رمز الأمان أبدًا.','سجّل الخروج بعد الاستخدام.','أبلغ عن أي نشاط غير معتاد.','استخدم حسابك الشخصي فقط.','السرية مسؤوليتنا.','جودة الخدمة أولويتنا.','ننمو معًا مع NAXA.']
} as const;
// Non-repeating random draw. Exhaust the phrase deck before reusing a phrase.
const chooseOther=(n:number,previous:number)=>{const draw=Math.floor(Math.random()*(n-1));return draw>=previous?draw+1:draw};
const makeTip=(prev:{index:number,slot:number,remaining:number[]}|null,n:number)=>{
 const available=prev?.remaining.length?[...prev.remaining]:Array.from({length:n},(_,i)=>i).filter(i=>i!==prev?.index);
 const index=available.splice(Math.floor(Math.random()*available.length),1)[0];
 // At narrow widths, slot parity also alternates physical alignment.
 const slot=prev?chooseOther(3,Math.floor(prev.slot/2))*2+(1-prev.slot%2):Math.floor(Math.random()*6);
 return {index,slot,remaining:available};
};
function EntryTips({locale}:{locale:keyof typeof entryTips}){
 const phrases=entryTips[locale];
 const [tip,T]=useState(()=>makeTip(null,phrases.length));
 useEffect(()=>{
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer:ReturnType<typeof setInterval>|undefined;
  const sync=()=>{clearInterval(timer);if(!motion.matches&&!document.hidden)timer=setInterval(()=>T(prev=>makeTip(prev,phrases.length)),6000)};
  sync();motion.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
  return()=>{clearInterval(timer);motion.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync)};
 },[phrases.length]);
 return <div className="my-tip-zone" data-slot={tip.slot} data-side={tip.slot%2===0?'left':'right'} data-position={['start','center','end'][Math.floor(tip.slot/2)]}>
  <div className="my-tip-stack">{phrases.map((text,i)=><p key={i} className={i===tip.index?'my-tip my-tip-current':'my-tip my-tip-hidden'} aria-hidden={i!==tip.index}>{text}</p>)}</div>
 </div>
}
function Icon({kind}:{kind:'user'|'lock'|'eye'|'eye-off'|'sun'|'moon'|'shield'|'globe'}){return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{kind==='user'?<><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2"/></>:kind==='lock'?<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></>:kind==='eye'||kind==='eye-off'?<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{kind==='eye-off'&&<path d="m3 3 18 18"/>}</>:kind==='moon'?<path d="M20.5 15.5A9 9 0 0 1 8.5 3.5a9 9 0 1 0 12 12Z"/>:kind==='sun'?<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></>:kind==='globe'?<><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/></>:<><path d="M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="m8 12 3 3 5-6"/></>}</svg>}
const enrollmentWords={
 fr:['Option 1 — Saisie manuelle','Dans votre authentificateur, choisissez une clé de configuration basée sur l’heure.','Option 2 — Scanner le QR code','Depuis un autre appareil, ouvrez votre authentificateur, ajoutez un compte et scannez ce QR code.','QR code confidentiel de configuration My NAXA','QR code indisponible. Utilisez la clé manuelle.','Ne partagez ni la clé ni le QR code. Saisissez ensuite le code à six chiffres généré par votre authentificateur.'],
 en:['Option 1 — Manual entry','In your authenticator, choose a time-based setup key.','Option 2 — Scan the QR code','On another device, open your authenticator, add an account and scan this QR code.','Confidential My NAXA setup QR code','QR code unavailable. Use the manual key.','Do not share the key or QR code. Then enter the six-digit code from your authenticator.'],
 'ff-CM':['1 — Naatnu kelal','Suɓo kelal ƴeewtirgal tugngal e sahaa.','2 — Ƴeewto QR code','Huutoro ƴeewtirgal e kaɓirgal goɗngal ngam ƴeewtagol QR code.','QR code suturo My NAXA','QR code heɓaaka. Huutoro kelal.','Hoto hokku kelal walla QR code. Naatnu kod limoore jeegom.'],
 ar:['الخيار 1 — الإدخال اليدوي','اختر مفتاح إعداد يعتمد على الوقت في تطبيق المصادقة.','الخيار 2 — مسح رمز QR','على جهاز آخر افتح تطبيق المصادقة وأضف حسابًا وامسح الرمز.','رمز QR سري لإعداد My NAXA','رمز QR غير متاح. استخدم المفتاح اليدوي.','لا تشارك المفتاح أو رمز QR. أدخل بعد ذلك الرمز المكون من ستة أرقام من تطبيق المصادقة.']
} as const;
const mfaHelp={
 fr:['Nom du nouveau compte dans Google Authenticator :','Utilisez uniquement ce nouveau compte. Ne reprenez pas le code d’une ancienne inscription. Activez la date et l’heure automatiques de votre téléphone.','Code de sécurité incorrect ou expiré. Vérifiez le compte sélectionné et l’heure du téléphone, puis saisissez un nouveau code.','Trop de tentatives. Attendez avant de réessayer.'],
 en:['Name of the new account in Google Authenticator:','Use only this new account. Do not use a code from an old enrollment. Enable automatic date and time on your phone.','Incorrect or expired security code. Check the account and phone clock, then enter a fresh code.','Too many attempts. Wait before trying again.'],
 'ff-CM':['Innde konte keso e Google Authenticator :','Huutoro konte keso oo tan. Huutoro sahaa e ñalngu otomatik e telefon maa.','Kod kisal moƴƴaani walla sahaa mum timmii. Ƴeewto konte e sahaa telefon maa, naatnu kod keso.','Etagol ɓurti. Sabbo hade eto goɗngol.'],
 ar:['اسم الحساب الجديد في Google Authenticator:','استخدم هذا الحساب الجديد فقط. لا تستخدم رمز تسجيل سابق. فعّل التاريخ والوقت التلقائيين في هاتفك.','رمز الأمان غير صحيح أو منتهي الصلاحية. تحقق من الحساب ووقت الهاتف ثم أدخل رمزًا جديدًا.','محاولات كثيرة. انتظر قبل إعادة المحاولة.']
} as const;
const diagnosticWords={
 fr:['Le code ne correspond pas à la clé affichée selon l’horloge de ce navigateur. Vérifiez le nouveau compte et la date/heure automatiques des deux appareils. Utilisez la saisie manuelle si nécessaire, sans recharger la page.','Le code correspond à la clé affichée selon l’horloge de ce navigateur, mais Supabase l’a refusé. Ne recréez pas de compte ni de facteur : signalez ce message au support.'],
 en:['The code does not match the displayed key according to this browser clock. Check the new account and automatic date/time on both devices. Use manual entry if needed without reloading the page.','The code matches the displayed key according to this browser clock, but Supabase rejected it. Do not create another account or factor: report this message to support.'],
 'ff-CM':['Kod oo yahdaani e kelal kolliraangal e sahaa navigateur. Ƴeewto konte keso e sahaa otomatik e kaɓirɗe ɗiɗi. Hoto hesɗitin hello ngo.','Kod oo yahdi e kelal kolliraangal, kono Supabase jaɓaani. Hoto sos konte keso. Tintin support.'],
 ar:['الرمز لا يطابق المفتاح المعروض وفق ساعة هذا المتصفح. تحقق من الحساب الجديد والتاريخ والوقت التلقائيين في الجهازين. استخدم الإدخال اليدوي دون تحديث الصفحة.','الرمز يطابق المفتاح المعروض وفق ساعة هذا المتصفح لكن Supabase رفضه. لا تنشئ حسابًا أو عاملًا جديدًا وأبلغ الدعم بهذه الرسالة.']
} as const;
const authenticatorSetup={
 fr:'Ouvrez Google Authenticator, appuyez sur + puis sur Scanner un code QR. Scannez le QR de My NAXA affiché ici. Sur le même téléphone, choisissez Saisir une clé de configuration, reprenez exactement le nom affiché et la clé manuelle, puis sélectionnez Basée sur l’heure. Utilisez uniquement le nouveau compte, sans actualiser cette page. Le code à six chiffres change toutes les 30 secondes.',
 en:'Open Google Authenticator, tap +, then Scan a QR code. Scan the My NAXA QR shown here. On the same phone, choose Enter a setup key, enter the exact account name and manual key shown, and select Time based. Use only the newly added account without refreshing this page. The six-digit code changes every 30 seconds.',
 'ff-CM':'Uddit Google Authenticator, ñoƴƴu +, suɓo Scanner un code QR. Ƴeewto QR My NAXA ngoo. E telefon gooto, suɓo Saisir une clé de configuration, naatnu innde konte e kelal kolliraaɗe, suɓo Basée sur l’heure. Huutoro konte keso ngoo tan, hoto hesɗitin hello ngo. Kod limoore jeegom waylata kala 30 sekon.',
 ar:'افتح Google Authenticator واضغط + ثم مسح رمز QR. امسح رمز My NAXA الظاهر هنا. عند استخدام الهاتف نفسه اختر إدخال مفتاح إعداد، وأدخل اسم الحساب والمفتاح اليدوي كما يظهران، ثم اختر النوع المستند إلى الوقت. استخدم الحساب الجديد فقط دون تحديث الصفحة. يتغير الرمز المكون من ستة أرقام كل 30 ثانية.'
} as const;
function EnrollmentOptions({secret,qr,locale,name}:{secret:string,qr:string,locale:keyof typeof enrollmentWords,name:string}){
 const w=enrollmentWords[locale],[failed,F]=useState(false);
 return <div className="my-enrollment-options">
  <p>{mfaHelp[locale][0]} <strong dir="ltr">{name}</strong></p><p>{mfaHelp[locale][1]}</p>
  <p>{authenticatorSetup[locale]}</p>
  <details><summary>{w[0]}</summary><p>{w[1]}</p><code dir="ltr">{secret}</code></details>
  <details open><summary>{w[2]}</summary>{qr&&!failed?<><p>{w[3]}</p><img className="my-enrollment-qr" src={qr} alt={w[4]} referrerPolicy="no-referrer" onError={()=>F(true)}/></>:<p>{w[5]}</p>}</details>
  <p className="my-enrollment-warning">{w[6]}</p>
 </div>
}
const passwordWords={
 fr:['Choisissez votre mot de passe personnel','Le changement est obligatoire avant tout accès. En cas d’oubli, contactez votre administrateur.','Mot de passe provisoire','Nouveau mot de passe (12 caractères minimum)','Confirmez le nouveau mot de passe','Modifier et se reconnecter'],
 en:['Choose your personal password','You must change your password before accessing your workspace. Contact your administrator if you forget it.','Temporary password','New password (at least 12 characters)','Confirm new password','Change and sign in again'],
 'ff-CM':['Suɓo finnde maa','Waylu finnde hade naatgol. So yejjitii, jokkondir e jiiloowo maa.','Finnde temporaire','Finnde hesere (12 alkule)','Tabitin finnde hesere','Waylu tee naatu'],
 ar:['اختر كلمة مرورك الشخصية','يجب تغيير كلمة المرور قبل الدخول. اتصل بالمسؤول إذا نسيتها.','كلمة المرور المؤقتة','كلمة مرور جديدة (12 حرفًا على الأقل)','تأكيد كلمة المرور الجديدة','تغيير كلمة المرور وإعادة الدخول']
} as const;
function PasswordRotation({locale,busy,rotate,logout}:{locale:keyof typeof passwordWords,busy:boolean,rotate:(t:string,p:string)=>void,logout:()=>void}){
 const [temp,T]=useState(''),[next,N]=useState(''),[confirm,C]=useState(''),w=passwordWords[locale];
 const valid=temp.length>=12&&next.length>=12&&new TextEncoder().encode(next).length<=72&&next!==temp&&next===confirm;
 return <form onSubmit={e=>{e.preventDefault();if(!valid||busy)return;const t=temp,n=next;T('');N('');C('');rotate(t,n)}}><h1>{w[0]}</h1><p>{w[1]}</p><label>{w[2]}<input type="password" autoComplete="current-password" value={temp} onChange={e=>T(e.target.value)} required disabled={busy}/></label><label>{w[3]}<input type="password" autoComplete="new-password" value={next} onChange={e=>N(e.target.value)} minLength={12} maxLength={72} required disabled={busy}/></label><label>{w[4]}<input type="password" autoComplete="new-password" value={confirm} onChange={e=>C(e.target.value)} required disabled={busy}/></label><button className="my-submit" disabled={busy||!valid}>{w[5]}</button><button type="button" className="my-cancel" onClick={logout}>{words[locale][18]}</button></form>
}
const managedMessages={
 fr:['Compte bloqué ou mot de passe provisoire expiré. Contactez votre administrateur.','Modification non confirmée. Contactez votre administrateur avant une nouvelle tentative.','Mot de passe modifié. Reconnectez-vous avec votre mot de passe personnel.'],
 en:['Account blocked or temporary password expired. Contact your administrator.','Change not confirmed. Contact your administrator before trying again.','Password changed. Sign in again with your personal password.'],
 'ff-CM':['Konte udditii walla finnde temporaire timmii. Jokkondir e jiiloowo maa.','Waylugol tabitaaka. Jokkondir e jiiloowo maa.','Finnde waylaama. Naatu kadi e finnde maa.'],
 ar:['الحساب محظور أو انتهت صلاحية كلمة المرور المؤقتة. اتصل بالمسؤول.','لم يتم تأكيد التغيير. اتصل بالمسؤول قبل المحاولة مرة أخرى.','تم تغيير كلمة المرور. سجّل الدخول مجدداً بكلمة مرورك الشخصية.']
} as const;
const clientLoginMessages={
 CLIENT_LOGIN_CREDENTIALS:{fr:'Adresse professionnelle ou mot de passe incorrect.',en:'Incorrect work email or password.','ff-CM':'Iimeel golle walla finnde feewaani.',ar:'البريد المهني أو كلمة المرور غير صحيحة.'},
 CLIENT_LOGIN_RATE_LIMIT:{fr:'Trop de tentatives. Attendez quelques minutes avant de réessayer.',en:'Too many attempts. Wait a few minutes before trying again.','ff-CM':'Etaaji ɓurtii. Sabbo seeɗa hade ma etaade kadi.',ar:'محاولات كثيرة. انتظر بضع دقائق قبل إعادة المحاولة.'},
 CLIENT_LOGIN_PERMISSION:{fr:'Connexion réussie. Cette session ne permet pas de créer des comptes LOYABLE. Vérifiez que vous utilisez le compte professionnel habilité.',en:'Sign-in succeeded. This session cannot create LOYABLE accounts. Use the authorized work account.','ff-CM':'A naatii. Naatol ngol yamiraani sosde konte LOYABLE. Huutoro konte golle yamiraaɗe.',ar:'تم تسجيل الدخول. هذه الجلسة لا تسمح بإنشاء حسابات LOYABLE. استخدم حساب العمل المخوّل.'},
 CLIENT_LOGIN_UNAVAILABLE:{fr:'Le service de connexion est indisponible. Réessayez dans quelques instants.',en:'The sign-in service is unavailable. Try again shortly.','ff-CM':'Carwol naatgol heɓaaki. Eto kadi caggal seeɗa.',ar:'خدمة تسجيل الدخول غير متاحة. حاول مجددًا بعد قليل.'}
};
const googleWords={fr:['Se connecter avec Google','Connexion Google non confirmée. Utilisez uniquement votre identité administrateur habilitée.'],en:['Sign in with Google','Google sign-in not confirmed. Use your authorized administrator identity.'],'ff-CM':['Naatu e Google','Naatgol Google tabitinaaka. Huutoro konte jiiloowo yamiraaɗo.'],ar:['تسجيل الدخول باستخدام Google','لم يتم تأكيد الدخول باستخدام Google. استخدم هوية المسؤول المخولة فقط.']} as const;
const googleLinkWords={
 fr:['Associer mon compte Google','Première association : renseignez votre identifiant professionnel et votre mot de passe ci-dessus, puis choisissez votre compte Google.','Renseignez votre adresse professionnelle et votre mot de passe avant l’association.','La liaison Google n’est pas encore autorisée dans Supabase. Contactez l’administrateur.','Ce Google est déjà associé à un autre compte. Contactez l’administrateur pour résoudre le doublon.','Une identité Google est déjà associée. Contactez l’administrateur pour activer la connexion directe.','Un second facteur est déjà configuré : aucune association initiale ne peut le contourner.'],
 en:['Link my Google account','First link: enter your professional email and password above, then choose your Google account.','Enter your professional email and password before linking.','Google linking is not enabled in Supabase. Contact the administrator.','This Google identity is already linked elsewhere. Contact the administrator to resolve the duplicate.','A Google identity is already linked. Contact the administrator to enable direct sign-in.','A second factor is already configured: initial linking cannot bypass it.'],
 'ff-CM':['Jokku konte Google am','Winndu email e finnde golle maa, caggal ɗum suɓo konte Google maa.','Winndu email e finnde maa hade jokkgol.','Jokkgol Google yamiraaka. Jokkondir e jiiloowo.','Konte Google oo jokkaa e konte goɗɗo. Jokkondir e jiiloowo.','Konte Google jokkaama. Jokkondir e jiiloowo.','Ɓeydital kisal tabitinaama. Jokkgol fuɗɗoode waawaa diwde ɗum.'],
 ar:['ربط حسابي في Google','للربط الأول: أدخل بريدك المهني وكلمة المرور أعلاه ثم اختر حساب Google.','أدخل بريدك المهني وكلمة المرور قبل الربط.','ربط Google غير مفعّل في Supabase. اتصل بالمسؤول.','هوية Google مرتبطة بحساب آخر. اتصل بالمسؤول لحل التكرار.','تم ربط هوية Google بالفعل. اتصل بالمسؤول لتفعيل الدخول المباشر.','تم إعداد عامل تحقق ثانٍ ولا يمكن تجاوزه بالربط الأولي.']
} as const;
const deviceWords={
 fr:['Vérification sur cet appareil','Utilisez votre empreinte, Windows Hello, votre visage ou le code de déverrouillage de votre appareil.','Vérifier avec mon appareil','Utiliser un code d’authentification','Cet appareil ou navigateur ne permet pas cette vérification.','Vérification annulée. Réessayez ou utilisez un autre facteur disponible.','WebAuthn MFA n’est pas activé sur le serveur.','La vérification de l’appareil a échoué. Aucun accès n’a été accordé.','Un facteur déjà vérifié doit être utilisé.'],
 en:['Verify on this device','Use your fingerprint, Windows Hello, face or device PIN.','Verify with my device','Use an authenticator code','This browser or device does not support verification.','Verification cancelled. Retry or use another available factor.','WebAuthn MFA is not enabled on the server.','Device verification failed. No access was granted.','An existing verified factor must be used.'],
 'ff-CM':['Tabitin e masiŋ maa','Huutoro maandere junngo walla kod kisal masiŋ maa.','Tabitin e masiŋ am','Huutoro kod tabitingol','Masiŋ oo waawaa tabitingol ngol.','Tabitingol dartinaama. Eto kadi.','WebAuthn MFA hurminaaka.','Tabitingol woorii. Naatgol yamiraaka.','Huutoro ƴeewndorgal tabitinaangal.'],
 ar:['التحقق على هذا الجهاز','استخدم بصمة إصبعك أو Windows Hello أو الوجه أو رمز فتح جهازك.','التحقق بجهازي','استخدام رمز المصادقة','هذا الجهاز أو المتصفح لا يدعم التحقق.','تم إلغاء التحقق. أعد المحاولة أو استخدم عاملاً آخر متاحاً.','لم يتم تفعيل WebAuthn MFA على الخادم.','فشل التحقق من الجهاز ولم يتم منح الوصول.','يجب استخدام عامل التحقق المسجل مسبقاً.']
} as const;
export function EntryScreen(p:any){
 const [locale,L]=useState<keyof typeof words>('fr'),[dark,D]=useState(()=>window.matchMedia('(prefers-color-scheme: dark)').matches),[show,V]=useState(false);
 const w=words[locale];
 useEffect(()=>{V(false)},[p.stage]);
 return <main className="my-entry" data-theme={dark?'dark':'light'} lang={locale} dir={locale==='ar'?'rtl':'ltr'} aria-label="My NAXA">
  <img className="my-background" src="./naxa-official.png" alt="" fetchPriority="high" decoding="async"/>
  <div className="my-entry-top"><label><Icon kind="globe"/><select aria-label={w[9]} value={locale} onChange={e=>L(e.target.value as keyof typeof words)}><option value="fr">Français</option><option value="en">English</option><option value="ff-CM">Fulfulde</option><option value="ar">العربية</option></select></label><button type="button" aria-label={w[10]} aria-pressed={dark} onClick={()=>D(x=>!x)}><Icon kind={dark?'sun':'moon'}/></button></div>
  <div className="my-entry-center">
   {p.stage==='login'&&p.available&&<EntryTips key={locale} locale={locale}/>}
   <section className="my-entry-panel" aria-label="My NAXA">
    <img className="my-entry-logo" src="./my-naxa-logo.svg" alt="My NAXA"/>
    <span className="my-rule" aria-hidden="true"/>
    {!p.available?<><h1>{w[19]}</h1><p>{w[20]}</p></>:p.stage==='login'?<>
      <h1>{w[0]}</h1><p className="my-subtitle">{w[1]}</p>
      <form onSubmit={e=>{V(false);p.login(e)}}>
       <label>{w[2]}<span className="my-field"><Icon kind="user"/><input type="email" value={p.email} onChange={e=>p.setEmail(e.target.value)} autoComplete="username" required/></span></label>
       <div className="my-password-row"><label htmlFor="my-password">{w[3]}</label><span className="my-field my-password"><Icon kind="lock"/><input id="my-password" type={show?'text':'password'} value={p.password} onChange={e=>p.setPassword(e.target.value)} autoComplete="current-password" required/><button type="button" className="my-password-toggle" aria-label={show?w[7]:w[6]} aria-pressed={show} onClick={()=>V(x=>!x)}><Icon kind={show?'eye-off':'eye'}/></button></span></div>
       <button className="my-submit my-login-submit" disabled={p.busy}>{p.busy?w[5]:w[4]}</button>
      </form>{p.googleEnabled&&<div className="my-google-section"><div className="my-login-divider"><span>{({fr:'ou',en:'or','ff-CM':'walla',ar:'أو'})[locale]}</span></div><button type="button" className="my-google-button" disabled={p.busy} onClick={p.googleLogin}><svg aria-hidden="true" focusable="false" viewBox="0 0 48 48" className="my-google-icon"><path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.66-.35-3.92H24v7.42h11.02c-.47 2.53-1.9 4.67-4.05 6.1v5.08h6.56c3.84-3.53 6.08-8.72 6.08-14.68z"/><path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.96l-6.56-5.08c-1.83 1.23-4.17 1.96-6.95 1.96-5.32 0-9.83-3.59-11.44-8.41H5.8v5.24C9.17 39.43 16.05 44 24 44z"/><path fill="#FBBC05" d="M12.56 27.51a12 12 0 0 1 0-7.02v-5.24H5.8a20 20 0 0 0 0 17.5z"/><path fill="#EA4335" d="M24 12.08c3 0 5.69 1.03 7.81 3.05l5.86-5.86C34.12 5.96 29.51 4 24 4 16.05 4 9.17 8.57 5.8 15.25l6.76 5.24C14.17 15.67 18.68 12.08 24 12.08z"/></svg><span>{p.googleDirect?googleWords[locale][0]:googleLinkWords[locale][0]}</span></button>{!p.googleDirect&&<p className="my-security">{googleLinkWords[locale][1]}</p>}</div>}<p className="my-security"><Icon kind="shield"/>{w[8]}</p>
    </>:p.stage==='password'?<PasswordRotation locale={locale} busy={p.busy} rotate={p.rotate} logout={p.logout}/>:<form onSubmit={p.verify}>
      <h1>{p.device?deviceWords[locale][0]:p.enrollmentSecret?w[14]:w[13]}</h1>
      {p.device&&<><p>{deviceWords[locale][1]}</p><button type="button" className="my-submit my-login-submit" disabled={p.busy} onClick={p.verifyDevice}>{deviceWords[locale][2]}</button>{!p.deviceExisting&&!p.factors.length&&<button type="button" className="my-cancel" disabled={p.busy} onClick={p.chooseTotp}>{deviceWords[locale][3]}</button>}</>}
      {p.factors.length>0&&<>
      {p.enrollmentSecret&&<EnrollmentOptions key={p.factor} secret={p.enrollmentSecret} qr={p.enrollmentQr} locale={locale} name={p.factors.find((f:any)=>f.id===p.factor)?.name??'My NAXA'}/>}
      <label>{w[15]}<select value={p.factor} onChange={e=>p.setFactor(e.target.value)}>{p.factors.map((f:any)=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <label>{w[16]}<input inputMode="numeric" autoComplete="off" dir="ltr" maxLength={6} value={p.code} onChange={e=>p.setCode(e.target.value.replace(/\D/g,'').slice(0,6))} required/></label>
      <button className="my-submit" disabled={p.busy||p.code.length!==6}>{w[17]}</button></>}<button type="button" className="my-cancel" onClick={p.logout}>{w[18]}</button>
    </form>}
    {p.msg&&<p role="status" className="my-message">{clientLoginMessages[p.msg as keyof typeof clientLoginMessages]?.[locale]??(p.msg==='DEVICE_UNAVAILABLE'?deviceWords[locale][4]:p.msg==='DEVICE_CANCELLED'?deviceWords[locale][5]:p.msg==='DEVICE_DISABLED'?deviceWords[locale][6]:['DEVICE_FAILED','DEVICE_ORIGIN'].includes(p.msg)?deviceWords[locale][7]:p.msg==='DEVICE_EXISTING_FACTOR'?deviceWords[locale][8]:p.msg==='GOOGLE_LINK_CREDENTIALS'?googleLinkWords[locale][2]:p.msg==='GOOGLE_LINK_DISABLED'?googleLinkWords[locale][3]:p.msg==='GOOGLE_IDENTITY_COLLISION'?googleLinkWords[locale][4]:p.msg==='GOOGLE_ALREADY_LINKED'?googleLinkWords[locale][5]:p.msg==='GOOGLE_LINK_MFA_REQUIRED'?googleLinkWords[locale][6]:p.msg==='GOOGLE_ACCESS_DENIED'?googleWords[locale][1]:p.msg==='MANAGED_PASSWORD_BLOCKED'?managedMessages[locale][0]:p.msg==='MANAGED_PASSWORD_FAILED'?managedMessages[locale][1]:p.msg==='MANAGED_PASSWORD_CHANGED'?managedMessages[locale][2]:p.msg==='MFA_LOCAL_MATCH'?diagnosticWords[locale][1]:p.msg==='MFA_LOCAL_MISMATCH'?diagnosticWords[locale][0]:p.msg==='MFA_CODE_INVALID'?mfaHelp[locale][2]:p.msg==='MFA_RATE_LIMIT'?mfaHelp[locale][3]:p.msg==='Accès refusé ou service indisponible.'?w[21]:p.msg)}</p>}
   </section>
  </div>
  <footer className="my-entry-footer"><img src="./my-naxa-logo.svg" alt="My NAXA"/><span>Copyright © 2026 NAXA, All rights reserved</span><img src="./naxa-official.png" alt="NAXA"/></footer>
 </main>
}
