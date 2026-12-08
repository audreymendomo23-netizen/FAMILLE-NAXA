package cm.naxa.grillad

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.runtime.remember
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.unit.dp

@Composable internal fun GrilladSectionTitle(title:String,modifier:Modifier=Modifier,compact:Boolean=false){
 val c=MaterialTheme.colorScheme
 Surface(modifier.fillMaxWidth().grilladScrollReveal(),shape=MaterialTheme.shapes.large,color=c.surfaceContainerHigh){
  Row(Modifier.padding(horizontal=14.dp,vertical=12.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
   Surface(Modifier.width(4.dp).height(26.dp),shape=MaterialTheme.shapes.small,color=c.primary){}
   Text(title,style=if(compact)MaterialTheme.typography.titleMedium else MaterialTheme.typography.titleLarge,color=c.onSurface,modifier=Modifier.weight(1f).semantics{heading()})
  }
 }
}
@Composable internal fun GrilladInfoCard(title:String,description:String,modifier:Modifier=Modifier,emphasized:Boolean=false){
 val c=MaterialTheme.colorScheme
 Surface(modifier.grilladScrollReveal(),shape=MaterialTheme.shapes.extraLarge,color=if(emphasized)c.primaryContainer else c.surfaceContainerLow,border=BorderStroke(1.dp,if(emphasized)c.primary else c.outlineVariant)){
  Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text(title,style=MaterialTheme.typography.titleMedium,color=if(emphasized)c.onPrimaryContainer else c.onSurface)
   Text(description,style=MaterialTheme.typography.bodyMedium,color=if(emphasized)c.onPrimaryContainer else c.onSurfaceVariant)
  }
 }
}
@Composable internal fun GrilladChoice(title:String,selected:Boolean,enabled:Boolean,onSelect:()->Unit,modifier:Modifier=Modifier){
 val c=MaterialTheme.colorScheme
 val interaction=remember{MutableInteractionSource()}
 Surface(modifier.grilladPressMotion(interaction).selectable(selected=selected,enabled=enabled,role=Role.RadioButton,interactionSource=interaction,indication=androidx.compose.foundation.LocalIndication.current,onClick=onSelect),shape=if(selected)MaterialTheme.shapes.extraLarge else MaterialTheme.shapes.medium,color=if(selected)c.primaryContainer else c.surfaceContainerLow,border=BorderStroke(1.dp,if(selected)c.primary else c.outlineVariant)){
  Row(Modifier.fillMaxWidth().heightIn(min=48.dp).padding(horizontal=10.dp,vertical=6.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(6.dp)){
   RadioButton(selected=selected,onClick=null,enabled=enabled)
   Text(title,style=MaterialTheme.typography.labelLarge,color=if(selected)c.onPrimaryContainer else c.onSurface,modifier=Modifier.weight(1f))
  }
 }
}

@Composable internal fun GrilladRecord(modifier:Modifier=Modifier,content:@Composable ColumnScope.()->Unit){
 val c=MaterialTheme.colorScheme
 Surface(modifier.fillMaxWidth().grilladScrollReveal(),shape=MaterialTheme.shapes.large,color=c.surfaceContainerLow,border=BorderStroke(1.dp,c.outlineVariant)){
  Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(8.dp),content=content)
 }
}

/** Stable semantic roles; status is never communicated by colour alone. */
@Composable internal fun GrilladStatusBanner(message:String,warning:Boolean=false,modifier:Modifier=Modifier){
 val c=MaterialTheme.colorScheme
 Surface(modifier.fillMaxWidth().semantics{liveRegion=LiveRegionMode.Polite},shape=MaterialTheme.shapes.medium,color=if(warning)c.errorContainer else c.secondaryContainer,contentColor=if(warning)c.onErrorContainer else c.onSecondaryContainer){
  Row(Modifier.padding(12.dp),horizontalArrangement=Arrangement.spacedBy(10.dp),verticalAlignment=Alignment.CenterVertically){
   GrilladBetaTabIcon(if(warning)"Alerte" else "Information")
   Text(message,Modifier.weight(1f),style=MaterialTheme.typography.bodyMedium)
  }
 }
}
