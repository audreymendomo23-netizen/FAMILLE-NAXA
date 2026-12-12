package portal

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
    val angle=if(reducedMotion||selected!=null) 0f else {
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
                    Text(selected?.name?:"NAXA",color=Color.White,fontSize=if(side<450.dp)26.sp else 42.sp,fontWeight=FontWeight.Bold)
                    Text(selected?.ecosystem?: "16",color=mint,style=MaterialTheme.typography.labelLarge)
                    if(selected!=null) TextButton(onClick={selected?.let{open(target(it,lang))}}){Text(label(lang,"Découvrir","Explore","اكتشف"),color=yellow)}
                }
                products.forEachIndexed{i,p->
                    val theta=(i*360.0/products.size+angle)*PI/180
                    val x=center+radius*cos(theta).toFloat()-node/2
                    val y=center+radius*sin(theta).toFloat()-node/2
                    Surface(onClick={selected=p},modifier=Modifier.offset(x,y).size(node),shape=CircleShape,color=if(selected==p)yellow else Color.White,tonalElevation=0.dp){
                        Box(Modifier.fillMaxSize().padding(5.dp),contentAlignment=Alignment.Center){
                            if(p.slug=="agricolte") Text("AGRI",color=green,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.labelSmall)
                            else Media("logo_"+slug(p),p.name,Modifier.fillMaxSize())
                        }
                    }
                }
            }
            if(selected!=null) TextButton(onClick={selected=null}){Text(label(lang,"Voir tout l’écosystème","View the ecosystem","عرض المنظومة"),color=mint)}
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
                    else Media("logo_"+slug(p),p.name,Modifier.fillMaxSize())
                }
            }
        }
        Text(p.ecosystem,color=tone,style=MaterialTheme.typography.labelLarge)
        Text(p.name,style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.SemiBold)
        Text(description(p,lang),style=MaterialTheme.typography.bodyMedium)
        HorizontalDivider()
    }
}
@Composable internal fun ImmersiveProduct(page:PageData?,p:Product,lang:String,open:(String)->Unit){
    val tone=accent(p)
    val blocks=page?.blocks.orEmpty()
    Column(Modifier.fillMaxSize().background(paper).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(24.dp)){
        BoxWithConstraints(Modifier.fillMaxWidth().background(tone)){
            val wide=maxWidth>=720.dp
            if(wide) Row(Modifier.fillMaxWidth().padding(36.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(24.dp)){
                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(16.dp)){ProductIntro(p,lang,open)}
                if(p.slug!="agricolte") Media("photo_"+slug(p),p.name,Modifier.weight(1f).height(400.dp).clip(RoundedCornerShape(32.dp)),true)
            }else Column(Modifier.fillMaxWidth().padding(24.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
                if(p.slug!="agricolte") Media("photo_"+slug(p),p.name,Modifier.fillMaxWidth().height(240.dp).clip(RoundedCornerShape(24.dp)),true)
                ProductIntro(p,lang,open)
            }
        }
        Column(Modifier.fillMaxWidth().padding(horizontal=24.dp),verticalArrangement=Arrangement.spacedBy(20.dp)){
            // Preserve original editorial content; vary the hierarchy according to its original headings.
            blocks.forEach{b->
                when(b.kind){
                    "h1" -> if(b.text!=p.name) Text(b.text,style=MaterialTheme.typography.headlineLarge)
                    "h2","h3","h4" -> { Spacer(Modifier.height(8.dp));Text(b.text,color=tone,style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.SemiBold) }
                    "summary" -> Text(b.text,style=MaterialTheme.typography.titleLarge)
                    else -> Text(b.text,style=MaterialTheme.typography.bodyLarge)
                }
            }
            page?.links.orEmpty().forEach{link->TextButton(onClick={open(link.path)}){Text(link.label)}}
            PageFooter(lang,open)
        }
    }
}
@Composable private fun ProductIntro(p:Product,lang:String,open:(String)->Unit){
    if(p.slug!="agricolte") Surface(color=Color.White,shape=RoundedCornerShape(16.dp)){
        Media("logo_"+slug(p),p.name,Modifier.width(170.dp).height(65.dp).padding(10.dp))
    }
    Text(p.ecosystem,color=mint,style=MaterialTheme.typography.labelLarge)
    Text(p.name,color=Color.White,style=MaterialTheme.typography.displayMedium,fontWeight=FontWeight.Bold)
    Text(description(p,lang),color=Color.White,style=MaterialTheme.typography.titleLarge)
    Button(onClick={open(localized("/contact/",lang))},colors=ButtonDefaults.buttonColors(containerColor=yellow,contentColor=ink)){Text(label(lang,"Contacter NAXA","Contact NAXA","اتصل بـ NAXA"))}
}
