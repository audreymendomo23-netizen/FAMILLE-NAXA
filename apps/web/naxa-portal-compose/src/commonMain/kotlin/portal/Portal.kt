package portal

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.Crossfade
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.ContentTransform
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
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

internal val green=Color(0xFF008C45)
internal val yellow=Color(0xFFFFCC00)
internal val ink=Color(0xFF14251B)
private val scheme=lightColorScheme(primary=green,onPrimary=Color.White,secondary=yellow,onSecondary=ink,background=Color(0xFFF9FAF7),surface=Color.White,onSurface=ink)
private val navPaths=listOf("/","/solutions/","/groupe/","/carriere/","/contact/","/applications/","/composer/","/academy/","/assistance/","/legal/")
private fun navLabel(path: String,lang: String)=when(path){
    "/"->label(lang,"Accueil","Home","الرئيسية")
    "/solutions/"->label(lang,"Solutions","Solutions","الحلول")
    "/applications/"->label(lang,"Applications","Applications","التطبيقات")
    else->pages[localized(path,lang)]?.title ?: path
}
@OptIn(ExperimentalMaterial3ExpressiveApi::class, ExperimentalSharedTransitionApi::class)
@Composable
fun Portal(initial: String, onRoute: (String)->Unit, onBack: ()->Unit, external: (String)->Unit, reducedMotion: Boolean=false) {
    val stack=remember { mutableStateListOf(normalizedRoute(initial)) }
    LaunchedEffect(initial) {
        val next=normalizedRoute(initial)
        if(stack.last()!=next){
            val index=stack.indexOfLast{it==next}
            if(index>=0) while(stack.lastIndex>index) stack.removeAt(stack.lastIndex)
            else stack.add(next)
        }
    }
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
                            TextButton(onClick={open(localized("/",lang))}) { Media("corporate","NAXA",Modifier.width(100.dp).height(34.dp)) }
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
                        SharedTransitionLayout(modifier=Modifier.weight(1f).fillMaxWidth()) {
                        CompositionLocalProvider(LocalPortalSharedScope provides if(reducedMotion) null else this@SharedTransitionLayout) {
                        NavDisplay(backStack=stack,modifier=Modifier.fillMaxSize(),
                            transitionSpec={ if(reducedMotion) ContentTransform(EnterTransition.None,ExitTransition.None) else ContentTransform(fadeIn(tween(280)),fadeOut(tween(220))) },
                            popTransitionSpec={ if(reducedMotion) ContentTransform(EnterTransition.None,ExitTransition.None) else ContentTransform(fadeIn(tween(280)),fadeOut(tween(220))) },onBack={ if(stack.size>1) onBack() else open(localized("/",lang)) },entryProvider={ route ->
                            NavEntry(route) {
                                val l=language(route)
                                when(unlocalized(route)){
                                    "/" -> ImmersiveHome(l,::open,reducedMotion)
                                    "/solutions/" -> CatalogueScreen(l,false,::open)
                                    "/applications/" -> AccessPage(l,::open,external)
                                    "/groupe/" -> AboutPage(pages[route],l,::open)
                                    "/carriere/" -> CareersPage(l,::open)
                                    "/academy/" -> AcademyPage(l,::open)
                                    "/assistance/" -> SupportPage(l,::open,external)
                                    "/legal/","/legal/confidentialite/" -> LegalPage(pages[route],l,::open)
                                    "/contact/" -> ContactPage(l,external)
                                    "/composer/" -> ComposerPage(l,::open)
                                    else -> {
                                        val product=products.firstOrNull{unlocalized(route)=="/solutions/"+it.slug+"/"}
                                        if(product!=null) ImmersiveProduct(pages[route],product,l,::open,external) else EditorialPage(pages[route],null,l,::open,external)
                                    }
                                }
                            }
                        })
                        }
                        }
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
@Composable internal fun Media(name:String,description:String,modifier:Modifier=Modifier,cover:Boolean=false) {
    val resource=Res.allDrawableResources[name]
    if(resource!=null) Image(painterResource(resource),description,modifier,contentScale=if(cover) ContentScale.Crop else ContentScale.Fit)
}
@Composable internal fun PageFooter(lang:String,open:(String)->Unit){
    HorizontalDivider()
    TextButton(onClick={open(localized("/legal/",lang))}) { Text(label(lang,"Informations légales","Legal information","المعلومات القانونية")) }
    Text("© 2026 NAXA",style=MaterialTheme.typography.bodySmall)
}
@Composable private fun CatalogueScreen(lang:String,access:Boolean,open:(String)->Unit){
    var search by remember{mutableStateOf("")}
    var group by remember{mutableStateOf<String?>(null)}
    var filters by remember{mutableStateOf(false)}
    val results=products.filter{p->(group==null||p.ecosystem==group)&&(search.isBlank()||listOf(p.name,p.description,p.ecosystem,p.sector,pages[localized("/solutions/"+p.slug+"/",lang)]?.description.orEmpty()).any{it.contains(search.trim(),true)})}
    LazyVerticalGrid(columns=GridCells.Adaptive(300.dp),modifier=Modifier.fillMaxSize().padding(horizontal=20.dp),contentPadding=PaddingValues(top=20.dp,bottom=24.dp),horizontalArrangement=Arrangement.spacedBy(20.dp),verticalArrangement=Arrangement.spacedBy(24.dp)){
        item(span={GridItemSpan(maxLineSpan)}){CatalogueOpening(lang)}
        item(span={GridItemSpan(maxLineSpan)}){
            Column(verticalArrangement=Arrangement.spacedBy(12.dp)){
                OutlinedTextField(value=search,onValueChange={search=it},modifier=Modifier.fillMaxWidth(),singleLine=true,label={Text(label(lang,"Rechercher une solution ou un métier","Search by solution or profession","ابحث عن حل أو مهنة"))})
                OutlinedButton(onClick={filters=!filters}){Text(group?:label(lang,"Tous les écosystèmes","All ecosystems","جميع المنظومات"))}
                AnimatedVisibility(filters){Column{
                    TextButton(onClick={group=null;filters=false}){Text(label(lang,"Tous","All","الكل"))}
                    ecosystems.forEach{e->TextButton(onClick={group=e;filters=false}){Text(e)}}
                }}
                Text(results.size.toString()+" "+label(lang,"solutions","solutions","حلول"),style=MaterialTheme.typography.titleMedium)
            }
        }
        items(results,key={it.slug}){p->CatalogueFeature(p,lang,open)}
        item(span={GridItemSpan(maxLineSpan)}){Column{PageFooter(lang,open)}}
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
