package cm.naxa.bootik

import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException
import org.json.JSONObject
import java.time.LocalDate
import java.util.UUID

@Composable internal fun BootikB2bTours(api:BootikApi,session:BootikSession,site:String,activity:String){
 val promoteur=session.role=="promoteur"
 if(!promoteur&&session.functionCode!="delivery")return
 val scope=rememberCoroutineScope()
 var options by remember{mutableStateOf<JSONObject?>(null)}
 var detail by remember{mutableStateOf<JSONObject?>(null)}
 var driver by remember{mutableStateOf("")}
 var date by remember{mutableStateOf("")}
 var territory by remember{mutableStateOf("")}
 var receiver by remember{mutableStateOf("")}
 var selectedStop by remember{mutableStateOf("")}
 var pending by remember{mutableStateOf<Pair<String,String>?>(null)}
 var busy by remember{mutableStateOf(false)}
 var status by remember{mutableStateOf("")}
 fun rows(obj:JSONObject?,key:String)=obj?.optJSONArray(key)?.let{a->(0 until a.length()).map{a.getJSONObject(it)}}.orEmpty()
 suspend fun request(k:String,p:JSONObject=JSONObject())=api.networkDeliveryDocument(session,site,activity,k,p)
 suspend fun refresh(route:String?=null){
  options=request("route-options")
  if(route!=null)detail=request("route-view",JSONObject().put("route_id",route))
 }
 fun perform(block:suspend ()->Unit){if(busy)return;busy=true;status="";scope.launch{
  try{block()}catch(e:CancellationException){throw e}catch(_:Exception){status="Action non confirmée. Vérifiez vos droits ou réessayez."}finally{busy=false}
 }}
 Text("Tournées",style=MaterialTheme.typography.titleMedium)
 OutlinedButton(enabled=!busy,onClick={perform{refresh(detail?.optString("route_id"));if(rows(options,"routes").isEmpty())status="Aucune tournée disponible."}}){Text("Charger les tournées")}
 rows(options,"routes").forEach{r->OutlinedButton(enabled=!busy,onClick={perform{
  detail=request("route-view",JSONObject().put("route_id",r.getString("id")));selectedStop="";receiver=""
 }}){Text(r.getString("delivery_date")+" · "+r.getString("territory"))}}
 if(promoteur&&options!=null){
  val drivers=rows(options,"drivers")
  if(drivers.isEmpty())Text("Aucun livreur nommé et admissible sur ce site.")
  drivers.forEach{d->FilterChip(selected=driver==d.getString("id"),onClick={driver=d.getString("id")},enabled=!busy,label={Text(d.getString("name"))})}
  OutlinedTextField(date,{date=it.take(10)},label={Text("Date (AAAA-MM-JJ)")},enabled=!busy)
  OutlinedTextField(territory,{territory=it.take(100)},label={Text("Territoire")},enabled=!busy)
  Button(enabled=!busy&&driver.isNotBlank()&&territory.isNotBlank()&&runCatching{LocalDate.parse(date)}.isSuccess,onClick={perform{
   val form=JSONObject().put("driver_id",driver).put("delivery_date",date).put("territory",territory.trim())
   val fingerprint=form.toString()
   if(pending?.first!=fingerprint)pending=fingerprint to UUID.randomUUID().toString()
   val id=pending!!.second;check(request("route-create",form.put("route_id",id)).getString("route_id")==id)
   pending=null;date="";territory="";driver=""
   status="Tournée créée."
   try{refresh(id)}catch(e:CancellationException){throw e}catch(_:Exception){detail=null;options=null;status="Tournée créée. Rechargez les tournées pour l’afficher."}
  }}){Text("Créer la tournée")}
 }
 detail?.let{r->
  val id=r.getString("route_id"); val stops=rows(r,"stops")
  Text(r.getString("delivery_date")+" · "+r.getString("territory"),style=MaterialTheme.typography.titleSmall)
  stops.forEach{s->
   Text(s.getInt("position").toString()+". "+s.getString("item"))
   if(s.optBoolean("proof_registered"))Text("Preuve enregistrée")
   else if(session.member==r.getString("driver_id")&&s.optBoolean("proof_eligible")){
    val order=s.getString("order_id")
    OutlinedButton(enabled=!busy,onClick={selectedStop=order;receiver=""}){Text("Saisir la preuve")}
    if(selectedStop==order){
     OutlinedTextField(receiver,{receiver=it.take(100)},label={Text("Nom du réceptionnaire")},enabled=!busy)
     Button(enabled=!busy&&receiver.trim().length>=2,onClick={perform{
      val proof=request("proof-register",JSONObject().put("route_id",id).put("order_id",order)
        .put("receiver",receiver.trim()).put("received_quantity",s.getString("received_quantity")))
      check(proof.optBoolean("proof_registered")&&proof.optString("order_id")==order)
      receiver="";selectedStop="";status="Preuve enregistrée."
      try{refresh(id)}catch(e:CancellationException){throw e}catch(_:Exception){detail=null;status="Preuve enregistrée. Rechargez les tournées pour l’afficher."}
     }}){Text("Enregistrer la preuve")}
    }
   }
  }
  val next=(stops.maxOfOrNull{it.getInt("position")}?:0)+1
  if(promoteur&&next<=250)rows(options,"orders").forEach{o->
   OutlinedButton(enabled=!busy,onClick={perform{
    val order=o.getString("id")
    val res=request("route-add",JSONObject().put("route_id",id).put("order_id",order).put("position",next))
    check(res.optString("order_id")==order&&res.optInt("position")==next)
    status="Commande ajoutée."
    try{refresh(id)}catch(e:CancellationException){throw e}catch(_:Exception){detail=null;options=null;status="Commande ajoutée. Rechargez les tournées pour l’afficher."}
   }}){Text("Ajouter : "+o.getString("item"))}
  }
 }
 if(status.isNotBlank())Text(status)
}
