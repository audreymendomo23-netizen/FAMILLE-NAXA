package cm.naxa.loyable

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// Stable Material 3 tokens, shared by the existing modules and the isolated design laboratory.
// No navigation, network, session, pricing or persistence logic belongs here.
internal object LivingSpace {
 val xs=4.dp
 val sm=8.dp
 val md=12.dp
 val lg=16.dp
 val xl=24.dp
 val touch=48.dp
}

@Composable internal fun LivingSectionTitle(title:String,modifier:Modifier=Modifier,compact:Boolean=false){
 val c=MaterialTheme.colorScheme
 val useCompactSpacing=LocalDensity.current.fontScale<=1.25f
 val baseStyle=if(compact)MaterialTheme.typography.titleMedium else MaterialTheme.typography.titleLarge
 val style=if(!compact&&useCompactSpacing)baseStyle.copy(fontSize=(baseStyle.fontSize.value-1f).sp) else baseStyle
 Column(modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(if(useCompactSpacing)6.dp else LivingSpace.sm)){
  Row(Modifier.fillMaxWidth().padding(vertical=if(useCompactSpacing)6.dp else LivingSpace.sm),verticalAlignment=Alignment.CenterVertically,
   horizontalArrangement=Arrangement.spacedBy(if(useCompactSpacing)10.dp else LivingSpace.md)){
   Surface(Modifier.width(if(useCompactSpacing)3.dp else 4.dp).height(if(useCompactSpacing)22.dp else 26.dp),shape=MaterialTheme.shapes.small,color=c.primary){}
   Text(title,style=style,color=c.onSurface,modifier=Modifier.weight(1f).semantics{heading()})
  }
  HorizontalDivider(color=c.outlineVariant)
 }
}
@Composable internal fun LivingOfferCard(title:String,description:String,modifier:Modifier=Modifier,emphasized:Boolean=false){
 val c=MaterialTheme.colorScheme
 Surface(modifier,shape=MaterialTheme.shapes.large,color=if(emphasized)c.primaryContainer else c.surfaceContainerLow,border=BorderStroke(1.dp,if(emphasized)c.primary else c.outlineVariant)){
  Column(Modifier.padding(if(LocalDensity.current.fontScale<=1.25f)14.dp else LivingSpace.lg),verticalArrangement=Arrangement.spacedBy(LivingSpace.sm)){
   Text(title,style=MaterialTheme.typography.titleMedium,color=if(emphasized)c.onPrimaryContainer else c.onSurface)
   Text(description,style=MaterialTheme.typography.bodyMedium,color=if(emphasized)c.onPrimaryContainer else c.onSurfaceVariant)
  }
 }
}
@Composable internal fun LivingChoice(title:String,selected:Boolean,enabled:Boolean,onSelect:()->Unit,modifier:Modifier=Modifier){
 val c=MaterialTheme.colorScheme
 Surface(modifier.selectable(selected=selected,enabled=enabled,role=Role.RadioButton,onClick=onSelect),shape=MaterialTheme.shapes.large,color=if(selected)c.primaryContainer else c.surfaceContainerLow,border=BorderStroke(1.dp,if(selected)c.primary else c.outlineVariant)){
  Row(Modifier.fillMaxWidth().heightIn(min=LivingSpace.touch).padding(horizontal=LivingSpace.md,vertical=LivingSpace.sm),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(LivingSpace.sm)){
   RadioButton(selected=selected,onClick=null,enabled=enabled)
   Text(title,style=MaterialTheme.typography.labelLarge,color=if(selected)c.onPrimaryContainer else c.onSurface,modifier=Modifier.weight(1f))
  }
 }
}

@Composable internal fun LivingRecord(modifier:Modifier=Modifier,content:@Composable ColumnScope.()->Unit){
 val c=MaterialTheme.colorScheme
 Surface(modifier.fillMaxWidth(),shape=MaterialTheme.shapes.large,color=c.surfaceContainerLow,border=BorderStroke(1.dp,c.outlineVariant)){
  Column(Modifier.padding(if(LocalDensity.current.fontScale<=1.25f)14.dp else LivingSpace.lg),verticalArrangement=Arrangement.spacedBy(LivingSpace.sm),content=content)
 }
}

// Values are supplied as already localized domain output. No invented currency, KPI or status.
internal data class LivingMetric(val label:String,val value:String?,val detail:String?=null,val progress:Float?=null)

// Keep controls and wordmark on separate rows when space or enlarged text requires it.
internal fun livingHeaderSingleRow(widthDp:Float,fontScale:Float):Boolean=widthDp>=480f&&fontScale<=1.25f

internal fun livingMetricColumns(widthDp:Float,fontScale:Float):Int=when{
 fontScale>1.25f->1
 widthDp>=640f->3
 widthDp>=360f->2
 else->1
}

// Reject invalid ratios instead of disguising missing or incoherent business data.
internal fun livingQualifiedProgress(value:String?,progress:Float?):Float?=
 progress?.takeIf{!value.isNullOrBlank()&&it.isFinite()&&it in 0f..1f}

@Composable internal fun LivingMetricProgress(progress:Float,modifier:Modifier=Modifier){
 require(progress.isFinite()&&progress in 0f..1f)
 val motionEnabled=livingMotionEnabled()
 val visual by animateFloatAsState(progress,animationSpec=livingMotionSpec(motionEnabled,300),label="living-metric-progress")
 // Expose the confirmed value to assistive technology, not the intermediate animation.
 Box(modifier.fillMaxWidth().semantics{progressBarRangeInfo=ProgressBarRangeInfo(progress,0f..1f)}){
  LinearProgressIndicator(progress={visual.coerceIn(0f,1f)},modifier=Modifier.fillMaxWidth().clearAndSetSemantics{})
 }
}

@Composable internal fun LivingMetricGroup(metrics:List<LivingMetric>,unavailableLabel:String,modifier:Modifier=Modifier){
 val c=MaterialTheme.colorScheme
 val scale=LocalDensity.current.fontScale
 BoxWithConstraints(modifier.fillMaxWidth()){
  val columns=livingMetricColumns(maxWidth.value,scale)
  Column(verticalArrangement=Arrangement.spacedBy(LivingSpace.md)){
   metrics.chunked(columns).forEachIndexed{index,group->
    if(index>0)HorizontalDivider(color=c.outlineVariant)
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(LivingSpace.lg)){
     group.forEach{metric->
      Column(Modifier.weight(1f).padding(vertical=LivingSpace.sm),verticalArrangement=Arrangement.spacedBy(LivingSpace.xs)){
       Text(metric.label,style=MaterialTheme.typography.labelLarge,color=c.onSurfaceVariant)
       Text(metric.value?.takeIf{it.isNotBlank()}?:unavailableLabel,style=MaterialTheme.typography.headlineSmall,color=c.onSurface)
       livingQualifiedProgress(metric.value,metric.progress)?.let{LivingMetricProgress(it)}
       metric.detail?.let{Text(it,style=MaterialTheme.typography.bodySmall,color=c.onSurfaceVariant)}
      }
     }
     repeat(columns-group.size){Spacer(Modifier.weight(1f))}
    }
   }
  }
 }
}

internal enum class LivingPanelState { LOADING, EMPTY, ERROR, OFFLINE }

@Composable internal fun LivingStatePanel(state:LivingPanelState,title:String,detail:String,modifier:Modifier=Modifier,actionLabel:String?=null,onAction:(()->Unit)?=null,actionEnabled:Boolean=true){
 val c=MaterialTheme.colorScheme
 Column(modifier.fillMaxWidth().padding(vertical=if(LocalDensity.current.fontScale<=1.25f)14.dp else LivingSpace.lg),verticalArrangement=Arrangement.spacedBy(LivingSpace.sm)){
  if(state==LivingPanelState.LOADING){
   if(livingMotionEnabled())LinearProgressIndicator(Modifier.fillMaxWidth())
   else LivingSkeletonBlock(Modifier.fillMaxWidth().height(4.dp).clearAndSetSemantics{progressBarRangeInfo=ProgressBarRangeInfo.Indeterminate})
  }
  Text(title,style=MaterialTheme.typography.titleMedium,color=if(state==LivingPanelState.ERROR)c.error else c.onSurface)
  Text(detail,style=MaterialTheme.typography.bodyMedium,color=c.onSurfaceVariant)
  if(actionLabel!=null&&onAction!=null)OutlinedButton(onClick=onAction,enabled=actionEnabled,modifier=Modifier.heightIn(min=LivingSpace.touch)){Text(actionLabel)}
 }
}

// Caller supplies the actual listing photograph (or its honest fallback) and authorized action.
// The slot never treats an editorial image as an available property.
@Composable internal fun LivingListingSummary(title:String,detail:String,priceLabel:String?,actionLabel:String,onOpen:()->Unit,modifier:Modifier=Modifier,actionEnabled:Boolean=true,photo:@Composable BoxScope.()->Unit){
 val c=MaterialTheme.colorScheme
 Column(modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(LivingSpace.sm)){
  Surface(shape=MaterialTheme.shapes.large,color=c.surfaceContainerLow){
   Box(Modifier.fillMaxWidth().aspectRatio(16f/10f),content=photo)
  }
  Text(title,style=MaterialTheme.typography.titleLarge,color=c.onSurface)
  Text(detail,style=MaterialTheme.typography.bodyMedium,color=c.onSurfaceVariant)
  priceLabel?.let{Text(it,style=MaterialTheme.typography.titleMedium,color=c.onSurface)}
  Button(onClick=onOpen,enabled=actionEnabled,modifier=Modifier.fillMaxWidth().heightIn(min=LivingSpace.touch)){Text(actionLabel)}
  HorizontalDivider(color=c.outlineVariant)
 }
}

// Read-only presentation of already computed domain values. Preserve the full textual
// value for existing accessibility and acceptance oracles. No conversion or calculation.
@Composable internal fun LivingReadoutGroup(lines:List<String>,modifier:Modifier=Modifier){
 val scale=LocalDensity.current.fontScale
 BoxWithConstraints(modifier.fillMaxWidth()){
  val columns=livingMetricColumns(maxWidth.value,scale).coerceAtMost(2)
  Column(verticalArrangement=Arrangement.spacedBy(LivingSpace.sm)){
   lines.chunked(columns).forEach{group->
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(LivingSpace.sm)){
     group.forEach{line->
      LivingRecord(Modifier.weight(1f)){
       Text(line,style=MaterialTheme.typography.bodyLarge,color=MaterialTheme.colorScheme.onSurface)
      }
     }
     repeat(columns-group.size){Spacer(Modifier.weight(1f))}
    }
   }
  }
 }
}

/** Visually group sibling actions without changing navigation state or touch targets. */
internal fun livingDestinationColumns(widthDp:Float,fontScale:Float):Int =
 if(widthDp>=320f&&fontScale<=1.3f)2 else 1

@Composable internal fun <T> LivingDestinationGrid(items:List<T>,modifier:Modifier=Modifier,content:@Composable (T,Modifier)->Unit){
 if(items.isEmpty())return
 BoxWithConstraints(modifier.fillMaxWidth()){
  val columns=livingDestinationColumns(maxWidth.value,LocalDensity.current.fontScale)
  Column(verticalArrangement=Arrangement.spacedBy(LivingSpace.sm)){
   items.chunked(columns).forEach{row->
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(LivingSpace.sm)){
     row.forEach{content(it,Modifier.weight(1f))}
     repeat(columns-row.size){Spacer(Modifier.weight(1f))}
    }
   }
  }
 }
}
