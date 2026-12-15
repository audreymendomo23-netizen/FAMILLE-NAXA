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
  Text("Les règles sont appliquées au panier de compositions associées lorsque le serveur prend en charge ce parcours. La vente indépendante reste distincte.",style=MaterialTheme.typography.bodySmall)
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
   Text("Pour appliquer ces règles, utilisez le panier de compositions associées.",style=MaterialTheme.typography.bodySmall)
  }
 }
}

/** Explicit paid compositions. A single encrypted event is reserved by the caller before transport. */
@Composable internal fun GrilladPaidCompositionBasket(items:List<JSONObject>,selected:String,enabled:Boolean,confirmedEvent:String?,request:suspend(JSONObject)->JSONObject,submit:(String,JSONObject)->Unit){
 val scope=rememberCoroutineScope()
 val currentRequest by rememberUpdatedState(request)
 val groups=remember{mutableStateListOf<JSONObject>()}
 var event by remember{mutableStateOf<String?>(null)}
 var received by remember{mutableStateOf("")}
 var method by remember{mutableStateOf("cash")}
 var open by remember{mutableStateOf(false)}
 var busy by remember{mutableStateOf(false)}
 var message by remember{mutableStateOf("")}
 var config by remember(selected){mutableStateOf<JSONObject?>(null)}
 var quantity by remember(selected){mutableStateOf("1")}
 val sides=remember(selected){mutableStateMapOf<String,String>()}
 LaunchedEffect(confirmedEvent){if(event!=null&&confirmedEvent==event){groups.clear();received="";method="cash";event=null;config=null;sides.clear()}}
 val current=items.firstOrNull{it.optString("id")==selected&&it.optString("family") in families&&it.optString("family")!="Accompagnements"}
 val available=enabled&&!busy
 OutlinedButton({open=!open},enabled=enabled||open,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){Text("Panier de compositions associées ("+groups.size+")")}
 if(!open)return
 GrilladRecord{
  Text("Les compositions payantes utilisent les prix du catalogue. Chaque garniture reste liée à sa grillade.")
  if(current!=null)OutlinedButton({
   busy=true;message="";config=null;sides.clear()
   scope.launch{try{val v=currentRequest(obj("action" to "garnish_rules","primary_item" to selected));check(v.optString("primary_item")==selected&&v.optInt("revision")>0&&v.optJSONArray("options")!=null);config=v}catch(e:CancellationException){throw e}catch(_:Exception){message="Aucune composition configurée ou service indisponible."}finally{busy=false}}
  },enabled=available&&groups.size<10){Text("Charger les garnitures de "+current.optString("name"))}
  config?.let{v->
   val q=quantity.toLongOrNull()
   val options=rows(v.optJSONArray("options"))
   OutlinedTextField(quantity,{quantity=it},label={Text("Nombre de portions")},enabled=available,singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number))
   options.forEach{x->val id=x.optString("item");OutlinedTextField(sides[id].orEmpty(),{sides[id]=it},label={Text(x.optString("name")+" · "+x.optInt("min")+"–"+x.optInt("max")+" / portion")},enabled=available&&x.optBoolean("active"),singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number))}
   val valid=q!=null&&q in 1L..1000L&&current!=null&&current.optLong("price") in 1L..1000000000L&&options.all{x->val n=if(sides[x.optString("item")].isNullOrBlank())0L else sides[x.optString("item")]?.toLongOrNull();n!=null&&n in q*x.optLong("min")..q*x.optLong("max")&&(n==0L||x.optBoolean("active")&&x.optLong("price") in 1L..1000000000L)}
   Button({
    if(valid&&current!=null&&q!=null){
     val allocations=JSONArray()
     options.forEach{x->val n=sides[x.optString("item")]?.toLongOrNull()?:0L;if(n>0L)allocations.put(obj("item" to x.optString("item"),"qty" to n,"price" to x.optLong("price")))}
     groups.add(obj("primary" to obj("item" to selected,"qty" to q,"price" to current.optLong("price")),"sides" to allocations,"revision" to v.optInt("revision")))
     config=null;sides.clear();quantity="1";message=""
    }
   },enabled=available&&valid&&groups.size<10){Text("Ajouter la composition")}
  }
  val totals=linkedMapOf<String,Long>()
  var total=0L;var count=0;var valid=true
  groups.forEachIndexed{index,g->
   val primary=g.getJSONObject("primary")
   val lines=listOf(primary)+rows(g.optJSONArray("sides"))
   Text("Composition "+(index+1)+" · "+(items.firstOrNull{it.optString("id")==primary.optString("item")}?.optString("name")?:primary.optString("item")))
   lines.forEach{l->val id=l.optString("item");val n=l.optLong("qty");val price=l.optLong("price");count++;totals[id]=(totals[id]?:0L)+n;val sku=items.firstOrNull{it.optString("id")==id};if(sku==null||sku.optLong("price")!=price||n !in 1L..1000000L||price !in 1L..1000000000L)valid=false else total+=n*price;Text((sku?.optString("name")?:id)+" × "+n+" · "+price+" F")}
   TextButton({groups.removeAt(index)},enabled=available){Text("Retirer")}
  }
  valid=valid&&count in 1..20&&totals.all{(id,n)->n<=1000000L&&n<=(items.firstOrNull{it.optString("id")==id}?.optLong("remaining")?:-1L)}
  if(message.isNotBlank())GrilladStatusBanner(message,warning=true)
  if(groups.isNotEmpty()&&!valid)GrilladStatusBanner("Stock, prix ou limite du panier à vérifier.",warning=true)
  GrilladOperationAmount("Total indicatif",if(valid)"$total F" else "—")
  GrilladTenderChoice(method,enabled=available){method=it}
  OutlinedTextField(received,{received=it},label={Text("Montant reçu FCFA")},enabled=available,singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number))
  Button({
   val id=java.util.UUID.randomUUID().toString();event=id
   val array=JSONArray();groups.forEach{array.put(JSONObject(it.toString()))}
   submit(id,obj("compositions" to array,"received" to total,"method" to method))
  },enabled=available&&valid&&received.toLongOrNull()==total){Text("Valider les compositions")}
 }
}
