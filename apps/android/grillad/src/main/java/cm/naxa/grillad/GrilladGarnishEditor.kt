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
import org.json.JSONArray
import org.json.JSONObject

internal data class GrilladGarnishBounds(val min:String,val max:String){
 fun valid():Boolean{
  val lo=min.toIntOrNull()?:return false
  val hi=max.toIntOrNull()?:return false
  return lo>=0&&hi in 1..100&&lo<=hi
 }
}

/** Configuration only: the current independent basket does not enforce a menu association. */
@Composable internal fun GrilladGarnishEditor(primary:JSONObject,items:List<JSONObject>,enabled:Boolean,tr:(String)->String,request:suspend(JSONObject)->JSONObject){
 val primaryId=primary.optString("id")
 if(primaryId.isBlank()||primary.optString("family") !in families||primary.optString("family")=="Accompagnements")return
 val scope=rememberCoroutineScope()
 val currentRequest by rememberUpdatedState(request)
 val sides=items.filter{it.optString("family")=="Accompagnements"&&it.optString("id").isNotBlank()}.distinctBy{it.optString("id")}
 val activeIds=sides.map{it.optString("id")}.toSet()
 var revision by remember(primaryId){mutableStateOf<Int?>(null)}
 var selected by remember(primaryId){mutableStateOf<Map<String,GrilladGarnishBounds>>(emptyMap())}
 var busy by remember(primaryId){mutableStateOf(false)}
 var message by remember(primaryId){mutableStateOf("")}
 var warning by remember(primaryId){mutableStateOf(false)}
 fun applyResponse(result:JSONObject){
  val rev=result.optInt("revision",-1)
  check(result.optString("primary_item")==primaryId&&rev>=0&&result.optBoolean("configuration_only"))
  val options=result.optJSONArray("options")?:error("Options")
  val next=linkedMapOf<String,GrilladGarnishBounds>()
  for(i in 0 until options.length()){
   val row=options.getJSONObject(i)
   val id=row.optString("item")
   val bounds=GrilladGarnishBounds(row.optString("min"),row.optString("max"))
   check(id.isNotBlank()&&bounds.valid()&&id !in next)
   next[id]=bounds
  }
  check(next.size<=20)
  selected=next;revision=rev;warning=false
  message=tr(if(rev==0)"Aucune règle enregistrée." else "Configuration synchronisée.")
 }
 GrilladRecord{
  Text(tr("Compatibilités des garnitures"),style=MaterialTheme.typography.titleMedium)
  Text(primary.optString("name"))
  Text(tr("Configuration uniquement : les règles ne sont pas encore imposées à la vente."),style=MaterialTheme.typography.bodySmall)
  OutlinedButton({
   busy=true;revision=null;message="";warning=false
   scope.launch{
    try{applyResponse(currentRequest(obj("action" to "garnish_rules","primary_item" to primaryId)))}
    catch(e:CancellationException){throw e}catch(_:Exception){warning=true;message=tr("Configuration indisponible. Actualisez avant de modifier.")}finally{busy=false}
   }
  },enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.garnish.rules.load")){Text(tr(if(busy)"Chargement" else "Actualiser"))}
  if(message.isNotBlank())GrilladStatusBanner(message,warning=warning)
  val rev=revision
  if(rev!=null){
   Text(tr("Version")+" : "+rev)
   if(sides.isEmpty())Text(tr("Aucun accompagnement actif."))
   sides.forEach{side->
    val id=side.optString("id")
    val bound=selected[id]
    key(id){
     Row(Modifier.fillMaxWidth(),verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){
      Checkbox(checked=bound!=null,onCheckedChange={checked->
       selected=if(checked)selected+(id to GrilladGarnishBounds("0","1")) else selected-id
      },enabled=enabled&&!busy&&(bound!=null||selected.size<20))
      Column(Modifier.weight(1f)){
       Text(side.optString("name"))
       Text(grilladQuantityLabel(side,"price")+" F · "+grilladQuantityLabel(side,"remaining"),style=MaterialTheme.typography.bodySmall)
      }
     }
     if(bound!=null){
      OutlinedTextField(bound.min,{selected=selected+(id to bound.copy(min=it))},label={Text(tr("Quantité minimale"))},enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth(),singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number),isError=!bound.valid())
      OutlinedTextField(bound.max,{selected=selected+(id to bound.copy(max=it))},label={Text(tr("Quantité maximale"))},enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth(),singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number),isError=!bound.valid())
     }
    }
   }
   selected.keys.filter{it !in activeIds}.forEach{id->
    Text(tr("Garniture inactive ou indisponible dans le catalogue.")+" · "+id.take(8))
    TextButton({selected=selected-id},enabled=enabled&&!busy){Text(tr("Retirer cette règle"))}
   }
   Button({
    val payload=JSONArray()
    selected.forEach{(id,bound)->payload.put(obj("item" to id,"min" to bound.min.toInt(),"max" to bound.max.toInt()))}
    busy=true;message="";warning=false
    scope.launch{
     try{val result=currentRequest(obj("action" to "garnish_rules","primary_item" to primaryId,"revision" to rev,"rules" to payload));check(result.optInt("revision")==rev+1);applyResponse(result)}
     catch(e:CancellationException){throw e}catch(_:Exception){revision=null;warning=true;message=tr("Modification non confirmée. Actualisez avant de réessayer.")}finally{busy=false}
    }
   },enabled=enabled&&!busy&&rev<Int.MAX_VALUE&&selected.size<=20&&selected.keys.all{it in activeIds}&&selected.values.all{it.valid()},modifier=Modifier.fillMaxWidth().heightIn(min=52.dp).testTag("grillad.garnish.rules.save")){Text(tr("Enregistrer la configuration"))}
  }
 }
}

@Composable internal fun GrilladGarnishPreview(primary:JSONObject,enabled:Boolean,tr:(String)->String,request:suspend(JSONObject)->JSONObject){
 val id=primary.optString("id")
 if(id.isBlank()||primary.optString("family") !in families||primary.optString("family")=="Accompagnements")return
 val scope=rememberCoroutineScope()
 val currentRequest by rememberUpdatedState(request)
 var result by remember(id){mutableStateOf<JSONObject?>(null)}
 var busy by remember(id){mutableStateOf(false)}
 var failed by remember(id){mutableStateOf(false)}
 OutlinedButton({
  busy=true;failed=false;result=null
  scope.launch{
   try{
    val v=currentRequest(obj("action" to "garnish_rules","primary_item" to id))
    check(v.optString("primary_item")==id&&v.optBoolean("configuration_only")&&v.optInt("revision",-1)>=0&&v.optJSONArray("options")!=null)
    result=v
   }catch(e:CancellationException){throw e}catch(_:Exception){failed=true}finally{busy=false}
  }
 },enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.garnish.preview")){Text(tr(if(busy)"Chargement" else "Consulter les garnitures configurées"))}
 if(failed)Text(tr("Configuration indisponible. Actualisez avant de modifier."),color=MaterialTheme.colorScheme.error)
 result?.let{v->
  GrilladRecord{
   Text(tr("Garnitures configurées"),style=MaterialTheme.typography.titleMedium)
   if(!v.optBoolean("configured"))Text(tr("Aucune règle de garniture configurée."))
   val options=rows(v.optJSONArray("options"))
   if(v.optBoolean("configured")&&options.isEmpty())Text(tr("Aucun accompagnement actif."))
   options.forEach{x->
    val active=x.optBoolean("active")
    Text(x.optString("name").takeIf{it.isNotBlank()&&it!="null"}?:tr("Garniture inactive ou indisponible dans le catalogue."))
    if(active)Text(grilladQuantityLabel(x,"price")+" F · "+grilladQuantityLabel(x,"remaining")+" · "+tr("Quantité minimale")+" "+x.optInt("min")+" / "+tr("Quantité maximale")+" "+x.optInt("max"),style=MaterialTheme.typography.bodySmall)
    else Text(tr("Garniture inactive ou indisponible dans le catalogue."),style=MaterialTheme.typography.bodySmall)
   }
   Text(tr("Les quantités sont indicatives : le panier actuel reste indépendant."),style=MaterialTheme.typography.bodySmall)
  }
 }
}
