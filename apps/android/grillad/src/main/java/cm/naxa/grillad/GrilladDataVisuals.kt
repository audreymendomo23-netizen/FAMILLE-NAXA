package cm.naxa.grillad

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import org.json.JSONObject

internal data class GrilladBarDatum(val label:String,val value:Long?)
internal fun grilladReadNonnegative(row:JSONObject,key:String):Long?{
 val value=row.opt(key)?:return null
 return value.toString().toLongOrNull()?.takeIf{it>=0}
}
internal fun grilladRelativeBar(value:Long?,maximum:Long):Float?=
 value?.takeIf{it>=0&&maximum>0}?.let{(it.toDouble()/maximum).coerceIn(0.0,1.0).toFloat()}

/** Independent comparable measures, not shares or a percentage of a fabricated total. */
@Composable internal fun GrilladComparableBars(title:String,values:List<GrilladBarDatum>,suffix:String="",tr:(String)->String={it},emptyLabel:String="Pas de données confirmées."){
 val maximum=values.mapNotNull{it.value}.maxOrNull()?:0L
 val motion=grilladDecorativeMotion()
 val progress=remember(values){Animatable(if(motion)0f else 1f)}
 LaunchedEffect(values,motion){if(motion)progress.animateTo(1f,tween(320))else progress.snapTo(1f)}
 val colors=MaterialTheme.colorScheme
 Column(Modifier.fillMaxWidth().testTag("grillad.chart.comparable"),verticalArrangement=Arrangement.spacedBy(9.dp)){
  GrilladSectionTitle(title,compact=true)
  values.forEach{datum->
   Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
    Text(datum.label,style=MaterialTheme.typography.bodyMedium,modifier=Modifier.weight(1f))
    Text(datum.value?.let{it.toString()+suffix}?:"—",style=MaterialTheme.typography.labelLarge)
   }
   val ratio=grilladRelativeBar(datum.value,maximum)
   if(ratio!=null)Canvas(Modifier.fillMaxWidth().height(7.dp)){
    val radius=CornerRadius(size.height/2)
    drawRoundRect(colors.surfaceContainerHighest,cornerRadius=radius)
    drawRoundRect(colors.primary,size=Size(size.width*ratio*(if(motion)progress.value else 1f),size.height),cornerRadius=radius)
   }
  }
  if(values.all{it.value==null})Text(tr(emptyLabel),style=MaterialTheme.typography.bodySmall)
 }
}

@Composable internal fun GrilladObjectiveRing(actual:Long,target:Long,tr:(String)->String){
 if(target<=0||actual<0)return
 val ratio=(actual.toDouble()/target).coerceIn(0.0,1.0).toFloat()
 val motion=grilladDecorativeMotion()
 val progress=remember{Animatable(if(motion)0f else ratio)}
 LaunchedEffect(ratio,motion){if(motion)progress.animateTo(ratio,tween(320))else progress.snapTo(ratio)}
 val c=MaterialTheme.colorScheme
 Row(Modifier.fillMaxWidth().testTag("grillad.chart.objective"),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(14.dp)){
  Canvas(Modifier.size(72.dp)){
   val width=7.dp.toPx();val inset=width/2
   val dimensions=Size((size.width-width).coerceAtLeast(0f),(size.height-width).coerceAtLeast(0f))
   val topLeft=androidx.compose.ui.geometry.Offset(inset,inset)
   val stroke=androidx.compose.ui.graphics.drawscope.Stroke(width=width,cap=androidx.compose.ui.graphics.StrokeCap.Round)
   drawArc(c.outlineVariant,-90f,360f,false,topLeft,dimensions,style=stroke)
   drawArc(c.primary,-90f,360f*(if(motion)progress.value else ratio),false,topLeft,dimensions,style=stroke)
  }
  Column(Modifier.weight(1f)){
   Text(tr("Objectif"),style=MaterialTheme.typography.titleMedium)
   Text("$actual / $target F",style=MaterialTheme.typography.bodyMedium)
  }
 }
}
