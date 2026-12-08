package cm.naxa.grillad
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.Canvas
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
// Android Beta: system Material You takes precedence; original palette is the pre-31 fallback.
@Composable internal fun GrilladTheme(dark:Boolean,content:@Composable ()->Unit){
 val fallback=if(dark)darkColorScheme(primary=Color(0xFFFFBA8B),onPrimary=Color(0xFF2B170C),primaryContainer=Color(0xFF633014),onPrimaryContainer=Color(0xFFFFDBC4),secondary=Color(0xFFE5BEA7),onSecondary=Color(0xFF422A1E),secondaryContainer=Color(0xFF583E31),onSecondaryContainer=Color(0xFFFFDBC4),tertiary=Color(0xFFEBC26F),onTertiary=Color(0xFF3E2E09),outline=Color(0xFFAA9180),outlineVariant=Color(0xFF514438),background=Color(0xFF151210),onBackground=Color(0xFFFFF1E7),surface=Color(0xFF241E1A),onSurface=Color(0xFFFFF1E7),surfaceTint=Color(0xFFFFBA8B),surfaceContainerLowest=Color(0xFF151210),surfaceContainerLow=Color(0xFF211A16),surfaceContainer=Color(0xFF2B221C),surfaceContainerHigh=Color(0xFF342922),surfaceContainerHighest=Color(0xFF40332A),surfaceBright=Color(0xFF40332A),surfaceDim=Color(0xFF151210),surfaceVariant=Color(0xFF39291F),onSurfaceVariant=Color(0xFFF0D8C8),error=Color(0xFFFFB4AB),onError=Color(0xFF410002),errorContainer=Color(0xFF93000A),onErrorContainer=Color(0xFFFFDAD6))else lightColorScheme(primary=Color(0xFFB83E18),onPrimary=Color.White,primaryContainer=Color(0xFFFFDBCB),onPrimaryContainer=Color(0xFF411100),secondary=Color(0xFF775849),onSecondary=Color.White,secondaryContainer=Color(0xFFFFDBCB),onSecondaryContainer=Color(0xFF2B160C),tertiary=Color(0xFF775A18),onTertiary=Color.White,outline=Color(0xFF85736A),outlineVariant=Color(0xFFD8C3B8),background=Color(0xFFF7F5EF),onBackground=Color(0xFF1F1F1F),surface=Color.White,onSurface=Color(0xFF1F1F1F),surfaceTint=Color(0xFFB83E18),surfaceContainerLowest=Color.White,surfaceContainerLow=Color(0xFFFDF2E9),surfaceContainer=Color(0xFFF7E9DF),surfaceContainerHigh=Color(0xFFF1E0D4),surfaceContainerHighest=Color(0xFFECD7C8),surfaceBright=Color(0xFFFFF8F3),surfaceDim=Color(0xFFE3D5CA),surfaceVariant=Color(0xFFF3E5D9),onSurfaceVariant=Color(0xFF4A3428),error=Color(0xFFC62828),onError=Color.White,errorContainer=Color(0xFFFFDAD6),onErrorContainer=Color(0xFF410002))
 val context=LocalContext.current
 val scheme=if(android.os.Build.VERSION.SDK_INT>=31){if(dark)dynamicDarkColorScheme(context)else dynamicLightColorScheme(context)}else fallback
 val typography=androidx.compose.runtime.remember{grilladTypography()}
 MaterialTheme(colorScheme=scheme,typography=typography,shapes=Shapes(extraSmall=RoundedCornerShape(8.dp),small=RoundedCornerShape(12.dp),medium=RoundedCornerShape(16.dp),large=RoundedCornerShape(22.dp),extraLarge=RoundedCornerShape(28.dp)),content=content)
}
@Composable internal fun GrilladHero(ca:Long,target:Long,tr:(String)->String={it}){
 val context=LocalContext.current
 val motion=android.provider.Settings.Global.getFloat(context.contentResolver,android.provider.Settings.Global.ANIMATOR_DURATION_SCALE,1f)>0f
 val ratio=if(target>0)(ca.toDouble()/target).coerceIn(0.0,1.0).toFloat()else 0f
 val animated by animateFloatAsState(targetValue=ratio,animationSpec=if(motion)spring(dampingRatio=Spring.DampingRatioNoBouncy,stiffness=Spring.StiffnessLow)else snap(),label="grillad-target")
 Card(Modifier.fillMaxWidth(),colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.primaryContainer,contentColor=MaterialTheme.colorScheme.onPrimaryContainer),shape=RoundedCornerShape(24.dp)){
  Column(Modifier.padding(20.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
   Text(tr("Chiffre d’affaires"),style=MaterialTheme.typography.labelLarge)
   Text("${ca} F",style=MaterialTheme.typography.headlineLarge,fontWeight=FontWeight.Bold)
   if(target>0){Text(tr("Objectif")+" : $target F");LinearProgressIndicator(progress={animated.coerceIn(0f,1f)},modifier=Modifier.fillMaxWidth(),color=MaterialTheme.colorScheme.primary,trackColor=MaterialTheme.colorScheme.surfaceVariant)}
   else Text(tr("Objectif non défini"),style=MaterialTheme.typography.bodySmall)
  }
 }
}
@Composable internal fun GrilladMetric(label:String,value:String,modifier:Modifier=Modifier){Card(modifier,colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.surfaceContainerLow)){Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){Text(label,style=MaterialTheme.typography.labelMedium);Text(value,style=MaterialTheme.typography.titleLarge,fontWeight=FontWeight.SemiBold)}}}

@Composable internal fun GrilladAuthHero(subtitle:String,photoDescription:String="Grillade sur braises"){
 Card(Modifier.fillMaxWidth(),colors=CardDefaults.cardColors(containerColor=Color(0xFF1F1F1F),contentColor=Color(0xFFF7F5EF)),shape=RoundedCornerShape(26.dp)){
  Column(Modifier.padding(24.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
   GrilladBrandMark(light=true)
   Text(subtitle,style=MaterialTheme.typography.titleMedium)
   Box(Modifier.fillMaxWidth().aspectRatio(4f/3f).clip(RoundedCornerShape(14.dp))){
    Image(painter=painterResource(R.drawable.grillad_auth_braise),contentDescription=photoDescription,modifier=Modifier.matchParentSize(),contentScale=ContentScale.Fit)
    val context=LocalContext.current
    val motion=android.provider.Settings.Global.getFloat(context.contentResolver,android.provider.Settings.Global.ANIMATOR_DURATION_SCALE,1f)>0f
    if(motion&&LocalWindowInfo.current.isWindowFocused)GrilladAuthSteam(Modifier.matchParentSize())
   }
  }
 }
}

// Three low-opacity wisps drawn independently of the original bitmap.
@Composable private fun GrilladAuthSteam(modifier:Modifier){
 val transition=rememberInfiniteTransition(label="atelier-steam")
 val phase by transition.animateFloat(initialValue=0f,targetValue=1f,animationSpec=infiniteRepeatable(animation=tween(5800,easing=LinearEasing)),label="steam-phase")
 Canvas(modifier){
  val sx=size.width/516f;val sy=size.height/387f
  for(i in 0..2){
   val t=(phase+i/3f)%1f
   val opacity=(kotlin.math.sin(t*Math.PI).toFloat().coerceAtLeast(0f))*0.14f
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
