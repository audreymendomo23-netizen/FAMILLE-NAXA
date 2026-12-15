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
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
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

internal data class TenantHomeDue(val date:LocalDate,val balance:Long)

internal fun upcomingTenantDue(rows:List<JSONObject>,lease:JSONObject,today:LocalDate):TenantHomeDue? {
 val id=lease.optString("lease_id").takeIf{it.isNotBlank()}?:return null
 val ends=runCatching{LocalDate.parse(lease.getString("ends_on"))}.getOrNull()?:return null
 return rows.asSequence().filter{it.optString("lease_id")==id}.mapNotNull{row->
  val date=runCatching{LocalDate.parse(row.getString("due_on"))}.getOrNull()?:return@mapNotNull null
  val balance=row.optLong("balance",0)
  if(date>=today&&date<=ends&&balance>0)TenantHomeDue(date,balance) else null
 }.minByOrNull{it.date}
}

private val HomeNavy=Color(0xFF102551)

@Composable internal fun LoyableTenantHomeSummary(api:LoyableAuth,s:NativeSession,locale:String,shared:TenantDossierReadState,active:Boolean,today:LocalDate=LocalDate.now(ZoneId.of("Africa/Douala"))){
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
 val lease=singleActiveLease(shared.rows.value,today).takeUnless{shared.error.value}
 val leaseId=lease?.optString("lease_id")
 var due by remember(s.access,leaseId,today){mutableStateOf<TenantHomeDue?>(null)}
 LaunchedEffect(s.access,leaseId,active,today){
  if(active&&lease!=null&&!leaseId.isNullOrBlank()){
   due=null
   try{
    val rows=withContext(Dispatchers.IO){api.property(s,"bulk_list").getJSONArray("dues")}
    due=upcomingTenantDue((0 until rows.length()).mapNotNull{rows.optJSONObject(it)},lease,today)
   }catch(e:CancellationException){throw e}catch(_:Exception){due=null}
  }
 }
 val amount=lease?.optLong("monthly_rent",-1)?.takeIf{it>=0}
 val next=due
 val title=when{
  next!=null->when(locale){"en"->"Next rent due";"ar"->"الإيجار القادم";"ff-CM"->"Njoɓdi ardoowi";else->"Prochaine échéance"}
  amount!=null->when(locale){"en"->"Monthly rent in your lease";"ar"->"الإيجار الشهري في العقد";"ff-CM"->"Njoɓdi lewru";else->"Loyer mensuel du bail"}
  else->when(locale){"en"->"Your rent and receipts";"ar"->"الإيجار والإيصالات";"ff-CM"->"Njoɓdi e seedeeji";else->"Vos loyers et quittances"}
 }
 Surface(Modifier.fillMaxWidth().testTag("living-home-business"),shape=MaterialTheme.shapes.large,color=HomeNavy,contentColor=Color.White){
  Column(Modifier.padding(11.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
   Text(title,style=MaterialTheme.typography.titleMedium)
   val displayAmount=next?.balance?:amount
   if(displayAmount!=null){
    Text(loyableHomeMoney(displayAmount,locale),style=MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings="tnum"))
    val unit=lease?.optString("unit")?.takeIf{it.isNotBlank()}
    val detail=if(next!=null){
     next.date.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).withLocale(Locale.forLanguageTag(locale)))
    }else when(locale){"en"->"Active lease";"ar"->"عقد نشط";"ff-CM"->"Konngol jooni";else->"Bail actif"}
    Text(listOfNotNull(detail,unit).joinToString(" · "),style=MaterialTheme.typography.bodySmall,color=Color(0xFF9FE7D2))
   }else if(shared.loading.value)Text("…",style=MaterialTheme.typography.headlineSmall)
   else{
    val fallback=when(locale){
     "en"->"View your payment history and documents."
     "ar"->"اطّلع على سجل المدفوعات والمستندات."
     "ff-CM"->"Hollu fiilde e seedeeji maa."
     else->"Retrouvez vos paiements et justificatifs."
    }
    Text(fallback,style=MaterialTheme.typography.bodyMedium,color=Color(0xFFDDE9FF))
   }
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
 val close=when(locale){"en"->"Back to documents";"ar"->"العودة إلى المستندات";"ff-CM"->"Caggal";else->"Retour aux justificatifs"}
 val number=doc.optString("number").takeUnless{doc.isNull("number")||it.isBlank()}
 val unit=doc.optString("unit").takeUnless{doc.isNull("unit")||it.isBlank()}
 @Composable fun ReceiptIndexContent(){
  Column(Modifier.fillMaxWidth().padding(horizontal=14.dp,vertical=10.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
   Text(label,style=MaterialTheme.typography.labelLarge,color=MaterialTheme.colorScheme.secondary)
   period.takeUnless{doc.isNull("period")||it.isBlank()}?.let{Text(it,style=MaterialTheme.typography.titleMedium)}
   unit?.let{Text(it,style=MaterialTheme.typography.bodyMedium)}
   number?.let{Text(it,style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)}
  }
 }
 var expanded by remember(s.org,s.member,s.device,id){mutableStateOf(false)}
 LaunchedEffect(visible){if(!visible)expanded=false}
 if(s.role=="tenant"){
  OutlinedCard(onClick={expanded=true},enabled=visible,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp).testTag("living-receipt-story-open")){
   ReceiptIndexContent()
  }
  if(expanded&&visible)androidx.compose.ui.window.Dialog(onDismissRequest={expanded=false},
   properties=androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth=false,decorFitsSystemWindows=false,securePolicy=androidx.compose.ui.window.SecureFlagPolicy.SecureOn)){
   Surface(Modifier.fillMaxSize().testTag("living-receipt-story-detail"),color=MaterialTheme.colorScheme.background){
    Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).padding(horizontal=12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
     TextButton(onClick={expanded=false},modifier=Modifier.heightIn(min=48.dp).testTag("living-receipt-story-close")){Text(close)}
     Surface(Modifier.fillMaxWidth().testTag("living-receipt-story-identity"),shape=MaterialTheme.shapes.medium,
      color=MaterialTheme.colorScheme.surfaceContainerLow){ReceiptIndexContent()}
     Box(Modifier.weight(1f).fillMaxWidth()){
      ReceiptArchive(api,s,locale,id,quittance=rent,deposit=doc.optString("kind")=="deposit",kind=doc.optString("kind"),autoOpen=true,visualDetail=true,dockedDetail=true)
     }
    }
   }
  }
  return
 }
 val motion=livingMotionEnabled()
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
     ReceiptIndexContent()
    }
   }
  }
 }
}
