package cm.naxa.loyable

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** An already-authorized property snapshot; no payment write and no additional photo rights. */
@Composable internal fun OwnerHomeHoldings(api:LoyableAuth,s:NativeSession,locale:String,shared:PropertyWorkspaceState,active:Boolean,onPortfolio:()->Unit,onUnitLeases:(String)->Unit){
 if(s.role!="owner")return
 val labels=when(locale){
  "en"->listOf("My properties","View all")
  "ar"->listOf("عقاراتي","عرض الكل")
  "ff-CM"->listOf("Suuɗi am","Hollu fof")
  else->listOf("Mes biens","Voir tout")
 }
 LaunchedEffect(s.access,active){
  if(active&&shared.data.value==null&&!shared.busy.value){
   shared.busy.value=true
   try{shared.data.value=withContext(Dispatchers.IO){livingReadWithRetry{api.property(s,"list")}}}
   catch(e:CancellationException){throw e}
   catch(_:Exception){/* Existing route still offers an explicit retry. */}
   finally{shared.busy.value=false}
  }
 }
 var detail by remember(s.org,s.member,s.device){mutableStateOf("")}
 LaunchedEffect(active){if(!active)detail=""}
 val snapshot=shared.data.value
 fun rows(key:String):List<JSONObject>{
  val array=snapshot?.optJSONArray(key)?:return emptyList()
  return (0 until array.length()).mapNotNull(array::optJSONObject)
 }
 val units=rows("units").filter{it.optString("id").isNotBlank()}
 val featured=units.firstOrNull()?:return
 val profiles=rows("unit_profiles").associateBy{it.optString("unit_id")}
 val id=featured.getString("id")
 val location=listOf(
  profiles[id]?.optString("neighborhood").orEmpty(),
  rows("sites").firstOrNull{it.optString("id")==featured.optString("site_id")}?.optString("name").orEmpty()
 ).filter{it.isNotBlank()}.distinct().joinToString(" · ")
 OutlinedCard(onClick={detail=id},enabled=active,modifier=Modifier.fillMaxWidth().testTag("owner-home-property-card")){
  Row(Modifier.fillMaxWidth().padding(horizontal=10.dp),verticalAlignment=Alignment.CenterVertically){
   Column(Modifier.weight(1f).padding(vertical=6.dp)){
    Text(labels[0],style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.primary)
    Text(featured.optString("label"),style=MaterialTheme.typography.titleMedium)
    if(location.isNotBlank())Text(location,style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
   }
   TextButton(onClick=onPortfolio,enabled=active,modifier=Modifier.heightIn(min=48.dp).testTag("owner-home-property-all")){Text(labels[1])}
  }
 }
 if(active&&detail==id){
  val photo=rows("unit_photos").firstOrNull{it.optString("unit_id")==id}?.optString("id").orEmpty()
  OwnerPropertyStory(api,s,locale,id,featured.optString("label"),profiles[id],photo,
   onDismiss={detail=""},onLease={detail="";onUnitLeases(id)})
 }
}
