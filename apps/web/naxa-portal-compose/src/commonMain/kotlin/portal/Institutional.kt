package portal

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.clickable
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val forest=Color(0xFF0B3626)
private val soft=Color(0xFFF3F6EF)
private val slate=Color(0xFF163329)
private fun t(l:String,fr:String,en:String,ar:String)=label(l,fr,en,ar)
private fun link(l:String,p:String)=localized(p,l)
private fun productPath(p:Product,l:String)=link(l,"/solutions/"+p.slug+"/")
@Composable private fun ContentFrame(content:@Composable ColumnScope.()->Unit){
    Column(Modifier.fillMaxSize().background(soft).verticalScroll(rememberScrollState()),horizontalAlignment=Alignment.CenterHorizontally){
        Column(Modifier.widthIn(max=1220.dp).fillMaxWidth().padding(24.dp),verticalArrangement=Arrangement.spacedBy(22.dp),content=content)
    }
}
@Composable private fun Title(kicker:String,title:String,description:String=""){
    Text(kicker,color=green,style=MaterialTheme.typography.labelLarge,fontWeight=FontWeight.Bold)
    Text(title,style=MaterialTheme.typography.displaySmall,fontWeight=FontWeight.Bold)
    if(description.isNotBlank())Text(description,style=MaterialTheme.typography.titleLarge)
}
@Composable private fun PhotoBanner(title:String,desc:String,photo:String,kicker:String){
    BoxWithConstraints(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(forest)){
        val h=if(maxWidth>=700.dp)360.dp else 320.dp
        Box(Modifier.fillMaxWidth().height(h)){
            Media(photo,"",Modifier.fillMaxSize(),true)
            Box(Modifier.fillMaxSize().background(Brush.horizontalGradient(listOf(forest.copy(alpha=.98f),forest.copy(alpha=.75f),forest.copy(alpha=.20f)))))
            Column(Modifier.align(Alignment.CenterStart).widthIn(max=680.dp).padding(26.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
                Text(kicker,color=Color(0xFFC3EED2),style=MaterialTheme.typography.labelLarge)
                Text(title,color=Color.White,style=MaterialTheme.typography.displaySmall,fontWeight=FontWeight.Bold)
                Text(desc,color=Color.White,style=MaterialTheme.typography.titleMedium)
            }
        }
    }
}
@Composable internal fun AboutPage(page:PageData?,l:String,open:(String)->Unit){
    ContentFrame{
        PhotoBanner(t(l,"Construisons l’avenir ensemble.","Building the future together.","نبني المستقبل معًا."),page?.description.orEmpty(),"photo_widemeet_presentation","NAXA / AFRICA")
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(12.dp)){
            Surface(Modifier.weight(1f),shape=RoundedCornerShape(24.dp),color=forest,contentColor=Color.White){
                Column(Modifier.padding(20.dp)){Text("16",fontSize=42.sp,fontWeight=FontWeight.Bold);Text(t(l,"Applications","Applications","تطبيقًا"))}
            }
            Surface(Modifier.weight(1f),shape=RoundedCornerShape(24.dp),color=yellow,contentColor=ink){
                Column(Modifier.padding(20.dp)){Text("5",fontSize=42.sp,fontWeight=FontWeight.Bold);Text(t(l,"Écosystèmes","Ecosystems","منظومات"))}
            }
        }
        page?.blocks.orEmpty().filterNot{b-> b.text.contains("quinze solutions",true)||b.text.contains("fifteen solutions",true)||b.text.contains("خمسة عشر")||b.text.contains("sept univers",true)||b.text.contains("seven sectors",true)||b.text.contains("seven universes",true)||b.text.contains("سبعة")||b.text=="15"}.forEach{b->
            if(b.kind in listOf("h1","h2","h3")){Text(b.text,style=MaterialTheme.typography.headlineMedium,color=forest)}
            else Text(b.text,style=MaterialTheme.typography.bodyLarge)
        }
        Button(onClick={open(link(l,"/solutions/"))}){Text(t(l,"Découvrir nos solutions","Explore our solutions","اكتشف حلولنا"))}
        PageFooter(l,open)
    }
}
@Composable internal fun CareersPage(l:String,open:(String)->Unit){
    var query by remember{mutableStateOf("")}
    var dep by remember{mutableStateOf<String?>(null)}
    var expanded by remember{mutableStateOf(false)}
    val list=previewRoles.filter{(dep==null||it.department==dep)&&listOf(it.fr,it.en,it.department,pages[link(l,"/carriere/"+it.id+"/")]?.title.orEmpty()).any{v->v.contains(query,true)}}
    ContentFrame{
        PhotoBanner(t(l,"Construisons la technologie de demain.","Build the technology of tomorrow.","نبني تكنولوجيا الغد."),t(l,"Des métiers complémentaires au service de l’Afrique.","Complementary skills serving Africa.","مهارات متكاملة لخدمة أفريقيا."),"photo_jobly","NAXA / CAREERS")
        Title("NAXA",t(l,"Rejoindre nos équipes","Join our teams","انضم إلى فرقنا"),t(l,"Les postes sont présentés en prévision des recrutements. Les candidatures ne sont pas encore ouvertes.","These roles are presented ahead of recruitment. Applications are not open yet.","هذه الوظائف معروضة استعدادًا للتوظيف. باب التقديم لم يفتح بعد."))
        OutlinedTextField(query,{query=it},modifier=Modifier.fillMaxWidth(),singleLine=true,label={Text(t(l,"Rechercher un poste","Search roles","ابحث عن وظيفة"))})
        Box{
            OutlinedButton(onClick={expanded=true}){Text(dep?:t(l,"Tous les domaines","All fields","جميع المجالات"))}
            DropdownMenu(expanded=expanded,onDismissRequest={expanded=false}){
                DropdownMenuItem(text={Text(t(l,"Tous","All","الكل"))},onClick={dep=null;expanded=false})
                previewRoles.map{it.department}.distinct().sorted().forEach{d->DropdownMenuItem(text={Text(d)},onClick={dep=d;expanded=false})}
            }
        }
        list.forEach{role->
            Column(Modifier.fillMaxWidth().clickable{open(link(l,"/carriere/"+role.id+"/"))}.padding(vertical=10.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
                Text(if(l=="fr")role.fr else if(l=="ar")pages[link(l,"/carriere/"+role.id+"/")]?.title?:role.en else role.en,style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.SemiBold)
                Text(t(l,"Modalités à confirmer","Details to be confirmed","التفاصيل قيد التأكيد"),color=green)
                Text(t(l,"Consulter la fiche  ↗","View role  ↗","عرض الوظيفة  ↗"),color=forest)
                HorizontalDivider()
            }
        }
        if(list.isEmpty())Text(t(l,"Aucun poste correspondant","No matching roles","لا توجد وظائف مطابقة"))
        TextButton(onClick={open(link(l,"/solutions/jobly/"))}){Text(t(l,"Découvrir JOBLY","Explore JOBLY","اكتشف JOBLY"))}
        PageFooter(l,open)
    }
}
@Composable internal fun AcademyPage(l:String,open:(String)->Unit){
    var query by remember{mutableStateOf("")}
    ContentFrame{
        PhotoBanner(t(l,"Apprendre. Progresser.","Learn. Grow.","تعلم. تطور."),t(l,"Explorez les guides de nos solutions.","Explore our solution guides.","استكشف أدلة حلولنا."),"photo_campus237","NAXA / ACADEMY")
        OutlinedTextField(query,{query=it},modifier=Modifier.fillMaxWidth(),singleLine=true,label={Text(t(l,"Rechercher un guide","Search guides","ابحث عن دليل"))})
        ecosystems.forEach{e->
            val group=catalogue(query,e)
            if(group.isNotEmpty()){
                Text(e,style=MaterialTheme.typography.headlineMedium,color=forest)
                group.forEach{p->
                    Row(Modifier.fillMaxWidth().clickable{open(link(l,"/academy/"+p.slug+"/"))}.padding(vertical=12.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(16.dp)){
                        Media("logo_"+p.slug.replace("-","_"),p.name,Modifier.width(90.dp).height(42.dp))
                        Text(p.name,modifier=Modifier.weight(1f),style=MaterialTheme.typography.titleLarge)
                        Text("↗",color=green)
                    }
                    HorizontalDivider()
                }
            }
        }
        PageFooter(l,open)
    }
}
@Composable internal fun SupportPage(l:String,open:(String)->Unit,external:(String)->Unit){
    var query by remember{mutableStateOf("")}
    val faqs=listOf(
        t(l,"Comment choisir une solution ?","How do I choose a solution?","كيف أختار الحل؟") to t(l,"Explorez le catalogue ou utilisez notre aide au choix.","Explore the catalogue or use our solution builder.","استكشف الكتالوج أو استخدم أداة اختيار الحل."),
        t(l,"Comment accéder aux applications ?","How do I access the applications?","كيف أصل إلى التطبيقات؟") to t(l,"Consultez la page Applications pour les accès disponibles.","See Applications for available entry points.","راجع صفحة التطبيقات لمعرفة طرق الوصول."),
        t(l,"Comment obtenir de l’aide ?","How do I get help?","كيف أحصل على المساعدة؟") to t(l,"Contactez le service client par e-mail.","Contact support by email.","تواصل مع الدعم عبر البريد الإلكتروني.")
    )
    ContentFrame{
        Title("NAXA / SUPPORT",t(l,"Comment pouvons-nous vous aider ?","How can we help?","كيف يمكننا مساعدتك؟"))
        Surface(color=forest,contentColor=Color.White,shape=RoundedCornerShape(24.dp)){
            Column(Modifier.fillMaxWidth().padding(24.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                Text(t(l,"Service client NAXA","NAXA customer support","دعم عملاء NAXA"),style=MaterialTheme.typography.headlineSmall)
                Text("support@naxa.cm")
                Button(onClick={external("support@naxa.cm\n")},colors=ButtonDefaults.buttonColors(containerColor=yellow,contentColor=ink)){Text(t(l,"Écrire au service client","Email support","راسل الدعم"))}
                Text(t(l,"La disponibilité du chat en direct n’est pas confirmée.","Live chat availability is not confirmed.","لم يتم تأكيد توفر المحادثة المباشرة."))
            }
        }
        OutlinedTextField(query,{query=it},modifier=Modifier.fillMaxWidth(),label={Text(t(l,"Questions fréquentes","Frequently asked questions","الأسئلة الشائعة"))})
        faqs.filter{(it.first+" "+it.second).contains(query,true)}.forEach{(question,answer)->
            var expanded by remember(question){mutableStateOf(false)}
            Column(Modifier.fillMaxWidth()){
                TextButton(onClick={expanded=!expanded}){Text(question+"  "+if(expanded)"−" else "+")}
                if(expanded)Text(answer,modifier=Modifier.padding(horizontal=14.dp,vertical=8.dp))
                HorizontalDivider()
            }
        }
        TextButton(onClick={open(link(l,"/academy/"))}){Text(t(l,"Consulter les guides","Browse guides","تصفح الأدلة"))}
        TextButton(onClick={open(link(l,"/contact/"))}){Text(t(l,"Préparer une demande","Prepare a request","جهز طلبًا"))}
        PageFooter(l,open)
    }
}
@Composable internal fun LegalPage(page:PageData?,l:String,open:(String)->Unit){
    ContentFrame{
        Title("NAXA",page?.title.orEmpty(),page?.description.orEmpty())
        Surface(color=Color.White,shape=RoundedCornerShape(16.dp)){
            Column(Modifier.fillMaxWidth().padding(24.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
                page?.blocks.orEmpty().forEach{b->Text(b.text,style=if(b.kind.startsWith("h"))MaterialTheme.typography.titleLarge else MaterialTheme.typography.bodyLarge)}
            }
        }
        page?.links.orEmpty().forEach{a->TextButton(onClick={open(a.path)}){Text(a.label)}}
        PageFooter(l,open)
    }
}
@Composable internal fun AccessPage(l:String,open:(String)->Unit,external:(String)->Unit){
    ContentFrame{
        Title("NAXA / APPS",t(l,"Vos applications","Your applications","تطبيقاتك"),t(l,"Les accès Web connus ne constituent pas une certification de version commerciale.","Known web access is not commercial release certification.","روابط الويب المعروفة لا تعني اعتماد الإصدار التجاري."))
        products.forEach{p->
            Column(Modifier.fillMaxWidth().padding(vertical=8.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
                Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(14.dp)){
                    Media("logo_"+p.slug.replace("-","_"),p.name,Modifier.width(85.dp).height(48.dp))
                    Column(Modifier.weight(1f)){Text(p.name,style=MaterialTheme.typography.titleLarge);Text(p.ecosystem,color=green)}
                }
                Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                    OutlinedButton(onClick={open(productPath(p,l))}){Text(t(l,"Fiche","Details","التفاصيل"))}
                    knownWebEntries[p.slug]?.let{url->Button(onClick={external(url)}){Text(t(l,"Accès Web ↗","Web access ↗","الوصول للويب ↗"))}}
                }
                if(p.slug !in knownWebEntries)Text(t(l,"Accès non confirmé","Access not confirmed","الوصول غير مؤكد"),style=MaterialTheme.typography.bodySmall)
                HorizontalDivider()
            }
        }
        PageFooter(l,open)
    }
}
@Composable internal fun ContactPage(l:String,external:(String)->Unit){
    var name by remember{mutableStateOf("")}
    var email by remember{mutableStateOf("")}
    var message by remember{mutableStateOf("")}
    val purposes=listOf(t(l,"Devis","Quote","عرض سعر"),t(l,"Présentation","Presentation","عرض"),t(l,"Partenariat","Partnership","شراكة"),t(l,"Autre demande","Other enquiry","طلب آخر"))
    var purpose by remember(l){mutableStateOf(purposes.first())}
    var product by remember{mutableStateOf<Product?>(null)}
    var purposeMenu by remember{mutableStateOf(false)}
    var productMenu by remember{mutableStateOf(false)}
    ContentFrame{
        PhotoBanner(t(l,"Parlons de votre projet.","Let’s discuss your project.","لنتحدث عن مشروعك."), "contact@naxa.cm","photo_widemeet","NAXA / CONTACT")
        Text(t(l,"Votre demande","Your enquiry","طلبك"),style=MaterialTheme.typography.headlineMedium)
        Surface(color=Color.White,shape=RoundedCornerShape(24.dp)){
            Column(Modifier.fillMaxWidth().padding(22.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
                Box{
                    OutlinedButton(onClick={purposeMenu=true}){Text(purpose)}
                    DropdownMenu(expanded=purposeMenu,onDismissRequest={purposeMenu=false}){purposes.forEach{a->DropdownMenuItem(text={Text(a)},onClick={purpose=a;purposeMenu=false})}}
                }
                Box{
                    OutlinedButton(onClick={productMenu=true}){Text(product?.name?:t(l,"Solution concernée","Relevant solution","الحل المعني"))}
                    DropdownMenu(expanded=productMenu,onDismissRequest={productMenu=false}){
                        DropdownMenuItem(text={Text(t(l,"Demande générale","General enquiry","طلب عام"))},onClick={product=null;productMenu=false})
                        products.forEach{p->DropdownMenuItem(text={Text(p.name)},onClick={product=p;productMenu=false})}
                    }
                }
                OutlinedTextField(name,{name=it.take(120)},label={Text(t(l,"Nom","Name","الاسم"))},modifier=Modifier.fillMaxWidth())
                OutlinedTextField(email,{email=it.take(180)},label={Text("E-mail")},modifier=Modifier.fillMaxWidth())
                OutlinedTextField(message,{message=it.take(2000)},label={Text(t(l,"Message","Message","الرسالة"))},modifier=Modifier.fillMaxWidth(),minLines=5)
                Text(t(l,"Aucun message n’est envoyé automatiquement. Votre messagerie s’ouvrira.","No message is sent automatically. Your mail application will open.","لا يتم إرسال الرسالة تلقائيًا. سيتم فتح تطبيق البريد."))
                Button(enabled=name.isNotBlank()&&Regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$").matches(email)&&message.isNotBlank(),onClick={external("contact@naxa.cm\n"+purpose+"\n"+(product?.name?:"NAXA")+"\n"+name+"\n"+email+"\n"+message)}){Text(t(l,"Ouvrir ma messagerie","Open my email app","فتح البريد"))}
            }
        }
    }
}
@Composable internal fun ComposerPage(l:String,open:(String)->Unit){
    var groups by remember{mutableStateOf(setOf<String>())}
    var excluded by remember{mutableStateOf(setOf<String>())}
    var plans by remember{mutableStateOf(mapOf<String,String>())}
    var annual by remember{mutableStateOf(false)}
    val recommended=products.filter{it.ecosystem in groups}
    val selected=recommended.map{it.slug}.toSet()-excluded
    val estimate=estimate(selected,plans,annual)
    ContentFrame{
        Title("NAXA / COMPOSER",t(l,"Construisez votre écosystème","Build your ecosystem","ابنِ منظومتك"),t(l,"Sélectionnez vos besoins et préparez votre estimation.","Select your needs and prepare an estimate.","حدد احتياجاتك وجهز تقديرك."))
        Text("01",color=green,style=MaterialTheme.typography.headlineSmall)
        ecosystems.forEach{e->Row(verticalAlignment=Alignment.CenterVertically){Checkbox(e in groups,{groups=if(it)groups+e else groups-e});Text(e,style=MaterialTheme.typography.titleMedium)}}
        Text("02",color=green,style=MaterialTheme.typography.headlineSmall)
        recommended.forEach{p->
            Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
                Row(verticalAlignment=Alignment.CenterVertically){Checkbox(p.slug !in excluded,{excluded=if(it)excluded-p.slug else excluded+p.slug});Text(p.name,style=MaterialTheme.typography.titleMedium)}
                if(p.slug in selected){
                    tariffs.filter{it.slug==p.slug}.forEach{plan->
                        Row(verticalAlignment=Alignment.CenterVertically){
                            RadioButton(selected=plans[p.slug]==plan.name,onClick={plans=plans+(p.slug to plan.name)})
                            Text(plan.name+" · "+(if(annual)plan.annual else plan.monthly)+" FCFA")
                        }
                    }
                    if(tariffs.none{it.slug==p.slug})Text(t(l,"Tarif à confirmer","Price to be confirmed","السعر قيد التأكيد"))
                    TextButton(onClick={open(productPath(p,l))}){Text(t(l,"Voir la solution","View solution","عرض الحل"))}
                }
                HorizontalDivider()
            }
        }
        Surface(color=forest,contentColor=Color.White,shape=RoundedCornerShape(24.dp)){
            Column(Modifier.fillMaxWidth().padding(24.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
                Text(t(l,"Votre estimation","Your estimate","تقديرك"),style=MaterialTheme.typography.headlineMedium)
                Row(verticalAlignment=Alignment.CenterVertically){Switch(annual,{annual=it});Text(if(annual)t(l,"Annuel","Annual","سنوي")else t(l,"Mensuel","Monthly","شهري"))}
                Text(estimate.total?.let{it.toString()+" FCFA"}?:t(l,"Total à confirmer","Total to be confirmed","الإجمالي قيد التأكيد"),style=MaterialTheme.typography.headlineLarge)
                if(estimate.overlap)Text(t(l,"Le chevauchement hôtel/sécurité doit être validé.","Hotel/security overlap needs review.","يجب مراجعة تداخل الفندق والأمن."))
                if(estimate.missing.isNotEmpty())Text(t(l,"Certains tarifs ou plans restent à confirmer.","Some prices or plans remain unconfirmed.","بعض الأسعار أو الخطط قيد التأكيد."))
                Button(onClick={open(link(l,"/contact/"))},colors=ButtonDefaults.buttonColors(containerColor=yellow,contentColor=ink)){Text(t(l,"Contacter NAXA","Contact NAXA","اتصل بـ NAXA"))}
            }
        }
        PageFooter(l,open)
    }
}
