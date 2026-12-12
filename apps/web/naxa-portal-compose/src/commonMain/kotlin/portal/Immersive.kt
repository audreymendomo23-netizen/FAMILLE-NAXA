package portal

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.*

private val night=Color(0xFF081C14)
private val mint=Color(0xFFB8F0CA)
private val paper=Color(0xFFF5F7F0)
private val glass=Color.White.copy(alpha=.12f)
private fun slug(p:Product)=p.slug.replace("-","_")
private fun target(p:Product,l:String)=localized("/solutions/"+p.slug+"/",l)
private fun description(p:Product,l:String)=pages[target(p,l)]?.description?:p.description
private fun accent(p:Product)=when(p.ecosystem){"ERP"->Color(0xFF126A43);"Fintech"->Color(0xFF264E73);"EdTech"->Color(0xFF4A3984);"AgriTech"->Color(0xFF38632A);else->Color(0xFF173F36)}
@Composable private fun SectionTitle(kicker:String,title:String){
    Text(kicker,style=MaterialTheme.typography.labelLarge,color=green,fontWeight=FontWeight.Bold)
    Text(title,style=MaterialTheme.typography.displaySmall,fontWeight=FontWeight.SemiBold)
}
@Composable internal fun ImmersiveHome(lang:String,open:(String)->Unit,reducedMotion:Boolean){
    Column(Modifier.fillMaxSize().background(paper).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(32.dp)){
        BoxWithConstraints(Modifier.fillMaxWidth().background(night)){
            val wide=maxWidth>=760.dp
            val heroHeight=if(wide) 570.dp else 530.dp
            Box(Modifier.fillMaxWidth().height(heroHeight)){
                Media("hero","",Modifier.fillMaxSize(),true)
                Box(Modifier.fillMaxSize().background(Brush.horizontalGradient(listOf(night.copy(alpha=.97f),night.copy(alpha=.75f),night.copy(alpha=.18f)))))
                Column(Modifier.align(Alignment.CenterStart).widthIn(max=720.dp).padding(if(wide)48.dp else 24.dp),verticalArrangement=Arrangement.spacedBy(20.dp)){
                    Text("NAXA  /  AFRICA",color=mint,style=MaterialTheme.typography.labelLarge)
                    Text(label(lang,"Concevoir.\nConstruire.\nGrandir.","Design.\nBuild.\nGrow.","نصمم.\nنبني.\nننمو."),color=Color.White,fontSize=if(wide)68.sp else 48.sp,lineHeight=if(wide)72.sp else 52.sp,fontWeight=FontWeight.Bold)
                    Text(label(lang,"Des solutions numériques conçues pour les réalités de votre métier.","Digital solutions designed for your business.","حلول رقمية مصممة لواقع أعمالك."),color=Color.White,style=MaterialTheme.typography.titleLarge)
                    Surface(color=glass,shape=RoundedCornerShape(28.dp),modifier=Modifier.border(1.dp,Color.White.copy(alpha=.28f),RoundedCornerShape(28.dp))){
                        Row(Modifier.padding(8.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
                            Button(onClick={open(localized("/solutions/",lang))},colors=ButtonDefaults.buttonColors(containerColor=yellow,contentColor=ink)){Text(label(lang,"Découvrir","Explore","اكتشف"))}
                            TextButton(onClick={open(localized("/groupe/",lang))}){Text(label(lang,"NAXA","About NAXA","عن NAXA"),color=Color.White)}
                        }
                    }
                }
            }
        }
        Column(Modifier.fillMaxWidth().padding(horizontal=24.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
            SectionTitle("01 / NAXA",label(lang,"Un écosystème vivant","A living ecosystem","منظومة حية"))
            Text(label(lang,"16 applications, cinq écosystèmes.","16 applications, five ecosystems.","16 تطبيقًا وخمس منظومات."),style=MaterialTheme.typography.titleLarge)
        }
        OrbitalShowcase(lang,open,reducedMotion)
        Column(Modifier.fillMaxWidth().padding(horizontal=24.dp),verticalArrangement=Arrangement.spacedBy(20.dp)){
            SectionTitle("02 / NAXA",label(lang,"Des solutions pour chaque métier","Solutions for every business","حلول لكل نشاط"))
            ecosystems.forEachIndexed{ i,e->
                EcosystemBand(e,i,lang,open)
            }
            PageFooter(lang,open)
        }
    }
}
@Composable private fun OrbitalShowcase(lang:String,open:(String)->Unit,reducedMotion:Boolean){
    var selected by remember{mutableStateOf<Product?>(null)}
    val angle=if(reducedMotion) 0f else {
        val transition=rememberInfiniteTransition(label="orbit")
        transition.animateFloat(0f,360f,infiniteRepeatable(tween(90000,easing=LinearEasing)),label="rotation").value
    }
    BoxWithConstraints(Modifier.fillMaxWidth().background(night).padding(vertical=20.dp)){
        val side=minOf(maxWidth,680.dp)
        val node=if(side<450.dp)48.dp else 76.dp
        val radius=side*.39f
        val center=side/2
        Column(Modifier.fillMaxWidth(),horizontalAlignment=Alignment.CenterHorizontally){
            Box(Modifier.size(side)){
                Canvas(Modifier.fillMaxSize()){
                    drawCircle(mint.copy(alpha=.18f),radius=size.minDimension*.39f,style=androidx.compose.ui.graphics.drawscope.Stroke(width=1.dp.toPx()))
                    drawCircle(mint.copy(alpha=.08f),radius=size.minDimension*.25f,style=androidx.compose.ui.graphics.drawscope.Stroke(width=1.dp.toPx()))
                    products.forEachIndexed{i,_->
                        val theta=(i*360.0/products.size+angle)*PI/180
                        val end=Offset(size.width/2+cos(theta).toFloat()*size.minDimension*.39f,size.height/2+sin(theta).toFloat()*size.minDimension*.39f)
                        drawLine(mint.copy(alpha=.12f),Offset(size.width/2,size.height/2),end)
                    }
                }
                Column(Modifier.align(Alignment.Center),horizontalAlignment=Alignment.CenterHorizontally){
                    if(selected==null){
                        Media("corporate","NAXA",Modifier.width(if(side<450.dp)100.dp else 150.dp).height(48.dp))
                        Text("16",color=mint,style=MaterialTheme.typography.labelLarge)
                    }
                }
                products.forEachIndexed{i,p->
                    val theta=(i*360.0/products.size+angle)*PI/180
                    val interaction=remember(p.slug){MutableInteractionSource()}
                    val hovered by interaction.collectIsHoveredAsState()
                    val chosen=selected==p
                    val centerBlend by animateFloatAsState(if(chosen)1f else 0f,animationSpec=tween(if(reducedMotion)0 else 480),label="orbit-center")
                    val sizeBoost by animateFloatAsState(if(chosen)1.45f else if(hovered)1.18f else 1f,animationSpec=tween(if(reducedMotion)0 else 200),label="orbit-hover")
                    val n=node*sizeBoost
                    val x=center+radius*cos(theta).toFloat()*(1f-centerBlend)-n/2
                    val y=center+radius*sin(theta).toFloat()*(1f-centerBlend)-n/2
                    Surface(onClick={if(chosen)open(target(p,lang))else selected=p},modifier=Modifier.offset(x,y).size(n).hoverable(interaction),shape=CircleShape,color=if(chosen)yellow else Color.White,tonalElevation=0.dp){
                        Box(Modifier.fillMaxSize().padding(5.dp),contentAlignment=Alignment.Center){
                            if(p.slug=="agricolte") Text("AGRI",color=green,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.labelSmall)
                            else Media("logo_"+slug(p),p.name,Modifier.fillMaxSize())
                        }
                    }
                }
            }
            selected?.let{p->
                Text(p.name,color=Color.White,style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold)
                Text(p.ecosystem,color=mint,style=MaterialTheme.typography.labelLarge)
                Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                    Button(onClick={open(target(p,lang))},colors=ButtonDefaults.buttonColors(containerColor=yellow,contentColor=ink)){Text(label(lang,"Découvrir","Explore","اكتشف"))}
                    TextButton(onClick={selected=null}){Text(label(lang,"Retour","Back","رجوع"),color=mint)}
                }
            }
            // Stationary alternative for keyboard access, dense small screens and motion preferences.
            TextButton(onClick={open(localized("/solutions/",lang))}){Text(label(lang,"Toutes les applications","All applications","جميع التطبيقات"),color=Color.White)}
        }
    }
}
@Composable private fun EcosystemBand(e:String,i:Int,lang:String,open:(String)->Unit){
    val group=catalogue(ecosystem=e)
    val lead=group.first()
    val tone=accent(lead)
    Surface(color=tone,contentColor=Color.White,shape=RoundedCornerShape(24.dp)){
        BoxWithConstraints(Modifier.fillMaxWidth().padding(22.dp)){
            val wide=maxWidth>=650.dp
            if(wide) Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(24.dp)){
                if(i%2==0 && lead.slug!="agricolte") Media("photo_"+slug(lead),lead.name,Modifier.weight(1f).height(220.dp).clip(RoundedCornerShape(18.dp)),true)
                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(12.dp)){BandCopy(e,group,lang,open)}
                if(i%2!=0 && lead.slug!="agricolte") Media("photo_"+slug(lead),lead.name,Modifier.weight(1f).height(220.dp).clip(RoundedCornerShape(18.dp)),true)
            }else Column(verticalArrangement=Arrangement.spacedBy(12.dp)){
                if(lead.slug!="agricolte") Media("photo_"+slug(lead),lead.name,Modifier.fillMaxWidth().height(150.dp).clip(RoundedCornerShape(18.dp)),true)
                BandCopy(e,group,lang,open)
            }
        }
    }
}
@Composable private fun BandCopy(e:String,group:List<Product>,lang:String,open:(String)->Unit){
    Text(e,style=MaterialTheme.typography.headlineLarge,fontWeight=FontWeight.Bold)
    Text(group.size.toString(),color=mint,style=MaterialTheme.typography.displaySmall)
    group.forEach{p->TextButton(onClick={open(target(p,lang))}){Text(p.name,color=Color.White)}}
}
@Composable internal fun CatalogueFeature(p:Product,lang:String,open:(String)->Unit){
    val tone=accent(p)
    Column(Modifier.fillMaxWidth().clickable{open(target(p,lang))},verticalArrangement=Arrangement.spacedBy(9.dp)){
        Box(Modifier.fillMaxWidth().height(if(p.slug in listOf("naxa","jobly","loyable","agricolte"))220.dp else 160.dp).clip(RoundedCornerShape(20.dp)).background(tone)){
            if(p.slug!="agricolte") Media("photo_"+slug(p),p.name,Modifier.fillMaxSize(),true)
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color.Transparent,night.copy(alpha=.72f)))))
            Surface(Modifier.align(Alignment.BottomStart).padding(12.dp),color=Color.White,shape=RoundedCornerShape(12.dp)){
                Box(Modifier.width(116.dp).height(44.dp).padding(6.dp),contentAlignment=Alignment.Center){
                    if(p.slug=="agricolte") Text("AGRICOLTE",color=green,fontWeight=FontWeight.Bold)
                    else Media("logo_"+slug(p),p.name,Modifier.fillMaxSize().portalShared("product-logo-"+p.slug))
                }
            }
        }
        Text(p.ecosystem,color=tone,style=MaterialTheme.typography.labelLarge)
        Text(p.name,modifier=Modifier.portalShared("product-name-"+p.slug),style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.SemiBold)
        Text(description(p,lang),style=MaterialTheme.typography.bodyMedium)
        HorizontalDivider()
    }
}
private val captureProducts=setOf("widemeet","grillad","zipple","naxa-security","bootik","cotiz","loyable","jobly")
private val fixtureProducts=setOf("loyable","jobly")
@Composable private fun ProductVisual(p:Product,lang:String,modifier:Modifier){
    Column(modifier,verticalArrangement=Arrangement.spacedBy(4.dp)){
        if(p.slug in captureProducts){
            Surface(color=Color.White,shape=RoundedCornerShape(12.dp)){
                Media("capture_"+slug(p),p.name,Modifier.fillMaxWidth().aspectRatio(16f/9f).padding(6.dp))
            }
            if(p.slug in fixtureProducts)Text(label(lang,"Données d’exemple","Example data","بيانات توضيحية"),style=MaterialTheme.typography.labelSmall,color=Color.White)
        }else if(p.slug!="agricolte") Media("photo_"+slug(p),p.name,Modifier.fillMaxWidth().aspectRatio(16f/10f).clip(RoundedCornerShape(16.dp)),true)
    }
}
@Composable internal fun ImmersiveProduct(page:PageData?,p:Product,lang:String,open:(String)->Unit,external:(String)->Unit){
    val tone=accent(p)
    val blocks=page?.blocks.orEmpty()
    val opening=blocks.filter{it.kind=="p"}.take(2).map{it.text}
    var active by remember(p.slug){mutableStateOf(-1)}
    val groups=remember(page){
        val result=mutableListOf<Pair<String,List<Block>>>()
        var heading=label(lang,"Présentation","Overview","نظرة عامة")
        var items=mutableListOf<Block>()
        blocks.forEach{b->
            if(b.kind=="h2"){
                if(items.isNotEmpty())result.add(heading to items.toList())
                heading=b.text;items=mutableListOf()
            }else if(b.text !in opening && b.text!=p.name)items.add(b)
        }
        if(items.isNotEmpty())result.add(heading to items.toList())
        result.toList()
    }
    Column(Modifier.fillMaxSize().background(paper).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(22.dp)){
        BoxWithConstraints(Modifier.fillMaxWidth().background(night)){
            val wide=maxWidth>=720.dp
            if(wide) Row(Modifier.fillMaxWidth().padding(36.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(28.dp)){
                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(12.dp)){ProductIntro(p,lang,opening,open,true)}
                if(p.slug!="agricolte")ProductVisual(p,lang,Modifier.weight(1f))
            }else Column(Modifier.fillMaxWidth().padding(20.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
                ProductIntro(p,lang,opening,open,false)
                if(p.slug!="agricolte")ProductVisual(p,lang,Modifier.fillMaxWidth())
            }
        }
        Column(Modifier.fillMaxWidth().padding(horizontal=20.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
            if(groups.isNotEmpty()){
                var menu by remember{mutableStateOf(false)}
                Box{
                    OutlinedButton(onClick={menu=true}){Text(if(active in groups.indices)groups[active].first else label(lang,"Explorer les rubriques","Explore sections","استكشف الأقسام"))}
                    DropdownMenu(expanded=menu,onDismissRequest={menu=false}){
                        DropdownMenuItem(text={Text(label(lang,"Toutes les rubriques","All sections","جميع الأقسام"))},onClick={active=-1;menu=false})
                        groups.forEachIndexed{i,g->DropdownMenuItem(text={Text(g.first)},onClick={active=i;menu=false})}
                    }
                }
            }
            groups.filterIndexed{i,_->active<0||i==active}.forEachIndexed{i,(title,content)->
                Text(title,color=tone,style=MaterialTheme.typography.headlineMedium,fontWeight=FontWeight.Bold)
                Surface(color=if(i%2==0)Color.White else tone.copy(alpha=.07f),shape=RoundedCornerShape(20.dp)){
                    Column(Modifier.fillMaxWidth().padding(20.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
                        content.forEach{b->Text(b.text,style=if(b.kind in listOf("h3","h4","summary"))MaterialTheme.typography.titleLarge else MaterialTheme.typography.bodyLarge)}
                    }
                }
            }
            ProductAccessSection(p,lang,open,external)
            page?.links.orEmpty().forEach{link->TextButton(onClick={open(link.path)}){Text(link.label)}}
            PageFooter(lang,open)
        }
    }
}
@Composable private fun ProductIntro(p:Product,lang:String,opening:List<String>,open:(String)->Unit,wide:Boolean){
    if(p.slug!="agricolte") Surface(color=Color.White,shape=RoundedCornerShape(12.dp)){
        Media("logo_"+slug(p),p.name,Modifier.width(150.dp).height(48.dp).padding(7.dp).portalShared("product-logo-"+p.slug))
    }
    Text(p.name,modifier=Modifier.portalShared("product-name-"+p.slug),color=Color.White,fontSize=if(wide)48.sp else 32.sp,lineHeight=if(wide)54.sp else 38.sp,fontWeight=FontWeight.Bold)
    Text(opening.firstOrNull()?:description(p,lang),color=Color.White,fontSize=if(wide)40.sp else 25.sp,lineHeight=if(wide)46.sp else 30.sp,fontWeight=FontWeight.Medium)
    opening.getOrNull(1)?.let{Text(it,color=Color.White,style=if(wide)MaterialTheme.typography.titleLarge else MaterialTheme.typography.bodyLarge)}
    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
        Button(onClick={open(localized("/contact/",lang))},colors=ButtonDefaults.buttonColors(containerColor=yellow,contentColor=ink)){Text(label(lang,"Demander un devis","Request a quote","اطلب عرض سعر"))}
        TextButton(onClick={open(localized("/applications/",lang))}){Text(label(lang,"Accès","Access","الوصول"),color=Color.White)}
    }
}

@Composable private fun ProductAccessSection(p:Product,lang:String,open:(String)->Unit,external:(String)->Unit){
    var annual by remember(p.slug){mutableStateOf(false)}
    val plans=tariffs.filter{it.slug==p.slug}
    if(plans.isNotEmpty()){
        Text(label(lang,"Offres et tarifs","Plans and prices","العروض والأسعار"),style=MaterialTheme.typography.headlineMedium)
        Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)){
            FilterChip(selected=!annual,onClick={annual=false},label={Text(label(lang,"Mensuel","Monthly","شهري"))})
            FilterChip(selected=annual,onClick={annual=true},label={Text(label(lang,"Annuel","Annual","سنوي"))})
        }
        plans.forEach{plan->
            Surface(color=Color.White,shape=RoundedCornerShape(20.dp)){
                Row(Modifier.fillMaxWidth().padding(18.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.SpaceBetween){
                    Text(plan.name,style=MaterialTheme.typography.titleMedium,modifier=Modifier.weight(1f))
                    Text((if(annual)plan.annual else plan.monthly).toString()+" FCFA",color=green,fontWeight=FontWeight.Bold)
                }
            }
        }
    }
    Surface(color=accent(p),contentColor=Color.White,shape=RoundedCornerShape(24.dp)){
        Column(Modifier.fillMaxWidth().padding(24.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
            Text(label(lang,"Accéder à "+p.name,"Access "+p.name,"الوصول إلى "+p.name),style=MaterialTheme.typography.headlineMedium)
            val web=knownWebEntries[p.slug]
            if(web!=null){
                Text(label(lang,"Accès Web connu — version commerciale non certifiée.","Known web access — commercial release not certified.","رابط ويب معروف، الإصدار التجاري غير معتمد."))
                Button(onClick={external(web)},colors=ButtonDefaults.buttonColors(containerColor=yellow,contentColor=ink)){Text(label(lang,"Ouvrir l’application Web","Open web application","فتح تطبيق الويب"))}
            }else Text(label(lang,"Contactez-nous pour connaître la disponibilité.","Contact us to confirm availability.","تواصل معنا للتحقق من التوفر."))
            TextButton(onClick={open(localized("/academy/"+p.slug+"/",lang))}){Text(label(lang,"Préparer la prise en main","Explore the guide","استكشف الدليل"),color=Color.White)}
            TextButton(onClick={open(localized("/contact/",lang))}){Text(label(lang,"Demander une présentation","Request a presentation","اطلب عرضًا"),color=Color.White)}
        }
    }
    val related=products.filter{it.slug!=p.slug&&it.ecosystem==p.ecosystem}
    if(related.isNotEmpty()){
        Text(label(lang,"Solutions complémentaires","Related solutions","حلول مكملة"),style=MaterialTheme.typography.headlineMedium)
        related.forEach{other->TextButton(onClick={open(target(other,lang))}){Text(other.name)}}
    }
}

@Composable internal fun CatalogueOpening(lang:String){
    BoxWithConstraints(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(night)){
        val wide=maxWidth>=720.dp
        if(wide) Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
            Column(Modifier.weight(1f).padding(34.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){CatalogueOpeningText(lang,true)}
            Media("photo_my_naxa","",Modifier.weight(1f).height(340.dp),true)
        }else Column(Modifier.fillMaxWidth()){
            Column(Modifier.padding(22.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){CatalogueOpeningText(lang,false)}
            Media("photo_my_naxa","",Modifier.fillMaxWidth().height(170.dp),true)
        }
    }
}
@Composable private fun CatalogueOpeningText(lang:String,wide:Boolean){
    Text("NAXA / 16",color=mint,style=MaterialTheme.typography.labelLarge)
    Text(label(lang,"Nos solutions,\nvos ambitions.","Our solutions,\nyour ambitions.","حلولنا،\nطموحاتكم."),color=Color.White,fontSize=if(wide)48.sp else 34.sp,lineHeight=if(wide)54.sp else 39.sp,fontWeight=FontWeight.Bold)
    Text(label(lang,"Des outils conçus pour répondre aux besoins de votre métier. Découvrez les solutions adaptées à votre activité.","Tools designed for your business needs. Discover the solutions suited to your activity.","أدوات مصممة لتلبية احتياجات أعمالك. اكتشف الحلول المناسبة لنشاطك."),color=Color.White,style=MaterialTheme.typography.titleMedium)
}
