package cm.naxa.grillad

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import org.json.JSONObject

internal fun grilladCameraState(status:String)=when(status){"online"->"En ligne";"offline"->"Hors ligne";else->"État inconnu"}
internal fun grilladCameraColumns(width:Float,fontScale:Float)=if(width>=320f&&fontScale<=1.2f)2 else 1
internal fun grilladCameraLiveAllowed(available:Boolean,relay:Boolean,status:String)=available&&relay&&status=="online"
@Composable internal fun GrilladSecurityCenter(security:JSONObject?,request:suspend(JSONObject)->JSONObject){
 val available=security?.optBoolean("available")==true
 val cameras=if(available)rows(security?.optJSONArray("cameras"))else emptyList()
 var page by remember{mutableIntStateOf(0)}
 var selected by remember{mutableStateOf("")}
 val pages=((cameras.size+3)/4).coerceAtLeast(1);val index=page.coerceIn(0,pages-1)
 GrilladSectionTitle("Centre de surveillance",compact=true)
 Text(if(available)"Site lié à NAXA SECURITY." else "Aucune liaison autorisée.")
 Text("Aucun flux direct sans session autorisée du relais.",style=MaterialTheme.typography.bodySmall)
 if(!available){GrilladStatusBanner("Aucune liaison autorisée.",warning=true);return}
 if(cameras.isEmpty())Text("Aucune caméra autorisée disponible.")
 else{
  GrilladAdaptiveMetrics(listOf("Caméras" to cameras.size.toString(),"En ligne" to cameras.count{it.optString("status")=="online"}.toString()))
  BoxWithConstraints(Modifier.fillMaxWidth()){
   val columns=grilladCameraColumns(maxWidth.value,LocalDensity.current.fontScale)
   Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
    cameras.drop(index*4).take(4).chunked(columns).forEach{group->Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
     group.forEach{camera->val id=camera.optString("id");key(id){
      OutlinedCard(onClick={selected=id},modifier=Modifier.weight(1f).testTag("grillad.camera."+id),colors=CardDefaults.outlinedCardColors(containerColor=if(selected==id)MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface)){
       Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
        Surface(Modifier.fillMaxWidth().height(64.dp),shape=MaterialTheme.shapes.medium,color=MaterialTheme.colorScheme.surfaceContainerHigh){Box(contentAlignment=Alignment.Center){GrilladBetaTabIcon("Vidéosurveillance")}}
        Text(camera.optString("name"),style=MaterialTheme.typography.titleMedium)
        Text(grilladCameraState(camera.optString("status")),style=MaterialTheme.typography.labelLarge)
        Text("Inventaire",style=MaterialTheme.typography.bodySmall)
       }
      }
     }}
     repeat(columns-group.size){Spacer(Modifier.weight(1f))}
    }}
   }
  }
  if(pages>1)Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.SpaceBetween){
   TextButton({page=index-1},enabled=index>0){Text("Précédent")}
   Text("${index+1} / $pages")
   TextButton({page=index+1},enabled=index+1<pages){Text("Suivant")}
  }
 }
 cameras.firstOrNull{it.optString("id")==selected}?.let{c->
  key(selected){
   GrilladSectionTitle(c.optString("name"),compact=true)
   Text(grilladCameraState(c.optString("status")))
   if(c.optString("observed_at").isNotBlank())Text(c.optString("observed_at"))
   if(grilladCameraLiveAllowed(available,security?.optBoolean("live_request_available")==true,c.optString("status")))GrilladNativeWhepPlayer(c.optString("id"),request)
   else GrilladStatusBanner("Direct indisponible sans autorisation du relais.",warning=true)
   OutlinedButton({selected=""},modifier=Modifier.fillMaxWidth()){Text("Fermer le détail")}
  }
 }
 GrilladSectionTitle("Incidents",compact=true)
 val incidents=rows(security?.optJSONArray("incidents"))
 if(incidents.isEmpty())Text("Aucun incident disponible.")
 else incidents.forEach{GrilladSecondaryRow("Vidéosurveillance",it.optString("category"),it.optString("observed_at"))}
}
