package portal

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay
import org.jetbrains.compose.resources.painterResource
import org.jetbrains.compose.resources.ExperimentalResourceApi
import portal.assets.Res
import portal.assets.allDrawableResources

private val green=Color(0xFF008C45)
private val yellow=Color(0xFFFFCC00)
private val ink=Color(0xFF14251B)
private val scheme=lightColorScheme(primary=green,onPrimary=Color.White,secondary=yellow,onSecondary=ink,background=Color(0xFFF9FAF7),surface=Color.White,onSurface=ink)
private val navPaths=listOf("/","/solutions/","/groupe/","/carriere/","/contact/","/applications/","/composer/","/academy/","/assistance/","/legal/")
private fun navLabel(path: String,lang: String)=when(path){
    "/"->label(lang,"Accueil","Home","الرئيسية")
    "/solutions/"->label(lang,"Solutions","Solutions","الحلول")
    "/applications/"->label(lang,"Applications","Applications","التطبيقات")
    else->pages[localized(path,lang)]?.title ?: path
}
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
fun Portal(initial: String, onRoute: (String)->Unit, onBack: ()->Unit, external: (String)->Unit, reducedMotion: Boolean=false) {
    val stack=remember { mutableStateListOf(normalizedRoute(initial)) }
    fun open(path:String) { val next=normalizedRoute(path); if(stack.last()!=next){stack.add(next);onRoute(next)} }
    val current=stack.last()
    val lang=language(current)
    var menu by remember { mutableStateOf(false) }
    MaterialExpressiveTheme(colorScheme=scheme,motionScheme=if(reducedMotion) MotionScheme.standard() else MotionScheme.expressive()) {
        CompositionLocalProvider(LocalLayoutDirection provides if(lang=="ar") LayoutDirection.Rtl else LayoutDirection.Ltr) {
            Surface(Modifier.fillMaxSize(),color=scheme.background) {
                BoxWithConstraints(Modifier.fillMaxSize()) {
                    val wide=maxWidth>=900.dp
                    Column(Modifier.fillMaxSize()) {
                        Row(Modifier.fillMaxWidth().background(Color.White).padding(horizontal=16.dp,vertical=10.dp),
                            verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.SpaceBetween) {
                            TextButton(onClick={open(localized("/",lang))}) { Text("NAXA",style=MaterialTheme.typography.headlineSmall,color=green) }
                            if(wide) navPaths.take(5).drop(1).forEach { path-> TextButton(onClick={open(localized(path,lang))}) { Text(navLabel(path,lang)) } }
                            Row(verticalAlignment=Alignment.CenterVertically) {
                                TextButton(onClick={ if(stack.size>1) onBack() else open(localized("/",lang)) }) { Text("‹") }
                                TextButton(onClick={menu=!menu}) { Text(label(lang,"Menu","Menu","القائمة")) }
                                DropdownMenu(expanded=menu,onDismissRequest={menu=false}) {
                                    navPaths.forEach { path-> DropdownMenuItem(text={Text(navLabel(path,lang))},onClick={menu=false;open(localized(path,lang))}) }
                                    HorizontalDivider()
                                    listOf("fr","en","ar").forEach { l-> DropdownMenuItem(text={Text(l.uppercase())},onClick={menu=false;open(localized(current,l))}) }
                                }
                            }
                        }
                        HorizontalDivider()
                        NavDisplay(backStack=stack,modifier=Modifier.weight(1f),onBack={ if(stack.size>1) onBack() else open(localized("/",lang)) },entryProvider={ route ->
                            NavEntry(route) {
                                val l=language(route)
                                when(unlocalized(route)){
                                    "/" -> Home(l,::open)
                                    "/solutions/","/applications/" -> CatalogueScreen(l,unlocalized(route)=="/applications/",::open)
                                    "/contact/" -> ContactScreen(l,external)
                                    "/composer/" -> BuilderScreen(l,::open)
                                    else -> {
                                        val product=products.firstOrNull{unlocalized(route)=="/solutions/"+it.slug+"/"}
                                        EditorialPage(pages[route],product,l,::open,external)
                                    }
                                }
                            }
                        })
                        if(!wide) Row(Modifier.fillMaxWidth().background(Color.White),horizontalArrangement=Arrangement.SpaceEvenly) {
                            navPaths.take(2).plus("/contact/").forEach { path-> TextButton(onClick={open(localized(path,lang))}){Text(navLabel(path,lang))} }
                        }
                    }
                }
            }
        }
    }
}
@OptIn(ExperimentalResourceApi::class)
@Composable private fun Media(name:String,description:String,modifier:Modifier=Modifier,cover:Boolean=false) {
    val resource=Res.allDrawableResources[name]
    if(resource!=null) Image(painterResource(resource),description,modifier,contentScale=if(cover) ContentScale.Crop else ContentScale.Fit)
}
@Composable private fun PageFooter(lang:String,open:(String)->Unit){
    HorizontalDivider()
    TextButton(onClick={open(localized("/legal/",lang))}) { Text(label(lang,"Informations légales","Legal information","المعلومات القانونية")) }
    Text("© 2026 NAXA",style=MaterialTheme.typography.bodySmall)
}
@Composable private fun Home(lang:String,open:(String)->Unit){
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),verticalArrangement=Arrangement.spacedBy(24.dp)){
        Surface(color=green,contentColor=Color.White,shape=RoundedCornerShape(32.dp)){
            BoxWithConstraints(Modifier.fillMaxWidth().padding(24.dp)){
                if(maxWidth>=650.dp) Row(verticalAlignment=Alignment.CenterVertically){
                    Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(14.dp)){HeroText(lang,open)}
                    Media("hero","",Modifier.weight(1f).height(280.dp),true)
                } else Column(verticalArrangement=Arrangement.spacedBy(14.dp)){Media("hero","",Modifier.fillMaxWidth().height(180.dp),true);HeroText(lang,open)}
            }
        }
        Text(label(lang,"16 applications, cinq écosystèmes","16 applications, five ecosystems","16 تطبيقًا وخمس منظومات"),style=MaterialTheme.typography.headlineMedium)
        ecosystems.forEach { ecosystem ->
            OutlinedCard(modifier=Modifier.fillMaxWidth(),onClick={open(localized("/solutions/",lang))}){
                Column(Modifier.padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                    Text(ecosystem,style=MaterialTheme.typography.titleLarge)
                    catalogue(ecosystem=ecosystem).chunked(3).forEach{ chunk ->
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
                            chunk.forEach { product ->
                                Column(Modifier.weight(1f),horizontalAlignment=Alignment.CenterHorizontally){
                                    Media("logo_"+product.slug.replace("-","_"),product.name,Modifier.height(48.dp))
                                    TextButton(onClick={open(localized("/solutions/"+product.slug+"/",lang))}){Text(product.name)}
                                }
                            }
                        }
                    }
                }
            }
        }
        // The original home copy is retained in PageData; avoid obsolete 15-product claims in the new home.
        PageFooter(lang,open)
    }
}
@Composable private fun HeroText(lang:String,open:(String)->Unit){
    Text(label(lang,"Concevoir. Construire. Grandir.","Design. Build. Grow.","نصمم. نبني. ننمو."),style=MaterialTheme.typography.displayMedium)
    Text(label(lang,"Des solutions numériques conçues pour les réalités de votre métier.","Digital solutions designed for your business.","حلول رقمية مصممة لواقع أعمالك."),style=MaterialTheme.typography.titleLarge)
    Button(onClick={open(localized("/solutions/",lang))},colors=ButtonDefaults.buttonColors(containerColor=yellow,contentColor=ink)){Text(label(lang,"Découvrir nos solutions","Explore our solutions","اكتشف حلولنا"))}
}
@Composable private fun CatalogueScreen(lang:String,access:Boolean,open:(String)->Unit){
    var search by remember{mutableStateOf("")}
    var group by remember{mutableStateOf<String?>(null)}
    var filters by remember{mutableStateOf(false)}
    val results=products.filter{p->(group==null||p.ecosystem==group)&&(search.isBlank()||listOf(p.name,p.description,p.ecosystem,pages[localized("/solutions/"+p.slug+"/",lang)]?.description.orEmpty()).any{it.contains(search.trim(),true)})}
    Column(Modifier.fillMaxSize().padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
        Text(navLabel(if(access)"/applications/" else "/solutions/",lang),style=MaterialTheme.typography.headlineMedium)
        OutlinedTextField(value=search,onValueChange={search=it},modifier=Modifier.fillMaxWidth(),singleLine=true,label={Text(label(lang,"Rechercher","Search","بحث"))})
        OutlinedButton(onClick={filters=!filters}){Text(group?:label(lang,"Tous les écosystèmes","All ecosystems","جميع المنظومات"))}
        AnimatedVisibility(filters){Column{
            TextButton(onClick={group=null;filters=false}){Text(label(lang,"Tous","All","الكل"))}
            ecosystems.forEach{e->TextButton(onClick={group=e;filters=false}){Text(e)}}
        }}
        Text(results.size.toString())
        LazyVerticalGrid(columns=GridCells.Adaptive(260.dp),modifier=Modifier.weight(1f),horizontalArrangement=Arrangement.spacedBy(12.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
            items(results,key={it.slug}){p->
                Card(onClick={open(localized("/solutions/"+p.slug+"/",lang))},modifier=Modifier.fillMaxWidth()){
                    Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
                        Media("photo_"+p.slug.replace("-","_"),p.name,Modifier.fillMaxWidth().height(128.dp),true)
                        Media("logo_"+p.slug.replace("-","_"),p.name,Modifier.height(38.dp))
                        Text(p.ecosystem,color=green,style=MaterialTheme.typography.labelLarge)
                        Text(p.name,style=MaterialTheme.typography.headlineSmall)
                        Text(pages[localized("/solutions/"+p.slug+"/",lang)]?.description.orEmpty())
                    }
                }
            }
        }
    }
}
@Composable private fun EditorialPage(page:PageData?,product:Product?,lang:String,open:(String)->Unit,external:(String)->Unit){
    var search by remember{mutableStateOf("")}
    val searchable=page?.path?.let{unlocalized(it) in listOf("/assistance/","/carriere/","/academy/")}==true
    LazyColumn(Modifier.fillMaxSize().padding(20.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
        item{
            if(product!=null){
                Media("logo_"+product.slug.replace("-","_"),product.name,Modifier.height(60.dp))
                Text(product.ecosystem,color=green)
            }
            Text(page?.title?:label(lang,"Page introuvable","Page not found","الصفحة غير موجودة"),style=MaterialTheme.typography.displaySmall)
            if(product!=null) Media("photo_"+product.slug.replace("-","_"),product.name,Modifier.fillMaxWidth().height(240.dp),true)
            if(searchable) OutlinedTextField(value=search,onValueChange={search=it},label={Text(label(lang,"Rechercher","Search","بحث"))},modifier=Modifier.fillMaxWidth())
        }
        items(page?.blocks.orEmpty().filter{search.isBlank()||it.text.contains(search,true)}) { b ->
            Text(b.text,style=when(b.kind){"h1","h2"->MaterialTheme.typography.headlineMedium;"h3","h4","summary"->MaterialTheme.typography.titleLarge;else->MaterialTheme.typography.bodyLarge})
        }
        items(page?.links.orEmpty().filter{search.isBlank()||it.label.contains(search,true)}){link->TextButton(onClick={open(link.path)}){Text(link.label)}}
        item{PageFooter(lang,open)}
    }
}
@Composable private fun ContactScreen(lang:String,external:(String)->Unit){
    var name by remember{mutableStateOf("")}
    var message by remember{mutableStateOf("")}
    var email by remember{mutableStateOf("")}
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
        Text(navLabel("/contact/",lang),style=MaterialTheme.typography.displaySmall)
        OutlinedTextField(name,{name=it.take(120)},label={Text(label(lang,"Nom","Name","الاسم"))},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(email,{email=it.take(180)},label={Text("E-mail")},modifier=Modifier.fillMaxWidth())
        OutlinedTextField(message,{message=it.take(2000)},label={Text(label(lang,"Message","Message","الرسالة"))},modifier=Modifier.fillMaxWidth(),minLines=4)
        Text(label(lang,"Votre messagerie s’ouvrira. Aucun message n’est envoyé automatiquement.","Your email application will open. Nothing is sent automatically.","سيتم فتح تطبيق البريد دون إرسال تلقائي."))
        Button(enabled=name.isNotBlank()&&email.contains("@")&&message.isNotBlank(),onClick={external("contact@naxa.cm\n"+name+"\n"+email+"\n"+message)}){Text(label(lang,"Ouvrir ma messagerie","Open my email app","فتح البريد"))}
    }
}
@Composable private fun BuilderScreen(lang:String,open:(String)->Unit){
    var selected by remember{mutableStateOf(setOf<String>())}
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
        Text(navLabel("/composer/",lang),style=MaterialTheme.typography.displaySmall)
        ecosystems.forEach{e->Row(verticalAlignment=Alignment.CenterVertically){Checkbox(checked=e in selected,onCheckedChange={selected=if(it)selected+e else selected-e});Text(e)}}
        products.filter{it.ecosystem in selected}.forEach{p->TextButton(onClick={open(localized("/solutions/"+p.slug+"/",lang))}){Text(p.name)}}
    }
}
