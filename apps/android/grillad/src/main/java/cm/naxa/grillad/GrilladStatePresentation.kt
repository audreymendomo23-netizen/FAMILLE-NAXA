package cm.naxa.grillad

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Hero target is a proportion of the available screen configuration, not a verified screenshot measurement. */
internal fun grilladHeroHeightDp(screenHeight:Int,detail:Boolean=false,landscape:Boolean=false):Int{
 val fraction=if(landscape).28 else if(detail).44 else .36
 return (screenHeight.coerceAtLeast(1)*fraction).toInt().coerceIn(if(landscape)96 else 132,if(detail)380 else 330)
}
@Composable internal fun grilladEditorialHeroHeight(detail:Boolean=false):Dp{
 val configuration=LocalConfiguration.current
 return grilladHeroHeightDp(configuration.screenHeightDp,detail,configuration.screenWidthDp>configuration.screenHeightDp).dp
}

/** No state is inferred from animation or color. These components display existing guards. */
@Composable internal fun GrilladStatePanel(kind:String,title:String,description:String){
 val c=MaterialTheme.colorScheme
 val warning=kind in setOf("offline","expired","pending","unavailable")
 val motion=grilladDecorativeMotion()
 val reveal=remember(kind){Animatable(if(motion)0f else 1f)}
 LaunchedEffect(kind,motion){if(motion)reveal.animateTo(1f,tween(240))else reveal.snapTo(1f)}
 Surface(Modifier.fillMaxWidth().testTag("grillad.state."+kind).semantics{liveRegion=LiveRegionMode.Polite},shape=MaterialTheme.shapes.extraLarge,color=if(warning)c.secondaryContainer else c.surfaceContainerHigh,contentColor=if(warning)c.onSecondaryContainer else c.onSurface){
  Row(Modifier.padding(16.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)){
   Box(Modifier.size(48.dp),contentAlignment=Alignment.Center){
    val ink=if(warning)c.onSecondaryContainer else c.primary
    Canvas(Modifier.matchParentSize()){
     val p=if(motion)reveal.value else 1f
     drawCircle(ink.copy(alpha=.12f),radius=size.minDimension*.48f)
     drawCircle(ink.copy(alpha=.7f),radius=size.minDimension*.39f,style=Stroke(width=(1.2f+.6f*p).dp.toPx()))
    }
    if(kind=="loading")CircularProgressIndicator(Modifier.size(24.dp),strokeWidth=2.dp,color=ink)
    else GrilladBetaTabIcon(if(warning)"Alerte" else "Information")
   }
   Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)){
    Text(title,style=MaterialTheme.typography.titleLarge)
    Text(description,style=MaterialTheme.typography.bodyMedium)
   }
  }
 }
}

internal fun grilladCashDifference(expected:Long?,counted:String):Long?{
 val actual=counted.toLongOrNull()?.takeIf{it>=0}?:return null
 if(expected==null)return null
 return runCatching{Math.subtractExact(actual,expected)}.getOrNull()
}
@Composable internal fun GrilladCashPreview(expected:Long?,counted:String,tr:(String)->String){
 val difference=grilladCashDifference(expected,counted)
 if(difference==null)return
 val c=MaterialTheme.colorScheme
 Surface(Modifier.fillMaxWidth().testTag("grillad.cash.preview"),shape=MaterialTheme.shapes.large,color=if(difference==0L)c.surfaceContainerHigh else c.secondaryContainer,contentColor=if(difference==0L)c.onSurface else c.onSecondaryContainer){
  Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text(tr("Écart indicatif avant clôture"),style=MaterialTheme.typography.labelLarge)
   Text((if(difference>0L)"+" else "")+"$difference F",style=MaterialTheme.typography.headlineSmall)
   Text(tr(if(difference==0L)"Comptage concordant" else "Écart à justifier"),style=MaterialTheme.typography.bodyMedium)
  }
 }
}

/** Present server time in the service's real timezone, without leaking an ISO implementation string. */
internal fun grilladDisplayTimestamp(raw:String):String=runCatching{
 java.time.OffsetDateTime.parse(raw).atZoneSameInstant(java.time.ZoneId.of("Africa/Douala")).format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/uuuu · HH:mm",java.util.Locale.ROOT))
}.getOrDefault("—")
/** Compact auth imagery preserves access to the form in landscape and at large font scales. */
internal fun grilladAccessPhotoHeight(screenHeight:Int,fontScale:Float,landscape:Boolean):Int{
 val fraction=when{landscape->.18; fontScale>1.3f||screenHeight<600->.14;else->.30}
 return (screenHeight.coerceAtLeast(1)*fraction).toInt().coerceIn(60,if(landscape)96 else if(fontScale>1.3f||screenHeight<600)104 else 280)
}
