package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable internal fun ZippleCollaborativeCashHistory(api:ZippleBusiness,session:Session,site:String,en:Boolean,enabled:Boolean){
 val t:(String,String)->String={fr,eng->if(en)eng else fr}
 val scope=rememberCoroutineScope()
 var expanded by remember{mutableStateOf(false)}
 var rows by remember{mutableStateOf<List<JSONObject>?>(null)}
 var busy by remember{mutableStateOf(false)}
 var error by remember{mutableStateOf(false)}
 var generation by remember{mutableIntStateOf(0)}
 LaunchedEffect(enabled){if(!enabled){generation++;rows=null;busy=false;error=false}}
 OutlinedButton(onClick={expanded=!expanded}){Text(t("Mes règlements communs enregistrés","My recorded group payments"))}
 if(expanded)Column(Modifier.fillMaxWidth().padding(8.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text(t("Les 100 derniers règlements confirmés de votre compte, même après clôture. Une opération absente ne prouve pas un échec : vérifiez avant de percevoir à nouveau.","Last 100 confirmed payments on your account, including closed sessions. Missing history does not prove failure; verify before collecting again."))
  TextButton(enabled=enabled&&!busy,onClick={
   busy=true;error=false;rows=null;val id=++generation
   scope.launch{
    try{val r=api.call(session,site,"collaboration_collection_history") as? JSONObject?:error("UNCONFIRMED");val a=r.getJSONArray("collections");if(id==generation)rows=(0 until a.length()).map{a.getJSONObject(it)}}
    catch(c:CancellationException){throw c}catch(_:Exception){if(id==generation)error=true}finally{if(id==generation)busy=false}
   }
  }){Text(t("Consulter les règlements","View recorded payments"))}
  if(error)Text(t("Historique non confirmé. Réessayez en ligne.","History unconfirmed. Retry online."))
  if(enabled&&rows?.isEmpty()==true)Text(t("Aucun règlement confirmé dans cet historique.","No confirmed payment in this history."))
  if(enabled)rows?.forEach{r->
   Text(r.optString("table_label")+" · "+r.optLong("amount_xaf")+" FCFA",style=MaterialTheme.typography.titleMedium)
   Text(runCatching{java.time.OffsetDateTime.parse(r.optString("settled_at")).atZoneSameInstant(java.time.ZoneId.of("Africa/Douala")).format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"))}.getOrDefault(""))
   Text(t("Référence de confirmation : ","Confirmation ID: ")+r.optString("group_id"))
  }
 }
}
