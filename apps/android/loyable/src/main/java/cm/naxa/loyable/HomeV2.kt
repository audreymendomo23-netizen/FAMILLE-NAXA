package cm.naxa.loyable

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.text.NumberFormat
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale

internal fun loyableHomeMoney(value:Long,locale:String):String =
 NumberFormat.getIntegerInstance(Locale.forLanguageTag(locale)).format(value)+" FCFA"

internal fun singleActiveLease(rows:List<JSONObject>,today:LocalDate):JSONObject? =
 rows.filter{row->
  !row.optBoolean("closed",true)&&runCatching{
   today>=LocalDate.parse(row.getString("starts_on"))&&today<=LocalDate.parse(row.getString("ends_on"))
  }.getOrDefault(false)
 }.singleOrNull()

private val HomeNavy=Color(0xFF102551)

@Composable internal fun LoyableTenantHomeSummary(api:LoyableAuth,s:NativeSession,locale:String,shared:TenantDossierReadState,active:Boolean){
 LaunchedEffect(s.access,active){
  if(active&&!shared.loaded.value&&!shared.loading.value&&!shared.error.value){
   shared.loading.value=true
   try{
    val found=withContext(Dispatchers.IO){api.property(s,"n5_dossiers",JSONObject()).getJSONArray("rows")}
    shared.rows.value=(0 until found.length()).map{found.getJSONObject(it)}
    shared.loaded.value=true
   }catch(e:CancellationException){throw e}catch(_:Exception){shared.error.value=true}
   finally{shared.loading.value=false}
  }
 }
 val subtitle=when(locale){"en"->"Monthly rent in your lease";"ar"->"الإيجار الشهري في العقد";"ff-CM"->"Njoɓdi lewru";else->"Loyer mensuel du bail"}
 val fallback=when(locale){
  "en"->"Find your rentals and receipts in your workspace."
  "ar"->"اعثر على عقودك وإيصالاتك في مساحتك."
  "ff-CM"->"Hollu fiilde e seedeeji maa."
  else->"Retrouve tes dossiers et quittances dans ton espace."
 }
 val lease=singleActiveLease(shared.rows.value,LocalDate.now(ZoneId.of("Africa/Douala"))).takeUnless{shared.error.value}
 val amount=lease?.optLong("monthly_rent",-1)?.takeIf{it>=0}
 Surface(Modifier.fillMaxWidth().testTag("living-home-business"),shape=MaterialTheme.shapes.large,color=HomeNavy,contentColor=Color.White){
  Column(Modifier.padding(11.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
   Text(subtitle,style=MaterialTheme.typography.titleMedium)
   if(amount!=null){
    Text(loyableHomeMoney(amount,locale),style=MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings="tnum"))
    val activeLabel=when(locale){"en"->"Active lease";"ar"->"عقد نشط";"ff-CM"->"Konngol jooni";else->"Bail actif"}
    val unit=lease?.optString("unit")?.takeIf{it.isNotBlank()}
    Text(listOfNotNull(activeLabel,unit).joinToString(" · "),style=MaterialTheme.typography.bodySmall,color=Color(0xFF9FE7D2))
   }else if(shared.loading.value)Text("…",style=MaterialTheme.typography.headlineSmall)
   else Text(fallback,style=MaterialTheme.typography.bodyMedium,color=Color(0xFFDDE9FF))
  }
 }
}

@Composable internal fun TenantHomeReceipt(api:LoyableAuth,s:NativeSession,locale:String,active:Boolean){
 var latest by remember(s.org,s.member,s.device){mutableStateOf<JSONObject?>(null)}
 LaunchedEffect(s.access,active){
  if(active){
   try{
    val docs=withContext(Dispatchers.IO){api.receiptHistory(s,0)}
    latest=(0 until docs.length()).mapNotNull{docs.optJSONObject(it)}.firstOrNull{it.optString("kind")=="quittance"}
   }catch(e:CancellationException){throw e}catch(_:Exception){latest=null}
  }
 }
 latest?.let{doc->ReceiptStoryCard(api,s,locale,doc,visible=active)}
}

/** Document bytes are never cached by the dashboard. The preview opens the same, server-authorized archive. */
@OptIn(ExperimentalSharedTransitionApi::class)
@Composable internal fun ReceiptStoryCard(api:LoyableAuth,s:NativeSession,locale:String,doc:JSONObject,visible:Boolean=true){
 val id=doc.optString("lookup_id")
 if(id.isBlank())return
 val period=doc.optString("period")
 val rent=doc.optString("kind")=="quittance"
 val label=when(locale){"en"->if(rent)"Rent receipt" else "Supporting document";"ff-CM"->"Ɗerewol joɓdi";else->if(rent)"Quittance" else "Justificatif"}
 val close=when(locale){"en"->"Back to documents";"ff-CM"->"Caggal";else->"Retour aux justificatifs"}
 var expanded by remember(s.org,s.member,s.device,id){mutableStateOf(false)}
 val motion=livingMotionEnabled()
 LaunchedEffect(visible){if(!visible)expanded=false}
 BackHandler(enabled=visible&&expanded){expanded=false}
 SharedTransitionLayout(Modifier.fillMaxWidth()){
  AnimatedContent(targetState=expanded,transitionSpec={
   fadeIn(livingMotionSpec(motion,180)) togetherWith fadeOut(livingMotionSpec(motion,140))
  },label="receipt-card-to-detail"){show->
   val shared=if(motion)Modifier.sharedBounds(rememberSharedContentState(key=id),animatedVisibilityScope=this) else Modifier
   if(show){
    Surface(modifier=shared.fillMaxWidth().testTag("living-receipt-story-detail"),shape=MaterialTheme.shapes.large,color=MaterialTheme.colorScheme.surfaceContainer){
     Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
      TextButton(onClick={expanded=false},modifier=Modifier.testTag("living-receipt-story-close")){Text(close)}
      Text(period,style=MaterialTheme.typography.titleMedium)
      doc.optString("number").takeIf{it.isNotBlank()}?.let{Text(it,style=MaterialTheme.typography.labelMedium)}
      ReceiptArchive(api,s,locale,id,quittance=rent,deposit=doc.optString("kind")=="deposit",kind=doc.optString("kind"),autoOpen=true,visualDetail=true)
     }
    }
   }else{
    OutlinedCard(onClick={expanded=true},enabled=visible,modifier=shared.fillMaxWidth().heightIn(min=52.dp).testTag("living-receipt-story-open")){
     Row(Modifier.fillMaxWidth().padding(12.dp),horizontalArrangement=Arrangement.SpaceBetween){
      Column(Modifier.weight(1f)){Text(label,style=MaterialTheme.typography.titleSmall);doc.optString("unit").takeIf{it.isNotBlank()}?.let{Text(it,style=MaterialTheme.typography.bodySmall)}}
      Text(period,style=MaterialTheme.typography.bodyMedium)
     }
    }
   }
  }
 }
}
