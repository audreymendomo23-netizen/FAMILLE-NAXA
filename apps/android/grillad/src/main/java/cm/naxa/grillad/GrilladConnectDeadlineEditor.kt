package cm.naxa.grillad

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable internal fun GrilladConnectDeadlineEditor(enabled:Boolean,tr:(String)->String,request:suspend(JSONObject)->JSONObject){
 val scope=rememberCoroutineScope()
 val currentRequest by rememberUpdatedState(request)
 var revision by remember{mutableStateOf<Int?>(null)}
 var active by remember{mutableStateOf(false)}
 var minutes by remember{mutableStateOf("")}
 var busy by remember{mutableStateOf(false)}
 var message by remember{mutableStateOf("")}
 var warning by remember{mutableStateOf(false)}
 fun apply(v:JSONObject){
  val rev=v.optInt("revision",-1)
  val on=v.optBoolean("enabled")
  val duration=v.optInt("minutes",-1)
  check(rev>=0&&v.optBoolean("prospective_only")&&(!on||duration in 1..240))
  revision=rev;active=on;minutes=if(on)duration.toString() else ""
  warning=false;message=tr("Configuration synchronisée.")
 }
 GrilladRecord{
  Text(tr("Délais de préparation Connect"),style=MaterialTheme.typography.titleMedium)
  Text(tr("Objectif entre réception et commande prête. Les modifications concernent les nouvelles commandes."),style=MaterialTheme.typography.bodySmall)
  OutlinedButton({
   busy=true;revision=null;message=""
   scope.launch{try{apply(currentRequest(obj("action" to "connect_deadline_policy")))}catch(e:CancellationException){throw e}catch(_:Exception){warning=true;message=tr("Configuration indisponible. Actualisez avant de modifier.")}finally{busy=false}}
  },enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.connect.deadline.load")){Text(tr("Actualiser"))}
  if(message.isNotBlank())GrilladStatusBanner(message,warning=warning)
  val rev=revision
  if(rev!=null){
   Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){Text(tr("Activer les alertes de retard"),modifier=Modifier.weight(1f));Switch(checked=active,onCheckedChange={active=it},enabled=enabled&&!busy)}
   if(active)OutlinedTextField(minutes,{minutes=it},label={Text(tr("Délai cible (minutes)"))},keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number),singleLine=true,isError=minutes.toIntOrNull()?.let{it !in 1..240}?:true,enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth())
   Button({
    busy=true;message=""
    val body=obj("action" to "connect_deadline_policy","revision" to rev).put("minutes",if(active)minutes.toInt() else JSONObject.NULL)
    scope.launch{try{val v=currentRequest(body);check(v.optInt("revision")==rev+1);apply(v)}catch(e:CancellationException){throw e}catch(_:Exception){revision=null;warning=true;message=tr("Modification non confirmée. Actualisez avant de réessayer.")}finally{busy=false}}
   },enabled=enabled&&!busy&&rev<Int.MAX_VALUE&&(!active||minutes.toIntOrNull()?.let{it in 1..240}==true),modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.connect.deadline.save")){Text(tr("Enregistrer la configuration"))}
  }
 }
}
