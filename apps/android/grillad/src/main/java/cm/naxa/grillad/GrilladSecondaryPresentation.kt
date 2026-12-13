package cm.naxa.grillad

import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp

/** Role and authorization decisions remain with the calling screen. */
@Composable internal fun GrilladSecondaryHero(destination:String,title:String,subtitle:String){
 Surface(Modifier.fillMaxWidth(),shape=MaterialTheme.shapes.extraLarge,color=MaterialTheme.colorScheme.primaryContainer,contentColor=MaterialTheme.colorScheme.onPrimaryContainer){
  Row(Modifier.padding(18.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(14.dp)){
   Surface(Modifier.size(52.dp),shape=MaterialTheme.shapes.large,color=GrilladAtelier.burgundy,contentColor=Color.White){
    Box(contentAlignment=Alignment.Center){GrilladBetaTabIcon(destination)}
   }
   Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)){
    Text(title,style=MaterialTheme.typography.headlineSmall)
    if(subtitle.isNotBlank())Text(subtitle,style=MaterialTheme.typography.bodyMedium)
   }
  }
 }
}

/** Compact editorial row instead of a card per item. Text and state remain visible. */
@Composable internal fun GrilladSecondaryRow(destination:String,title:String,detail:String,modifier:Modifier=Modifier){
 Row(modifier.fillMaxWidth().padding(vertical=8.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)){
  Surface(Modifier.size(44.dp),shape=MaterialTheme.shapes.medium,color=MaterialTheme.colorScheme.surfaceContainerHigh){
   Box(contentAlignment=Alignment.Center){GrilladBetaTabIcon(destination)}
  }
  Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)){
   Text(title,style=MaterialTheme.typography.titleMedium)
   if(detail.isNotBlank())Text(detail,style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
  }
 }
 HorizontalDivider(color=MaterialTheme.colorScheme.outlineVariant)
}

@Composable internal fun GrilladActionPanel(label:String,expanded:Boolean,onToggle:()->Unit,enabled:Boolean=true,content:@Composable ColumnScope.()->Unit){
 val motion=grilladDecorativeMotion()
 val interaction=remember{MutableInteractionSource()}
 Column(Modifier.fillMaxWidth().then(if(motion)Modifier.animateContentSize(tween(240))else Modifier),verticalArrangement=Arrangement.spacedBy(8.dp)){
  OutlinedButton(onToggle,enabled=enabled,interactionSource=interaction,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp).grilladPressMotion(interaction)){
   Text(label,Modifier.weight(1f))
   Text(if(expanded)"−" else "+",style=MaterialTheme.typography.titleLarge)
  }
  if(expanded)content()
 }
}

internal fun grilladNoticeVisible(read:Boolean,onlyUnread:Boolean)=!onlyUnread||!read

@Composable internal fun GrilladNoticeFilter(onlyUnread:Boolean,onChange:(Boolean)->Unit,tr:(String)->String){
 Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(8.dp)){
  FilterChip(!onlyUnread,{onChange(false)},label={Text(tr("Tous"))},modifier=Modifier.testTag("grillad.notice.all"))
  FilterChip(onlyUnread,{onChange(true)},label={Text(tr("Non lu"))},modifier=Modifier.testTag("grillad.notice.unread"))
 }
}

@Composable internal fun GrilladPlanPresentation(activePlan:String?,tr:(String)->String){
 val normalized=when{
  activePlan?.startsWith("grillad_premium_")==true->"PREMIUM"
  activePlan?.startsWith("grillad_access_")==true->"ACCÈS"
  else->activePlan?.takeIf{it.isNotBlank()}?:tr("Non disponible")
 }
 GrilladSecondaryHero("Abonnement",tr("Formule active"),normalized)
 GrilladSectionTitle(tr("Formules"),compact=true)
 Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
  listOf("ACCÈS" to "2 000 F/mois · 24 000 F/an","PREMIUM" to "6 000 F/mois · 60 000 F/an").forEach{(title,price)->
   Surface(Modifier.fillMaxWidth(),shape=MaterialTheme.shapes.large,color=if(normalized==title)MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceContainerLow){
    Row(Modifier.padding(16.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
     Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(5.dp)){Text(title,style=MaterialTheme.typography.titleLarge);Text(price,style=MaterialTheme.typography.bodyMedium)}
     if(normalized==title)Text(tr("Actif"),style=MaterialTheme.typography.labelLarge)
    }
   }
  }
 }
}
