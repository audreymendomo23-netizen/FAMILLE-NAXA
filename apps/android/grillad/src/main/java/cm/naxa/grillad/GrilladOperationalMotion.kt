package cm.naxa.grillad

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/** Only the successful submit path creates this event; not a payment reconciliation. */
internal data class GrilladConfirmedOperation(val event:String)
@Composable internal fun GrilladConfirmedBanner(confirmation:GrilladConfirmedOperation,label:String){
 val motion=grilladDecorativeMotion()
 val progress=remember(confirmation.event){Animatable(if(motion)0f else 1f)}
 LaunchedEffect(confirmation.event,motion){
  if(motion)progress.animateTo(1f,tween(280))else progress.snapTo(1f)
 }
 val dark=MaterialTheme.colorScheme.surface.luminance()<.5f
 val bg=if(dark)Color(0xFF1D3C2B)else Color(0xFFE5F3E9)
 val ink=if(dark)Color(0xFFB6E9C8)else GrilladAtelier.successInk
 Surface(Modifier.fillMaxWidth().testTag("grillad.operation.confirmed").semantics{liveRegion=LiveRegionMode.Polite},shape=MaterialTheme.shapes.large,color=bg,contentColor=ink){
  Row(Modifier.padding(12.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
   Canvas(Modifier.size(32.dp)){
    val w=size.width;val h=size.height;val p=if(motion)progress.value else 1f
    drawCircle(ink, radius=w*.43f,style=Stroke(width=2.dp.toPx()))
    val a=Offset(w*.27f,h*.50f);val b=Offset(w*.44f,h*.65f);val c=Offset(w*.74f,h*.34f)
    val path=Path().apply{moveTo(a.x,a.y);if(p<.45f){val q=p/.45f;lineTo(a.x+(b.x-a.x)*q,a.y+(b.y-a.y)*q)}else{lineTo(b.x,b.y);val q=((p-.45f)/.55f).coerceIn(0f,1f);lineTo(b.x+(c.x-b.x)*q,b.y+(c.y-b.y)*q)}}
    drawPath(path,ink,style=Stroke(width=2.4.dp.toPx(),cap=StrokeCap.Round))
   }
   Text(label,style=MaterialTheme.typography.bodyMedium,modifier=Modifier.weight(1f))
  }
 }
}

/** Busy is a real in-flight request, never a fabricated percentage. */
@Composable internal fun GrilladOperationButton(label:String,enabled:Boolean,busy:Boolean,tr:(String)->String,onClick:()->Unit){
 val motion=grilladDecorativeMotion()
 val interaction=remember{MutableInteractionSource()}
 Button(onClick,enabled=enabled&&!busy,interactionSource=interaction,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp).grilladPressMotion(interaction)){
  AnimatedContent(targetState=busy,transitionSpec={if(motion)fadeIn(tween(160)) togetherWith fadeOut(tween(120))else EnterTransition.None togetherWith ExitTransition.None},label="grillad-operation-action"){waiting->
   Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
    if(waiting)CircularProgressIndicator(Modifier.size(18.dp),strokeWidth=2.dp,color=MaterialTheme.colorScheme.onSurfaceVariant)
    Text(if(waiting)tr("Opération en cours")else label)
   }
  }
 }
}
internal val grilladConnectStages=listOf("submitted","accepted","preparing","ready","handed")
internal fun grilladConnectStageIndex(status:String):Int?=grilladConnectStages.indexOf(status).takeIf{it>=0}
internal fun grilladConnectStageLabel(status:String):String=when(status){
 "submitted"->"Commande reçue"
 "accepted"->"Acceptée"
 "preparing"->"En préparation"
 "ready"->"Prête"
 "handed"->"Remise confirmée"
 "refused"->"Refusée"
 "cancelled"->"Annulée"
 else->"Statut indisponible"
}
/** The server's current status alone determines the active step; no invented timestamps. */
@Composable internal fun GrilladConnectTimeline(status:String,tr:(String)->String){
 val current=grilladConnectStageIndex(status)
 val c=MaterialTheme.colorScheme
 val motion=grilladDecorativeMotion()
 val reveal=remember(status){Animatable(if(motion)0f else 1f)}
 LaunchedEffect(status,motion){if(motion)reveal.animateTo(1f,tween(280))else reveal.snapTo(1f)}
 if(current==null){
  GrilladStatusBanner(tr(grilladConnectStageLabel(status)),warning=status in listOf("refused","cancelled"))
  return
 }
 Column(Modifier.fillMaxWidth().testTag("grillad.connect.timeline."+status),verticalArrangement=Arrangement.spacedBy(4.dp)){
  Text(tr(grilladConnectStageLabel(status)),style=MaterialTheme.typography.titleMedium)
  grilladConnectStages.forEachIndexed{i,s->
   Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
    Canvas(Modifier.size(22.dp)){
     val center=Offset(size.width/2,size.height/2)
     val color=if(i<=current)c.primary else c.outline
     drawCircle(color,radius=size.width*.32f,center=center,style=Stroke(2.dp.toPx()))
     if(i<=current)drawCircle(color,radius=size.width*.20f*(if(i==current&&motion).6f+.4f*reveal.value else 1f),center=center)
    }
    Text(tr(grilladConnectStageLabel(s)),style=if(i==current)MaterialTheme.typography.labelLarge else MaterialTheme.typography.bodySmall,color=if(i==current)c.onSurface else c.onSurfaceVariant)
    Spacer(Modifier.weight(1f))
    if(i==current)Text(tr("Étape actuelle"),style=MaterialTheme.typography.labelSmall)
   }
  }
 }
}
