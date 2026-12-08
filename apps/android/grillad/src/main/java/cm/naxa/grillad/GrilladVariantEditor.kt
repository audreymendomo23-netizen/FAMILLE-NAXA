package cm.naxa.grillad
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

internal val grilladVariantFields=listOf("type" to "Type / espèce / découpe","portion" to "Portion / taille","cuisson" to "Préparation / cuisson","assaisonnement" to "Assaisonnement")
@Composable internal fun GrilladVariantEditor(item:String,enabled:Boolean,tr:(String)->String,request:suspend (JSONObject)->JSONObject){
 var open by remember{mutableStateOf(false)};var rev by remember{mutableStateOf<Long?>(null)}
 var values by remember{mutableStateOf<Map<String,String>>(emptyMap())}
 var busy by remember{mutableStateOf(false)};var status by remember{mutableStateOf("")}
 val scope=rememberCoroutineScope()
 fun apply(v:JSONObject){rev=v.optLong("revision",-1).takeIf{it>=0};val a=v.optJSONObject("attributes");values=grilladVariantFields.associate{(k,_)->k to (a?.optString(k).orEmpty())}}
 LaunchedEffect(open,item){if(open){rev=null;status="";try{apply(request(obj("action" to "variant_read","item" to item)))}catch(e:CancellationException){throw e}catch(_:Exception){status=tr("Configuration indisponible.")}}}
 OutlinedButton({open=!open},enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth()){Text(tr("Configurer la composition"))}
 if(open)GrilladRecord{
  Text(tr("Chaque combinaison conserve le prix et le stock de son propre article."))
  grilladVariantFields.forEach{(k,label)->OutlinedTextField(values[k].orEmpty(),{values=values+(k to it.take(60))},label={Text(tr(label))},enabled=enabled&&!busy&&rev!=null,modifier=Modifier.fillMaxWidth(),singleLine=true)}
  Button({val expected=rev?:return@Button;busy=true;status="";scope.launch{try{
   val attributes=JSONObject();values.forEach{(k,v)->if(v.trim().isNotEmpty())attributes.put(k,v.trim())}
   val result=request(obj("action" to "variant_write","item" to item,"revision" to expected,"attributes" to attributes));check(result.optLong("revision")==expected+1);apply(result);status=tr("Préparation enregistrée.")
  }catch(e:CancellationException){throw e}catch(_:Exception){rev=null;status=tr("Enregistrement non confirmé. Rouvrez la configuration.")}finally{busy=false}}},enabled=enabled&&!busy&&rev!=null,modifier=Modifier.fillMaxWidth()){Text(tr("Enregistrer la composition"))}
  if(status.isNotBlank())Text(status)
 }
}
