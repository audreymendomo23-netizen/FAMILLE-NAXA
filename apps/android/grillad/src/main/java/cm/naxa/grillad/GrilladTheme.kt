package cm.naxa.grillad
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.BorderStroke
import androidx.compose.ui.graphics.luminance
import androidx.compose.foundation.background
import androidx.compose.ui.graphics.Brush
import androidx.compose.animation.core.*
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.runtime.getValue
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
// Material 3 components retain the approved institutional palette on every supported Android.
@Composable internal fun GrilladTheme(dark:Boolean,content:@Composable ()->Unit){
 val scheme=if(dark)GrilladEmberDark else GrilladEmberLight
 val typography=androidx.compose.runtime.remember{grilladTypography()}
 MaterialTheme(colorScheme=scheme,typography=typography,shapes=Shapes(extraSmall=RoundedCornerShape(8.dp),small=RoundedCornerShape(12.dp),medium=RoundedCornerShape(16.dp),large=RoundedCornerShape(22.dp),extraLarge=RoundedCornerShape(28.dp))){
  Surface(Modifier.fillMaxSize(),color=scheme.background,contentColor=scheme.onBackground,content=content)
 }
}
@Composable internal fun GrilladHero(ca:Long,target:Long,tr:(String)->String={it}){
 val motion=grilladDecorativeMotion()
 val ratio=if(target>0)(ca.toDouble()/target).coerceIn(0.0,1.0).toFloat()else 0f
 val animated by animateFloatAsState(targetValue=ratio,animationSpec=if(motion)spring(dampingRatio=Spring.DampingRatioNoBouncy,stiffness=Spring.StiffnessLow)else snap(),label="grillad-target")
 val c=MaterialTheme.colorScheme
 val progressColor=GrilladAtelier.ember
 Surface(Modifier.fillMaxWidth(),color=GrilladAtelier.burgundy,contentColor=Color.White,shape=RoundedCornerShape(24.dp)){
  Column(Modifier.fillMaxWidth().padding(20.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
   Text(tr("Chiffre d’affaires"),style=MaterialTheme.typography.labelLarge)
   Text("${ca} F",style=MaterialTheme.typography.headlineLarge,fontWeight=FontWeight.Bold)
   if(target>0){Text(tr("Objectif")+" : $target F");LinearProgressIndicator(progress={animated.coerceIn(0f,1f)},modifier=Modifier.fillMaxWidth(),color=progressColor,trackColor=Color.White.copy(alpha=.24f))}
   else Text(tr("Objectif non défini"),style=MaterialTheme.typography.bodySmall,color=Color.White)
  }
 }
}
@Composable internal fun GrilladMetric(label:String,value:String,modifier:Modifier=Modifier){OutlinedCard(modifier.grilladScrollReveal(),colors=CardDefaults.outlinedCardColors(containerColor=MaterialTheme.colorScheme.surface),border=BorderStroke(1.dp,MaterialTheme.colorScheme.outlineVariant)){Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){Text(label,style=MaterialTheme.typography.labelMedium);Text(value,style=MaterialTheme.typography.titleLarge,fontWeight=FontWeight.SemiBold)}}}

@Composable internal fun GrilladAuthHero(subtitle:String,photoDescription:String="Grillade sur braises",tr:(String)->String={it}){
 val c=MaterialTheme.colorScheme
 val config=androidx.compose.ui.platform.LocalConfiguration.current
 val compact=androidx.compose.ui.platform.LocalDensity.current.fontScale>1.3f||config.screenHeightDp<600
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(4.dp)){
  GrilladAuthPhoto(photoDescription,tr)
  Column(Modifier.fillMaxWidth().padding(horizontal=4.dp),verticalArrangement=Arrangement.spacedBy(2.dp)){
   GrilladBrandMark(light=c.surface.luminance()<0.5f,compact=true)
   Text(subtitle,style=if(compact)MaterialTheme.typography.bodyMedium else MaterialTheme.typography.titleMedium)
  }
 }
}

// Three low-opacity wisps drawn independently of the original bitmap.
@Composable internal fun GrilladAuthSteam(modifier:Modifier){
 val phase=remember{Animatable(0f)}
 LaunchedEffect(Unit){phase.animateTo(1f,tween(2200,easing=LinearEasing))}
 Canvas(modifier){
  val p=phase.value
  if(p>=1f)return@Canvas
  val envelope=kotlin.math.sin(p*Math.PI).toFloat().coerceAtLeast(0f)
  val sx=size.width/516f;val sy=size.height/387f
  for(i in 0..2){
   val t=(p+i/3f)%1f
   val opacity=(kotlin.math.sin(t*Math.PI).toFloat().coerceAtLeast(0f))*0.14f*envelope
   val x=(239f+i*17f+8f*kotlin.math.sin(t*6.28318f))*sx
   val y=(171f-39f*t-i*4f)*sy
   val path=Path().apply{moveTo(x,y);cubicTo(x-15*sx,y-22*sy,x+17*sx,y-33*sy,x+5*sx,y-53*sy);cubicTo(x-9*sx,y-73*sy,x-15*sx,y-88*sy,x+6*sx,y-109*sy)}
   drawPath(path,Color(0xFFFFF8ED).copy(alpha=opacity*.22f),style=Stroke(width=15*sx,cap=StrokeCap.Round))
   drawPath(path,Color(0xFFFFF8ED).copy(alpha=opacity*.45f),style=Stroke(width=9*sx,cap=StrokeCap.Round))
   drawPath(path,Color(0xFFFFF8ED).copy(alpha=opacity*.55f),style=Stroke(width=4*sx,cap=StrokeCap.Round))
  }
 }
}

/** One to four columns according to available content width and text scale. */
@Composable internal fun GrilladAdaptiveMetrics(metrics:List<Pair<String,String>>){
 BoxWithConstraints(Modifier.fillMaxWidth()){
  val fontScale=androidx.compose.ui.platform.LocalDensity.current.fontScale
  val columns=when{fontScale>1.2f->1;maxWidth>=720.dp->4;maxWidth>=540.dp->3;maxWidth>=360.dp->2;else->1}
  Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
   metrics.chunked(columns).forEach{group->
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
     group.forEach{(label,value)->GrilladMetric(label,value,Modifier.weight(1f))}
     repeat(columns-group.size){Spacer(Modifier.weight(1f))}
    }
   }
  }
 }
}

/** Official Material Symbols Rounded, static weight 400, bundled for offline use. */
@Composable internal fun GrilladBetaTabIcon(destination:String,description:String?=null){
 val res=when(destination){
  "Accueil"->R.drawable.grillad_symbol_home
  "Vente","Ventes"->R.drawable.grillad_symbol_shopping_cart
  "Préparations"->R.drawable.grillad_symbol_skillet
  "Activité","Rapports","Prévisions","Point journalier"->R.drawable.grillad_symbol_monitoring
  "Équipe"->R.drawable.grillad_symbol_group
  "Notifications"->R.drawable.grillad_symbol_notifications
  "Vidéosurveillance"->R.drawable.grillad_symbol_videocam
  "ZIPPLE Connect"->R.drawable.grillad_symbol_link
  "Abonnement","Caisse","Dépenses","Achats"->R.drawable.grillad_symbol_credit_card
  "Profil"->R.drawable.grillad_symbol_person
  "Assistance"->R.drawable.grillad_symbol_support_agent
  "Paramètres"->R.drawable.grillad_symbol_settings
  "Sauvegarde"->R.drawable.grillad_symbol_backup
  "Parrainage"->R.drawable.grillad_symbol_person_add
  "Horaires de service"->R.drawable.grillad_symbol_schedule
  "Points de vente","Catalogue"->R.drawable.grillad_symbol_storefront
  "Politique de présence"->R.drawable.grillad_symbol_verified_user
  "Actions"->R.drawable.grillad_symbol_more_vert
  "Menu"->R.drawable.grillad_symbol_menu
  "Alerte"->R.drawable.grillad_symbol_warning
  else->R.drawable.grillad_symbol_info
 }
 Icon(painterResource(res),contentDescription=description,modifier=Modifier.size(24.dp))
}
