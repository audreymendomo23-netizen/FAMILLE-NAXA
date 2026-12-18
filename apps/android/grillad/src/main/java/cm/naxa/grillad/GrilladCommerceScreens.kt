package cm.naxa.grillad

import androidx.compose.animation.*
import androidx.compose.animation.core.tween
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull
import androidx.compose.foundation.Image
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import org.json.JSONObject
import java.text.Normalizer
import java.util.Locale

internal fun grilladSearchKey(value:String):String=Normalizer.normalize(value.trim(),Normalizer.Form.NFD)
 .replace(Regex("\\p{M}+"),"").lowercase(Locale.ROOT)
internal fun grilladMatchesItem(name:String,family:String,query:String,filter:String?):Boolean=
 (filter==null||family==filter)&&grilladSearchKey(name+" "+family).contains(grilladSearchKey(query))
internal fun grilladItemColumns(width:Float,fontScale:Float):Int=when{
 fontScale>1.2f->1
 width>=800f->3
 width>=360f->2
 else->1
}

// Decorative background only: foreground text, controls and scroll geometry never move.
internal fun grilladEditorialParallax(scrollPx:Float,heightPx:Float):Float =
 if(heightPx>0f) (scrollPx.coerceAtLeast(0f)*.12f).coerceAtMost(heightPx*.06f) else 0f

@Composable internal fun GrilladHomePhoto(tr:(String)->String,pageScroll:ScrollState?=null){
 val c=MaterialTheme.colorScheme
 val motion=grilladDecorativeMotion()
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
  Box(Modifier.fillMaxWidth().height(grilladEditorialHeroHeight()).clip(MaterialTheme.shapes.extraLarge).testTag("grillad.home.editorial.hero")){
   Image(painterResource(R.drawable.grillad_atelier_service),contentDescription=null,modifier=Modifier.matchParentSize().graphicsLayer{
    // Overscan is restricted to the ambient photo; no product photo is cropped.
    val active=motion&&pageScroll!=null
    scaleX=if(active)1.14f else 1f
    scaleY=scaleX
    translationY=if(active)grilladEditorialParallax(pageScroll?.value?.toFloat()?:0f,size.height) else 0f
   },contentScale=ContentScale.Crop)
  }
  Text(tr("Votre activité, en un coup d’œil"),style=MaterialTheme.typography.headlineSmall,color=c.onSurface)
 }
}
@Composable internal fun GrilladQuickActions(manager:Boolean,enabled:Boolean,tr:(String)->String,onNavigate:(String)->Unit){
 val actions=if(manager)listOf("Préparations","Catalogue","Caisse","Rapports")else listOf("Préparations","Équipe")
 GrilladSectionTitle(tr("Accès rapides"),compact=true)
 BoxWithConstraints(Modifier.fillMaxWidth()){
  val columns=if(maxWidth>=340.dp&&LocalDensity.current.fontScale<=1.2f)2 else 1
  Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
   actions.chunked(columns).forEach{group->Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
    group.forEach{dest->OutlinedButton({onNavigate(dest)},enabled=enabled,modifier=Modifier.weight(1f).heightIn(min=56.dp),shape=MaterialTheme.shapes.large){GrilladBetaTabIcon(dest);Spacer(Modifier.width(6.dp));Text(tr(dest),Modifier.weight(1f))}}
    repeat(columns-group.size){Spacer(Modifier.weight(1f))}
   }}
  }
 }
}
@OptIn(ExperimentalSharedTransitionApi::class, androidx.compose.foundation.ExperimentalFoundationApi::class)
@Composable internal fun GrilladItemPicker(items:List<JSONObject>,selected:String,enabled:Boolean,tr:(String)->String,pageScroll:ScrollState?=null,onSelect:(String)->Unit){
 val keyboard=androidx.compose.ui.platform.LocalSoftwareKeyboardController.current
 val focus=androidx.compose.ui.platform.LocalFocusManager.current
 val scope=rememberCoroutineScope()
 val motion=grilladDecorativeMotion()
 var query by remember{mutableStateOf("")}
 var filter by remember{mutableStateOf<String?>(null)}
 var detailId by remember{mutableStateOf<String?>(null)}
 var returnScroll by remember{mutableIntStateOf(0)}
 val detailAnchor=remember{BringIntoViewRequester()}
 val searchAnchor=remember{BringIntoViewRequester()}
 val ime=WindowInsets.ime
 val density=LocalDensity.current
 var clearEpoch by remember{mutableIntStateOf(0)}
 // Wait for the keyboard's actual inset transition, then keep the cleared search in view.
 LaunchedEffect(clearEpoch){if(clearEpoch>0){withTimeoutOrNull(1500){snapshotFlow{ime.getBottom(density)}.first{it==0}};withFrameNanos{};searchAnchor.bringIntoView()}}
 val shown=remember(items,query,filter){items.filter{grilladMatchesItem(it.optString("name"),it.optString("family"),query,filter)}}
 val chosen=items.firstOrNull{it.optString("id")==selected}
 val currentDetail=items.firstOrNull{it.optString("id")==detailId}
 fun open(id:String){if(items.any{it.optString("id")==id}){returnScroll=pageScroll?.value?:0;focus.clearFocus();keyboard?.hide();detailId=id}}
 fun close(){detailId=null;scope.launch{withFrameNanos{};pageScroll?.scrollTo(returnScroll)}}
 LaunchedEffect(detailId){if(detailId!=null){withFrameNanos{};detailAnchor.bringIntoView()}}
 LaunchedEffect(detailId,currentDetail){if(detailId!=null&&currentDetail==null)close()}
 androidx.activity.compose.BackHandler(enabled=detailId!=null){close()}
 val grid:@Composable (@Composable (String)->Modifier)->Unit={photoModifier->
  Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
   GrilladSectionTitle(tr("Choisir un article"),compact=true)
   OutlinedTextField(query,{query=it},modifier=Modifier.fillMaxWidth().bringIntoViewRequester(searchAnchor).testTag("grillad.commerce.search"),singleLine=true,label={Text(tr("Rechercher un article"))},keyboardOptions=androidx.compose.foundation.text.KeyboardOptions(imeAction=androidx.compose.ui.text.input.ImeAction.Search),keyboardActions=androidx.compose.foundation.text.KeyboardActions(onSearch={focus.clearFocus(force=true);keyboard?.hide();clearEpoch++}),trailingIcon={if(query.isNotEmpty())TextButton({query="";focus.clearFocus(force=true);keyboard?.hide();clearEpoch++}){Text(tr("Effacer"))}})
   Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
    FilterChip(filter==null,{filter=null},label={Text(tr("Tous"))})
    families.forEach{f->FilterChip(filter==f,{filter=f},label={Text(tr(f))})}
   }
   if(chosen!=null)Surface(Modifier.fillMaxWidth(),shape=MaterialTheme.shapes.large,color=MaterialTheme.colorScheme.primaryContainer,contentColor=MaterialTheme.colorScheme.onPrimaryContainer){
    Row(Modifier.padding(14.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)){
     Column(Modifier.weight(1f)){Text(tr("Article sélectionné"),style=MaterialTheme.typography.labelMedium);Text(chosen.optString("name"),style=MaterialTheme.typography.titleMedium)}
     Column(horizontalAlignment=Alignment.End){
      Text(chosen.optString("price")+" F",style=MaterialTheme.typography.titleLarge)
      TextButton({open(chosen.optString("id"))},modifier=Modifier.testTag("grillad.commerce.detail")){Text(tr("Voir la fiche"))}
     }
    }
   }
   if(shown.isEmpty())Text(tr(if(items.isEmpty())"Aucun article disponible."else"Aucun résultat."),style=MaterialTheme.typography.bodyMedium)
   BoxWithConstraints(Modifier.fillMaxWidth()){
    val columns=grilladItemColumns(maxWidth.value,LocalDensity.current.fontScale)
    Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
     shown.chunked(columns).forEach{group->Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
      group.forEach{item->val id=item.optString("id");key(id){
       GrilladProductCard(item,selected==id,enabled&&detailId==null,tr,{onSelect(id)},Modifier.weight(1f),photoModifier(id),onDetail={open(id)})
      }}
      repeat(columns-group.size){Spacer(Modifier.weight(1f))}
     }}
    }
   }
  }
 }
 if(!motion){
  if(currentDetail==null)grid{Modifier}else Box(Modifier.bringIntoViewRequester(detailAnchor)){GrilladProductDetail(currentDetail,tr,::close)}
 }else SharedTransitionLayout(Modifier.fillMaxWidth()){
  AnimatedContent(targetState=detailId,transitionSpec={fadeIn(tween(280)) togetherWith fadeOut(tween(180))},label="grillad-catalogue-detail"){id->
   val detail=items.firstOrNull{it.optString("id")==id}
   if(detail==null){
    grid{itemId->Modifier.sharedElement(rememberSharedContentState("grillad-product-"+itemId),animatedVisibilityScope=this@AnimatedContent)}
   }else Box(Modifier.bringIntoViewRequester(detailAnchor)){
    GrilladProductDetail(detail,tr,::close,photoModifier=Modifier.sharedElement(rememberSharedContentState("grillad-product-"+id),animatedVisibilityScope=this@AnimatedContent))
   }
  }
 }
}
@Composable private fun GrilladProductCard(item:JSONObject,selected:Boolean,enabled:Boolean,tr:(String)->String,onSelect:()->Unit,modifier:Modifier=Modifier,photoModifier:Modifier=Modifier,onDetail:()->Unit={}){
 val c=MaterialTheme.colorScheme
 val interaction=remember{MutableInteractionSource()}
 Surface(modifier.grilladScrollReveal().grilladPressMotion(interaction).selectable(selected=selected,enabled=enabled,role=Role.RadioButton,interactionSource=interaction,indication=androidx.compose.foundation.LocalIndication.current,onClick=onSelect).testTag("grillad.commerce.item."+item.optString("id")),shape=MaterialTheme.shapes.large,color=if(selected)c.primaryContainer else c.surface,border=BorderStroke(1.dp,if(selected)c.primary else c.outlineVariant)){
  Column(Modifier.fillMaxWidth().padding(10.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   GrilladMenuPhoto(item.optString("name"),tr,Modifier.fillMaxWidth(),photoModifier=photoModifier)
   Text(tr(item.optString("family")),style=MaterialTheme.typography.labelMedium,color=if(selected)c.onPrimaryContainer else c.onSurfaceVariant)
   Text(item.optString("name"),style=MaterialTheme.typography.titleMedium,color=if(selected)c.onPrimaryContainer else c.onSurface)
   Text(item.optString("price")+" F",style=MaterialTheme.typography.titleLarge,color=if(selected)c.onPrimaryContainer else c.onSurface)
   Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
    Text(item.optString("remaining")+" "+tr("disponibles"),Modifier.weight(1f),style=MaterialTheme.typography.bodySmall,color=if(selected)c.onPrimaryContainer else c.onSurfaceVariant)
    RadioButton(selected=selected,onClick=null,enabled=enabled)
   }
   TextButton(onDetail,modifier=Modifier.fillMaxWidth().testTag("grillad.commerce.card.detail."+item.optString("id"))){Text(tr("Voir la fiche"))}
  }
 }
}
@Composable internal fun GrilladQuantityInput(value:String,onChange:(String)->Unit,enabled:Boolean,tr:(String)->String,allowSigned:Boolean=false){
 val quantity=value.toLongOrNull()
 val haptic=androidx.compose.ui.platform.LocalHapticFeedback.current
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text(tr("Quantité"),style=MaterialTheme.typography.titleMedium)
  Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
   OutlinedButton({onChange(((quantity?:0L)-1L).coerceAtLeast(0L).toString());haptic.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.TextHandleMove)},enabled=enabled&&quantity!=null&&quantity>0,modifier=Modifier.sizeIn(minWidth=48.dp,minHeight=48.dp).semantics{contentDescription=tr("Diminuer la quantité")}){Text("−")}
   OutlinedTextField(value,onChange,modifier=Modifier.weight(1f),singleLine=true,label={Text(tr("Quantité"))},enabled=enabled,keyboardOptions=androidx.compose.foundation.text.KeyboardOptions(keyboardType=if(allowSigned)androidx.compose.ui.text.input.KeyboardType.Text else androidx.compose.ui.text.input.KeyboardType.Number))
   OutlinedButton({onChange(((quantity?:0L)+1L).toString());haptic.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.TextHandleMove)},enabled=enabled&&(quantity?:0L)<1000000,modifier=Modifier.sizeIn(minWidth=48.dp,minHeight=48.dp).semantics{contentDescription=tr("Augmenter la quantité")}){Text("+")}
  }
 }
}
