import {stories} from "./product-content.mjs";

// Exact, locale-paired edits. Keep pricing, release status, legal facts and URLs out of prose transformations.
const entries = [
 ['Concevoir. Construire. Grandir','Des outils à la mesure du terrain','Tools shaped by the work','أدوات على قدر العمل في الميدان'],
 ['NAXA — L’ambition prend forme','NAXA, des outils à la mesure du terrain','NAXA, tools shaped by the work','ناكسـا، أدوات على قدر العمل في الميدان'],
 ['Des solutions numériques conçues pour les réalités de votre métier.','Tenir une officine, servir une salle, suivre des loyers : c’est de ces gestes que part NAXA.','Running a pharmacy, serving a dining room, tracking rent: this is where NAXA begins.','إدارة صيدلية، وخدمة قاعة مطعم، ومتابعة الإيجارات: من هذه الأعمال اليومية تبدأ ناكسا.'],
 ['Quatre univers. Une vision.','Quatre familles d’outils','Four families of tools','أربع مجموعات من الأدوات'],
 ['La technologie au service de vos ambitions.','Le métier d’abord.','The work comes first.','العمل أولًا.'],
 ['Des technologies qui prennent vie','Au plus près du travail','Close to the work','عن قرب من العمل'],
 ['De l’idée à la réalisation.','Partir de votre activité.','Start with your work.','نبدأ من نشاطك.'],
 ['Commerce. Immobilier. Santé. Éducation. Finance. Sécurité. Restauration. Hôtellerie. Services. Communication.','Vous tenez un commerce, une école ou plusieurs établissements. Les décisions ne se ressemblent pas. Les outils non plus.','A shop, a school and a group of sites call for different decisions. They call for different tools, too.','تختلف القرارات بين متجر ومدرسة وعدة مؤسسات. وكذلك تختلف الأدوات.'],
 ['Du soin à l’emploi, de la finance au commerce, NAXA développe des solutions qui répondent aux besoins du quotidien et accompagnent la transformation numérique du continent.','Une caisse d’officine ne suit pas les mêmes règles qu’une salle de restaurant. Nos solutions partent du métier, pas d’un modèle à imposer.','A pharmacy counter and a restaurant floor work differently. We build around each profession, not a single template.','يختلف العمل في الصيدلية عنه في قاعة المطعم. نصمم حلولنا انطلاقًا من كل مهنة، لا من قالب واحد.'],
 ['15 solutions.','Quinze solutions.','Fifteen solutions.','خمسة عشر حلًا.'],
 ['Une même ambition.','À chacune son métier.','Each with a purpose.','لكل حل مجاله.'],
 ['Nos solutions, vos ambitions.','Les solutions NAXA, par métier','NAXA solutions by profession','حلول ناكسا حسب المهنة'],
 ['Des outils conçus pour répondre aux besoins de votre métier. Découvrez ce que chaque solution peut vous apporter.','Comparez les outils, leurs usages et leurs conditions d’accès.','Compare the tools, what they do and how to access them.','قارن بين الأدوات واستخداماتها وشروط الوصول إليها.'],
 ['Votre activité. Vos solutions.','Trouver les outils qui vous conviennent','Find the tools that fit your work','اعثر على الأدوات التي تناسب عملك'],
 ['Sélectionnez un ou plusieurs métiers pour découvrir les solutions associées.','Indiquez vos activités et le nombre de sites à gérer. Nous vous proposerons les solutions pertinentes.','Select your activities and the number of sites you manage. We’ll show you the relevant tools.','حدّد أنشطتك وعدد المواقع التي تديرها، وسنعرض الأدوات الملائمة.'],
 ['Choisissez les activités qui vous concernent.','Comparez les solutions selon votre activité et vos besoins.','Compare solutions for your work and needs.','قارن الحلول وفق نشاطك واحتياجاتك.'],
 ['Vous hésitez entre plusieurs solutions ?','Par où commencer ?','Where to start?','من أين تبدأ؟'],
 ['Identifiez les outils adaptés à votre activité avec notre aide au choix.','Décrivez votre activité pour repérer les outils qui vous seront utiles.','Tell us about your work to find the tools worth a closer look.','صف نشاطك لتحديد الأدوات التي تستحق النظر.'],
 ['Vos outils, où que vous soyez.','Où trouver nos applications','Where to find our apps','أين تجد تطبيقاتنا'],
 ['Retrouvez les solutions et leurs informations d’accès.','Les accès Web disponibles et les conditions d’accès sur Android, solution par solution.','Available web access and Android access conditions for each solution.','الوصول المتاح عبر الويب وشروط الوصول عبر أندرويد لكل حل.'],
 ['Accédez à nos applications.','Consultez les accès officiels et les conditions de disponibilité.','Find official links and availability information.','اطّلع على الروابط الرسمية وشروط التوفر.'],
 ['Découvrez avant de choisir.','Les solutions en situation','See the tools in use','شاهد الحلول في سياق استخدامها'],
 ['Explorez les usages présentés dans les fiches solutions.','Voyez ce que chaque outil permet de faire avant d’en discuter avec nous.','See what each tool is built to do before getting in touch.','تعرّف على ما يتيحه كل حل قبل التواصل معنا.'],
 ['Apprenez à votre rythme.','Les guides de prise en main','Getting-started guides','أدلة البدء'],
 ['Retrouvez les ressources de prise en main par solution.','Ce qu’il faut préparer avant de commencer, solution par solution.','What to have ready before you get started, for each solution.','ما ينبغي تحضيره قبل البدء، لكل حل.'],
 ['Préparer votre activité','Ce qu’il faut avoir sous la main','What to have ready','ما ينبغي تحضيره'],
 ['NAXA conçoit des solutions numériques pour accompagner la transformation digitale de l’Afrique.','NAXA développe des outils numériques à partir des besoins des professionnels et des particuliers en Afrique.','NAXA builds digital tools around the needs of people and businesses in Africa.','تطوّر ناكسا أدوات رقمية انطلاقًا من احتياجات الأفراد والمهنيين في أفريقيا.'],
 ['L’ambition prend forme.','Des outils conçus avec le terrain en tête.','Tools built with everyday work in mind.','أدوات تراعي واقع العمل اليومي.'],
 ['NAXA est une initiative technologique panafricaine qui développe un écosystème de solutions numériques pour accompagner les entreprises, les professionnels et les particuliers dans leur quotidien.','NAXA est une initiative panafricaine. Nous concevons des outils pour les entreprises, les professionnels et les particuliers.','NAXA is a pan-African initiative. We design tools for businesses, professionals and individuals.','ناكسا مبادرة أفريقية تصمم أدوات للشركات والمهنيين والأفراد.'],
 ['Notre ambition est de rapprocher la technologie des besoins réels du terrain, dans les domaines de la santé, du commerce, des services, de la restauration, de la finance, de la sécurité et de l’éducation.','De l’officine à la salle de classe, du commerce au service, nous partons de ce que chaque métier doit accomplir.','From pharmacy to classroom, from retail to services, we start with the work that needs doing.','من الصيدلية إلى الصف الدراسي، ومن التجارة إلى الخدمات، ننطلق مما يحتاجه كل مجال من عمل.'],
 ['Contribuer à une Afrique où chaque activité peut s’appuyer sur des outils numériques accessibles, utiles et adaptés à son environnement.','Que chacun puisse s’appuyer sur des outils accessibles, conçus pour son environnement de travail.','We want people to have access to tools that fit the conditions they work in.','نسعى إلى إتاحة أدوات تلائم بيئة عمل كل شخص.'],
 ['Concevoir des solutions qui simplifient les opérations quotidiennes, facilitent la prise de décision et accompagnent le développement des activités.','Alléger la tenue du quotidien et rendre les décisions plus simples : savoir ce qui reste en stock, ce qui est dû, ce qui a été fait.','Make daily work lighter and decisions clearer: what is in stock, what is due and what is done.','نخفف عبء العمل اليومي ونوضح القرارات: ما بقي في المخزون، وما استحق، وما تم إنجازه.'],
 ['Construisons ensemble la technologie de demain en Afrique.','Travailler chez NAXA','Work at NAXA','العمل لدى ناكسا'],
 ['Contribuer à des solutions numériques utiles, pensées pour les réalités du continent.','Concevoir en Afrique des outils qui servent le travail de tous les jours.','Build tools in Africa for the work people do every day.','صمّم في أفريقيا أدوات تخدم العمل اليومي.'],
 ['Nos offres d’emploi','Les postes chez NAXA','Roles at NAXA','الوظائف لدى ناكسا'],
 ['Découvrez les postes identifiés par NAXA. Les modalités de candidature seront précisées avant l’ouverture officielle des recrutements.','Vous pouvez consulter les missions dès maintenant. Les modalités de candidature seront publiées à l’ouverture des recrutements.','You can read about each role now. Application details will be published when recruitment opens.','يمكنك الاطّلاع على مهام كل وظيفة الآن. ستُنشر تفاصيل الترشح عند فتح التوظيف.'],
 ['Voir nos offres','Consulter les postes','Browse roles','اطّلع على الوظائف'],
 ['Parlons de votre projet.','Parlons de votre projet','Tell us about your project','حدّثنا عن مشروعك'],
 ['Demandes commerciales et partenariats.','Pour un devis, une présentation ou un partenariat.','For a quote, a demonstration or a partnership.','لطلب عرض سعر أو عرض تقديمي أو شراكة.'],
 ['Échangeons sur vos besoins par e-mail.','Dites-nous ce que vous souhaitez mettre en place.','Tell us what you’re looking to set up.','أخبرنا بما ترغب في تنفيذه.'],
 ['Complétez votre demande, puis envoyez-la par e-mail.','Préparez votre message ici. L’envoi se fait depuis votre messagerie.','Draft your message here. Send it from your email app.','اكتب رسالتك هنا، ثم أرسلها من بريدك الإلكتروني.'],
 ['Comment pouvons-nous vous aider ?','Nous sommes là pour vous aider','We’re here to help','نحن هنا لمساعدتك'],
 ['Choisissez votre solution ou consultez les questions fréquentes.','Pour un accès, une question d’usage ou un problème : choisissez votre solution ou consultez les réponses ci-dessous.','For access, a question about using a tool or a problem, select your solution or browse the answers below.','للوصول أو الاستفسار عن الاستخدام أو الإبلاغ عن مشكلة، اختر الحل المعني أو اطّلع على الإجابات أدناه.'],
 ['Cette page n’est pas disponible.','Cette page est introuvable','We couldn’t find this page','لم نجد هذه الصفحة'],
 ['Retrouvez les solutions NAXA.','Vous pouvez revenir à l’accueil ou retrouver nos solutions dans le catalogue.','Go back to the home page or browse our solutions.','يمكنك العودة إلى الصفحة الرئيسية أو تصفح حلولنا.'],
 ['Vos données sur ce portail.','Vos données sur le site NAXA','Your data on the NAXA website','بياناتك على موقع ناكسا'],
 ['Organisez votre activité, de la prise en main au suivi quotidien.','Du premier jour à l’usage quotidien.','From day one to everyday use.','من اليوم الأول إلى الاستخدام اليومي.'],
 ['Découvrez les usages de la solution et contactez-nous pour une présentation adaptée à votre activité.','Explorez des situations de travail concrètes. Pour les voir dans votre contexte, demandez une présentation.','Explore practical scenarios. Ask for a demonstration to see how they fit your work.','اطّلع على أمثلة عملية. واطلب عرضًا لترى كيف تلائم نشاطك.'],
 ['Découvrir par l’usage','En pratique','In practice','عمليًا'],
 ['Du premier besoin à votre activité quotidienne','Une journée de travail, étape par étape','The working day, step by step','يوم العمل خطوة بخطوة'],
 ['Choisissez les fonctionnalités adaptées à votre activité. Les services disponibles varient selon l’offre.','Retenez ce qui vous sera utile. Certaines fonctions dépendent de l’offre choisie.','Choose what you’ll use. Some features depend on the plan.','اختر ما ستحتاج إليه. بعض الوظائف تعتمد على الباقة.'],
 ['Solutions conçues pour votre activité','Les outils pour ce métier','Tools for this profession','أدوات لهذه المهنة'],
 ['Nous construisons les outils de ceux qui construisent l’Afrique','Nous concevons des outils pour celles et ceux qui font avancer l’Afrique','We build tools for people moving Africa forward','نصمّم أدوات لمن يسهمون في تقدّم أفريقيا'],
 ['Trouvez les informations utiles.','Retrouvez les accès et les contacts d’assistance.','Find access information and support contacts.','اطّلع على معلومات الوصول وجهات الدعم.'],
 ['Ouvrir le Livechat','Ouvrir le chat','Open chat','افتح المحادثة'],
 ['Fermer le Livechat','Fermer le chat','Close chat','أغلق المحادثة'],
 ['Bonjour ! Comment pouvons-nous vous accompagner ?','Bonjour. De quoi avez-vous besoin ?','Hello. What can we help you with?','مرحبًا. كيف يمكننا مساعدتك؟'],
 ['À confirmer','Non confirmé','Not yet confirmed','غير مؤكد بعد'],
 ['Données d’exemple','Exemple avec données fictives','Example with sample data','مثال ببيانات افتراضية'],
];

export const copy = new Map(entries.map(([source, fr, en, ar])=>[source,{fr,en,ar}]));

// Product titles and openings: distinctive, concrete phrasing without changing the scope of any product.
const productCopy = {
 'my-naxa': [
  ['Travailler ensemble, au sein de NAXA.','Work together within NAXA.','اعملوا معًا ضمن ناكسا.'],
  ['Un espace réservé aux collaborateurs, partenaires et ambassadeurs autorisés.','A workspace for authorised staff, partners and ambassadors.','مساحة للموظفين والشركاء والسفراء المصرح لهم.'],
 ],
 'naxa360': [
  ['De la première prise de contact aux résultats.','From first contact to results.','من أول تواصل إلى النتائج.'],
  ['Suivez vos prospects, vos clients et les objectifs de vos équipes.','Track prospects, customers and team targets.','تابع العملاء المحتملين والعملاء وأهداف فرقك.'],
 ],
 naxa: [
  ['Au comptoir de l’officine. Du côté du patient.','At the pharmacy counter. On the patient’s side.','عند شباك الصيدلية. ومن جانب المريض.'],
  ['L’officine suit ses stocks et sa caisse ; le patient recherche un médicament auprès des pharmacies participantes.','Pharmacies manage stock and sales; patients look for medicines at participating pharmacies.','تتابع الصيدلية مخزونها ومبيعاتها، ويبحث المريض عن الدواء لدى الصيدليات المشاركة.'],
 ],
 'naxa-security': [
  ['Savoir ce qui se passe, sur chaque site.','Know what’s happening at each site.','اعرف ما يجري في كل موقع.'],
  ['Les alertes, les accès et la présence des équipes dans un même espace.','Alerts, access and staff attendance in one place.','التنبيهات والدخول وحضور الفرق في مكان واحد.'],
 ],
 'naxa-hotel': [
  ['De la réservation au dernier départ.','From booking to the last checkout.','من الحجز إلى آخر مغادرة.'],
  ['Retrouvez les chambres, les réservations et les mouvements du jour.','See rooms, bookings, arrivals and departures in one place.','اطّلع على الغرف والحجوزات وحركة الوصول والمغادرة.'],
 ],
 'naxa-services': [
  ['Tenir le fil des rendez-vous et du service.','Keep track of appointments and services.','تابع المواعيد والخدمات بوضوح.'],
  ['Les prestations, la caisse, les stocks et le suivi des clients au même endroit.','Services, till, stock and customer records in one place.','الخدمات والصندوق والمخزون ومتابعة العملاء في مكان واحد.'],
 ],
 zipple: [
  ['En salle, au comptoir, en réserve.','On the floor, at the counter, in the stockroom.','في القاعة وعند الشباك وفي المخزن.'],
  ['Suivez les commandes et les stocks des restaurants et Snack-Bars.','Track orders and stock for restaurants and snack bars.','تابع الطلبات والمخزون في المطاعم ومحلات الوجبات الخفيفة.'],
 ],
 grillad: [
  ['Les commandes et les marges, au rythme du gril.','Orders and margins at the pace of the grill.','الطلبات وهوامش الربح على إيقاع الشواء.'],
  ['Suivez les portions, les ventes et les coûts par famille de grillades.','Track portions, sales and costs by grill category.','تابع الحصص والمبيعات والتكاليف حسب فئة المشويات.'],
 ],
 bootik: [
  ['De la vente au prochain réapprovisionnement.','From the sale to the next restock.','من البيع إلى التوريد التالي.'],
  ['Retrouvez la caisse, les stocks et les fournisseurs dans un même outil.','Keep sales, stock and suppliers in one tool.','اجمع المبيعات والمخزون والموردين في أداة واحدة.'],
 ],
 loyable: [
  ['Chaque logement, chaque loyer, chaque échéance.','Every home, rent payment and due date.','كل مسكن، وكل إيجار، وكل موعد استحقاق.'],
  ['Retrouvez les logements, les locataires, les loyers et leur suivi.','Keep track of properties, tenants and rent.','تابع المساكن والمستأجرين والإيجارات.'],
 ],
 kiosko: [
  ['Une lecture claire de la journée au callbox.','A clear record of the day at your mobile money outlet.','سجل واضح ليوم العمل في نقطة خدمات الأموال عبر الهاتف.'],
  ['Suivez les opérations, les soldes et la caisse de vos points de vente.','Track transactions, balances and cash at your outlets.','تابع العمليات والأرصدة والصندوق في نقاط البيع.'],
 ],
 cotiz: [
  ['Les engagements du groupe, à la vue de tous.','A clear record of group commitments.','سجل واضح لالتزامات المجموعة.'],
  ['Des règles, des contributions et des échéances suivies ensemble.','Keep group rules, contributions and due dates together.','تابعوا قواعد المجموعة ومساهماتها ومواعيدها معًا.'],
 ],
 campus237: [
  ['De la salle de classe aux familles.','From the classroom to families.','من الصف الدراسي إلى الأسر.'],
  ['Le suivi scolaire pour l’établissement, les informations utiles pour les parents.','School records for staff, relevant updates for families.','متابعة مدرسية للمؤسسة ومعلومات مفيدة للأسر.'],
 ],
 jobly: [
  ['Chercher du travail au-delà de son marché habituel.','Look for work beyond your usual market.','ابحث عن عمل خارج سوقك المعتادة.'],
  ['Des offres d’emploi en Afrique et des outils pour rapprocher compétences et besoins de recrutement.','Job opportunities across Africa, with tools to connect skills and hiring needs.','فرص عمل في أفريقيا وأدوات تربط المهارات باحتياجات التوظيف.'],
 ],
 widemeet: [
  ['Préparer les réunions. Garder le fil des échanges.','Prepare for meetings. Keep track of the conversation.','حضّر الاجتماعات وتابع النقاش.'],
  ['Un espace pour organiser les réunions et le travail des équipes à distance.','A space to organise meetings and collaborate remotely.','مساحة لتنظيم الاجتماعات والعمل بين الفرق عن بُعد.'],
 ],
};
for(const [key, values] of Object.entries(productCopy)){
 for(const [index, field] of ['headline','promise'].entries()){
  const [fr,en,ar]=values[index];
  copy.set(stories[key][field],{fr,en,ar});
 }
}
copy.set('Parcourir les métiers',{fr:'Parcourir les métiers',en:'Browse by profession',ar:'تصفّح حسب المهنة'});
copy.set('Découvrir les solutions',{fr:'Découvrir les solutions',en:'Explore the solutions',ar:'اكتشف الحلول'});
const jobs = [
 ['Un marché de l’emploi sans frontières','Chercher au-delà de son territoire','Look beyond your local job market','ابحث خارج سوق العمل المحلي'],
 ['Une découverte plus intelligente','Des offres venues de plusieurs sources','Job listings from several sources','عروض عمل من مصادر متعددة'],
 ['L’agrégation des offres issues de multiples sources permet de dépasser la recherche limitée à un seul site. Le projet associe cette découverte à un matching fondé sur les compétences et à un accompagnement par l’intelligence artificielle.','JOBLY réunit des offres issues de plusieurs sources. Vous pouvez élargir votre recherche et repérer les postes qui correspondent à vos compétences.','JOBLY brings listings from several sources together, so you can search more widely and find roles that fit your skills.','يجمع JOBLY عروضًا من عدة مصادر لتوسيع نطاق البحث والعثور على وظائف تلائم مهاراتك.'],
 ['Une ambition : transformer la recherche d’emploi en parcours de carrière. Le Career OS est conçu pour réunir recommandations selon le profil, aide à la préparation des candidatures et des entretiens, suivi des démarches et orientation professionnelle.','Retrouvez des recommandations selon votre profil. Préparez vos candidatures et vos entretiens, puis gardez une trace de vos démarches.','Find recommendations suited to your profile, prepare applications and interviews, and keep track of your progress.','اطّلع على التوصيات الملائمة لملفك، وحضّر طلبات التوظيف والمقابلات، وتابع خطواتك.'],
 ['Au-delà d’un site d’annonces, JOBLY associe la découverte des opportunités, l’intelligence de carrière et le rapprochement entre compétences et besoins des entreprises. Son approche Career OS vise à accompagner le parcours professionnel avant, pendant et après la candidature.','Les candidats retrouvent les offres et suivent leurs démarches. Les entreprises peuvent rechercher des compétences qui répondent à leurs besoins de recrutement.','Candidates can find vacancies and track their applications. Employers can look for skills that meet their hiring needs.','يمكن للمرشحين الاطّلاع على الوظائف ومتابعة طلباتهم، ويمكن لأصحاب العمل البحث عن المهارات الملائمة لاحتياجات التوظيف.'],
 ['Découverte des opportunités et rapprochement compétences-emplois','Recherche d’offres par compétences','Find jobs by skill','ابحث عن وظيفة حسب المهارة'],
 ['Premier échange','Premier échange','First conversation','التواصل الأول'],
 ['NAXA ambitionne de réunir des talents qui souhaitent résoudre des problèmes concrets, dans la santé, le commerce, l’éducation et bien d’autres activités.','De la santé à l’éducation, nous cherchons des personnes qui savent écouter le terrain et transformer un besoin précis en outil utile.','From healthcare to education, we look for people who listen carefully and turn a specific need into something useful.','من الصحة إلى التعليم، نبحث عن أشخاص يصغون إلى الميدان ويحوّلون حاجة محددة إلى أداة مفيدة.'],
];
for(const [source,fr,en,ar] of jobs)copy.set(source,{fr,en,ar});
const hr = [
 ['Un espace pour suivre les équipes, de l’embauche à la gestion du personnel.','Un espace pour suivre les équipes, de l’embauche à la gestion du personnel.','A workspace for managing teams, from hiring through day-to-day HR.','مساحة لمتابعة الفرق، من التوظيف إلى إدارة شؤون الموظفين.'],
 ['Informations et contact','Informations et contact','Information and contact','معلومات واتصال'],
 ['Découvrir NAXA RH','Découvrir NAXA RH','Explore NAXA RH','تعرّف على NAXA RH'],
 ['Aucun accès public ni téléchargement pour le moment.','Aucun accès public ni téléchargement pour le moment.','There is no public access or download at this stage.','لا يتوفر الوصول العام أو التنزيل في هذه المرحلة.'],
 ['Parler de vos besoins RH','Parler de vos besoins RH','Talk to us about your HR needs','حدّثنا عن احتياجات الموارد البشرية لديك'],
 ['Le personnel, au quotidien','Le personnel, au quotidien','Day-to-day HR','شؤون الموظفين يوميًا'],
 ['Le projet prévoit de réunir les dossiers du personnel, les contrats, les présences et les congés. L’objectif : retrouver les informations dont une équipe RH a besoin sans multiplier les fichiers.','Le projet prévoit de réunir les dossiers du personnel, les contrats, les présences et les congés. L’objectif : retrouver les informations dont une équipe RH a besoin sans multiplier les fichiers.','The project brings staff records, contracts, attendance and leave into the same workspace, so HR teams can find what they need without searching through separate files.','يهدف المشروع إلى جمع ملفات الموظفين والعقود والحضور والإجازات في مساحة واحدة لتسهيل العثور على المعلومات دون التنقل بين ملفات منفصلة.'],
 ['Du recrutement à l’arrivée dans l’équipe','Du recrutement à l’arrivée dans l’équipe','From hiring to joining the team','من التوظيف إلى الانضمام إلى الفريق'],
 ['Un raccordement à JOBLY est prévu pour préparer l’arrivée des candidats retenus. Ce raccordement n’est pas encore disponible.','Un raccordement à JOBLY est prévu pour préparer l’arrivée des candidats retenus. Ce raccordement n’est pas encore disponible.','A planned connection with JOBLY would help prepare onboarding for successful candidates. It is not available yet.','من المخطط الربط مع JOBLY للتحضير لاستقبال المرشحين المقبولين. هذا الربط غير متاح بعد.'],
 ['Consulter les autres applications','Consulter les autres applications','Browse other applications','تصفّح التطبيقات الأخرى'],
 ['16 solutions et projets','16 solutions et projets','16 solutions and projects','١٦ حلًا ومشروعًا'],
];
for (const [source,fr,en,ar] of hr) copy.set(source,{fr,en,ar});
copy.set('Disponibilité',{fr:'Disponibilité',en:'Availability',ar:'التوفر'});
