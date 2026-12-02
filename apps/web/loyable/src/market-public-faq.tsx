import React,{useState} from "react";
type Locale="fr"|"en"|"ar"|"ff-CM";
// Public marketplace questions, separate from the authenticated account FAQ.
// Fulfulde wording is a candidate for native-speaker review.
const copy:Record<Locale,{heading:string;intro:string;search:string;empty:string;items:[string,string][]}>={
fr:{heading:"Questions fréquentes",intro:"Retrouvez les réponses utiles pour rechercher un logement et contacter un bailleur.",search:"Rechercher une question",empty:"Aucune question correspondante.",items:[
["La recherche de logement est-elle gratuite ?","Oui. La recherche et la consultation des annonces sur le Marketplace LOYABLE sont gratuites."],
["Comment trouver un logement selon mon budget ?","Indiquez la ville, le quartier, le type de logement, le loyer maximal et, si nécessaire, la caution maximale dans les champs de recherche."],
["Comment contacter un bailleur ?","Ouvrez une annonce et utilisez les coordonnées de contact disponibles sur sa fiche pour échanger directement avec le bailleur."],
["Dois-je visiter le logement avant de payer ?","Oui. Visitez toujours le logement et vérifiez l’identité de votre interlocuteur avant tout paiement ou engagement."],
["Comment connaître la caution et les autres frais ?","Consultez les informations de l’annonce et demandez au bailleur de préciser la caution, les avances et les autres frais avant de vous engager."],
["Puis-je proposer un autre montant de loyer ?","Lorsque l’option de proposition est disponible sur l’annonce, renseignez votre offre. Le bailleur décide de l’accepter ou de la refuser."],
["Que faire si une annonce paraît suspecte ?","Ne versez aucun paiement. Conservez la référence de l’annonce et contactez le support NAXA sans communiquer de données sensibles."],
["Comment protéger mes informations ?","Ne communiquez jamais vos codes PIN, mots de passe ou codes de validation. Vérifiez le logement et les conditions proposées."],
["Quel est le rôle de LOYABLE ?","LOYABLE facilite la recherche et la mise en relation. Les conditions de location et les engagements sont convenus avec le bailleur."]]},
en:{heading:"Frequently asked questions",intro:"Find useful answers about searching for a property and contacting a landlord.",search:"Search questions",empty:"No matching questions.",items:[
["Is searching for a property free?","Yes. Searching and viewing listings on the LOYABLE Marketplace is free."],
["How do I find a property within my budget?","Enter the city, neighbourhood, property type, maximum rent and, if needed, maximum deposit in the search fields."],
["How do I contact a landlord?","Open a listing and use the contact details available on its page to speak directly with the landlord."],
["Should I visit before paying?","Always visit the property and verify the identity of the person you are dealing with before paying or committing."],
["How do I check the deposit and other costs?","Read the listing and ask the landlord to clarify the deposit, advance rent and any other charges before committing."],
["Can I propose a different rent?","If the listing offers the proposal option, enter your offer. The landlord decides whether to accept or decline it."],
["What if a listing looks suspicious?","Do not pay. Keep the listing reference and contact NAXA support without sharing sensitive data."],
["How do I protect my information?","Never share PINs, passwords or verification codes. Check the property and proposed terms."],
["What does LOYABLE do?","LOYABLE facilitates searches and connections. Rental terms and commitments are agreed with the landlord."]]},
ar:{heading:"الأسئلة الشائعة",intro:"إجابات تساعدك على البحث عن مسكن والتواصل مع المؤجر.",search:"ابحث عن سؤال",empty:"لا توجد أسئلة مطابقة.",items:[
["هل البحث عن مسكن مجاني؟","نعم، البحث والاطلاع على الإعلانات في سوق LOYABLE مجانيان."],
["كيف أجد مسكنًا يناسب ميزانيتي؟","حدد المدينة والحي ونوع المسكن والحد الأقصى للإيجار ومبلغ الضمان عند الحاجة."],
["كيف أتواصل مع المؤجر؟","افتح الإعلان واستخدم بيانات الاتصال المتاحة للتواصل مباشرة مع المؤجر."],
["هل يجب زيارة المسكن قبل الدفع؟","نعم، عاين المسكن وتحقق من هوية الطرف الآخر قبل الدفع أو الالتزام."],
["كيف أعرف مبلغ الضمان والرسوم؟","راجع الإعلان واطلب من المؤجر توضيح الضمان والدفعات المقدمة والرسوم الأخرى قبل الالتزام."],
["هل يمكنني اقتراح إيجار مختلف؟","إذا كان خيار تقديم عرض متاحًا في الإعلان، أدخل عرضك. ويقرر المؤجر قبوله أو رفضه."],
["ماذا أفعل إذا بدا الإعلان مشبوهًا؟","لا تدفع. احتفظ بمرجع الإعلان وتواصل مع دعم NAXA دون مشاركة بيانات حساسة."],
["كيف أحمي معلوماتي؟","لا تشارك كلمات المرور أو رموز التحقق أو الأرقام السرية. تحقق من المسكن والشروط."],
["ما دور LOYABLE؟","يسهل LOYABLE البحث والتواصل. يتم الاتفاق على شروط الإيجار والالتزامات مع المؤجر."]]},
"ff-CM":{heading:"Ɗaɓɓitanɗe",intro:"Jaabawuuji ngam yiilaw suudu e jokkondiral e joom suudu.",search:"Yiylo naamnal",empty:"Alaa naamnal nanndungal.",items:[
["Yiilaw suudu ko meere?","Eey. Yiilaw e ƴeewtagol feññingol e LOYABLE ko meere."],
["Hol no mi yiylirta suudu e ceede am?","Winndu saare, nokku, noone suudu, ceede huurgo e ceede reentugol."],
["Hol no mi jokkondirta e joom suudu?","Uddit feññingol, huutoro humpito jokkondiral gonɗo e ɗum."],
["Mi yilloto suudu hade yoɓde?","Eey. Yillo suudu, ƴeewto innde joom suudu hade yoɓde."],
["Hol no mi anndirta ceede reentugol?","Ƴeewto feññingol, naamno joom suudu ceede reentugol e ceede arande."],
["Mi waawi waɗde cuɓol ceede huurgo?","So cuɓol ena woodi e feññingol, neldu cuɓol maa. Joom suudu jaɓata walla sala."],
["Hol ko mi waɗata so feññingol hoolnaaki?","Hoto yoɓu. Reenu limgal feññingol, jokkondir e ballal NAXA."],
["Hol no mi reenata keɓe am?","Hoto hollu PIN, kelme suuɗiiɗe walla kod tabbitinol. Ƴeewto suudu e sarɗi."],
["Hol ko LOYABLE waɗata?","LOYABLE newnina yiilaw e jokkondiral. Sarɗi huurgo ko hakkunde maa e joom suudu."]]}}
;
export function MarketPublicFaq({locale}:{locale:Locale}){
 const [query,setQuery]=useState("");const t=copy[locale];const q=query.trim().normalize("NFKC").toLocaleLowerCase(locale);const items=t.items.filter(([a,b])=>(a+" "+b).normalize("NFKC").toLocaleLowerCase(locale).includes(q));
 return <section className="market-public-faq" aria-labelledby="market-faq-title"><header className="market-faq-intro"><h1 id="market-faq-title">{t.heading}</h1><p>{t.intro}</p></header><label className="market-faq-search">{t.search}<input type="search" value={query} maxLength={120} onChange={e=>setQuery(e.target.value)}/></label><div className="market-faq-list">{items.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}{!items.length&&<p role="status">{t.empty}</p>}</div></section>
}
