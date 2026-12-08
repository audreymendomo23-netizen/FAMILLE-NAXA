package cm.naxa.bootik

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import android.content.Context
import java.security.MessageDigest
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

private val consignStates=mapOf("requested" to "Demandé","accepted" to "Accepté","in_transit" to "En transit","received" to "Réceptionné","cancelled" to "Annulé")
private val identityKeys=listOf("family","brand","capacity","owner","packaging","unit","state")
private fun sameIdentity(a:JSONObject,b:JSONObject)=identityKeys.all{a.has(it)&&!a.isNull(it)&&a.optString(it)==b.optString(it)}
private fun rows(j:JSONObject,key:String)=j.getJSONArray(key).let{a->(0 until a.length()).map{a.getJSONObject(it)}}
private fun positive(v:String,max:Long)=v.matches(Regex("[0-9]{1,10}"))&&(v.toLongOrNull()?:0L) in 1L..max

private fun consignDigest(value:String)=MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8)).joinToString(""){"%02x".format(it.toInt() and 255)}
private val consignUuid=Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
internal class ConsignJournal(context:Context,session:BootikSession,site:String,activity:String){
 private val prefs=context.getSharedPreferences("bootik_consignment_recovery",Context.MODE_PRIVATE)
 private val key=consignDigest(listOf(session.organization,session.member,session.scopeStamp,site,activity).joinToString("|"))
 init{require(listOf(session.organization,session.member,site,activity).all{consignUuid.matches(it)}&&session.scopeStamp.matches(Regex("[0-9a-f]{32}")))}
 fun read():Pair<String,String>?=prefs.getString(key,null)?.let{val j=JSONObject(it);val id=j.getString("id");val digest=j.getString("digest");require(consignUuid.matches(id)&&digest.matches(Regex("[0-9a-f]{64}")));id to digest}
 fun reserve(payload:JSONObject):String{
  val digest=consignDigest(payload.toString());read()?.let{require(it.second==digest);return it.first}
  val id=UUID.randomUUID().toString();require(prefs.edit().putString(key,JSONObject().put("id",id).put("digest",digest).toString()).commit());require(read()?.first==id);return id
 }
 fun clear(id:String){require(read()?.first==id&&prefs.edit().remove(key).commit())}
}
internal fun validateConsignReceipt(r:JSONObject):String{
 require(consignUuid.matches(r.getString("id"))&&r.get("financial_effect")==false)
 val n=listOf("quantity","shipped","received","damaged","in_transit").map{k->val v=r.get(k);require(v is Number);val x=v.toLong();require(x>=0&&v.toDouble()==x.toDouble());x}
 require(n[0]>0&&n[1]<=n[0]&&n[2]<=n[1]&&n[3]<=n[2]&&n[4]==n[1]-n[2])
 return consignStates[r.getString("state")]?:error("Invalid receipt")
}

@Composable internal fun BootikConsignmentPanel(api:BootikApi,session:BootikSession,site:String,activity:String){
 key(session,site,activity){ConsignmentScope(api,session,site,activity)}
}
@Composable private fun ConsignmentScope(api:BootikApi,session:BootikSession,site:String,activity:String){
 val scope=rememberCoroutineScope();val context=LocalContext.current.applicationContext
 var data by remember{mutableStateOf<JSONObject?>(null)}
 var link by remember{mutableStateOf("")};var balance by remember{mutableStateOf("")};var quantity by remember{mutableStateOf("")}
 var amounts by remember{mutableStateOf<Map<String,String>>(emptyMap())};var damaged by remember{mutableStateOf<Map<String,String>>(emptyMap())};var dest by remember{mutableStateOf<Map<String,String>>(emptyMap())}
 var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 suspend fun call(p:JSONObject)=api.operation(session,site,"network-trade",JSONObject(p.toString()).put("activity_id",activity))
 suspend fun refresh(){val r=call(JSONObject().put("kind","consign-list"));require(r.getString("universe") in listOf("retailer","distributor"));listOf("links","balances","returns").forEach{r.getJSONArray(it)};data=r}
 fun run(p:JSONObject){if(busy)return;busy=true;msg="";scope.launch{
 try{if(p.getString("kind")=="consign-list"){refresh()}else{
  val journal=ConsignJournal(context,session,site,activity)
  if(p.getString("kind")=="consign-recover"){
   val pending=journal.read()
   if(pending==null){msg="Aucune opération en attente sur ce périmètre.";return@launch}
   val r=call(JSONObject().put("kind","consign-receipt").put("request_id",pending.first))
   require(r.getString("request_id")==pending.first&&r.get("confirmed") is Boolean)
   if(!r.getBoolean("confirmed")){require(!r.has("receipt"));msg="Confirmation non retrouvée. Ressaisissez exactement la même action ou contactez le support.";return@launch}
   val state=validateConsignReceipt(r.getJSONObject("receipt"));journal.clear(pending.first);msg=state
   try{refresh()}catch(e:CancellationException){throw e}catch(_:Exception){data=null;msg="$state · Actualisez les consignes"}
  }else{
   val id=journal.reserve(p)
   val r=call(JSONObject(p.toString()).put("request_id",id));val state=validateConsignReceipt(r)
   require(r.getString("id")==if(p.getString("kind")=="consign-request")id else p.getString("return_id"))
   journal.clear(id);msg=state
   try{refresh()}catch(e:CancellationException){throw e}catch(_:Exception){data=null;msg="$state · Actualisez les consignes"}
  }
 }}catch(e:CancellationException){throw e}catch(_:Exception){msg="Opération non confirmée ou stockage indisponible. Vérifiez la confirmation avant toute nouvelle action."}finally{busy=false}
 }}
 Text("Retours de contenants vides",style=MaterialTheme.typography.titleMedium)
 Text("Retour physique uniquement, sans remboursement automatique. Connexion requise.")
 OutlinedButton(enabled=!busy,onClick={run(JSONObject().put("kind","consign-list"))}){Text("Actualiser les consignes")}
 OutlinedButton(enabled=!busy,onClick={run(JSONObject().put("kind","consign-recover"))}){Text("Vérifier une opération non confirmée")}
 data?.let{d->
 val supplier=d.getString("universe")=="distributor";val all=rows(d,"balances")
 val family=rows(d,"links").firstOrNull{it.getString("id")==link}?.optString("family")
 val matches=all.filter{it.getJSONObject("identity").optString("family")==family}
 val selected=matches.firstOrNull{it.getString("balance_id")==balance}
 if(!supplier){
 Text("Partenaire des consignes");rows(d,"links").forEach{x->val id=x.getString("id");Row{RadioButton(link==id,{link=id;balance=""},enabled=!busy);Text(x.getString("partner_name"))}}
 Text("Contenant vide à retourner");matches.forEach{x->val id=x.getString("balance_id");Row{RadioButton(balance==id,{balance=id},enabled=!busy);Text(x.getString("display_name")+" · "+x.getString("available")+" disponible(s)")}}
 OutlinedTextField(quantity,{quantity=it},label={Text("Quantité de contenants")},enabled=!busy)
 Button(enabled=!busy&&selected!=null&&positive(quantity,minOf(1000000000L,selected?.optString("available")?.toBigDecimalOrNull()?.toLong()?:0L)),onClick={run(JSONObject().put("kind","consign-request").put("link_id",link).put("balance_id",balance).put("quantity",quantity))}){Text("Demander le retour des contenants")}
 }
 rows(d,"returns").forEach{x->
 val id=x.getString("id");val state=x.getString("state");val identity=x.getJSONObject("identity");val shipped=x.getLong("shipped");val received=x.getLong("received")
 val limit=if(supplier)shipped-received else x.getLong("quantity")-shipped;val amount=amounts[id].orEmpty();val bad=damaged[id]?:"0"
 val compatible=all.filter{sameIdentity(it.getJSONObject("identity"),identity)}
 fun action(kind:String)=JSONObject().put("kind",kind).put("return_id",id)
 Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
 Text(identity.optString("brand")+" · "+identity.optString("capacity")+" · "+identity.optString("packaging"),style=MaterialTheme.typography.titleSmall)
 Text((consignStates[state]?:state)+" · "+x.getLong("quantity")+" demandé(s) · "+(shipped-received)+" en transit · "+received+" reçu(s) · "+x.getLong("damaged")+" endommagé(s)")
 if(supplier&&state=="requested"){
 Text("Stock de réception");compatible.forEach{b->val bid=b.getString("balance_id");Row{RadioButton(dest[id]==bid,{dest=dest+(id to bid)},enabled=!busy);Text(b.getString("display_name"))}}
 Button(enabled=!busy&&compatible.any{it.getString("balance_id")==dest[id]},onClick={run(action("consign-accept").put("balance_id",dest[id]))}){Text("Accepter les contenants")}
 }
 if(!supplier&&state in listOf("requested","accepted")&&shipped==0L)OutlinedButton(enabled=!busy,onClick={run(action("consign-cancel"))}){Text("Annuler le retour physique")}
 if(limit>0&&((supplier&&state=="in_transit")||(!supplier&&state in listOf("accepted","in_transit")))){
 OutlinedTextField(amount,{amounts=amounts+(id to it)},label={Text(if(supplier)"Quantité reçue" else "Quantité expédiée")},enabled=!busy)
 if(supplier)OutlinedTextField(bad,{damaged=damaged+(id to it)},label={Text("Dont endommagés")},enabled=!busy)
 Button(enabled=!busy&&positive(amount,limit)&&(!supplier||(bad.matches(Regex("[0-9]{1,10}"))&&(bad.toLongOrNull()?:Long.MAX_VALUE)<=(amount.toLongOrNull()?:0L))),onClick={val p=action(if(supplier)"consign-receive" else "consign-ship").put("quantity",amount);if(supplier)p.put("damaged_quantity",bad);run(p)}){Text(if(supplier)"Confirmer la réception physique" else "Confirmer l’expédition physique")}
 }
 }}}
 if(rows(d,"returns").isEmpty())Text("Aucun retour sur ce périmètre.")
 }
 Text(msg)
}
