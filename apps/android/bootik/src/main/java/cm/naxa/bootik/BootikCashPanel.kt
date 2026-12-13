package cm.naxa.bootik
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.runtime.*
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONArray
import java.text.NumberFormat
import java.util.Locale
import java.util.UUID

private enum class BootikCashView(val id:String,val label:String){
 POSITION("position","Poste"), SALE("sale","Vente"), RECEIPTS("receipts","Reçus"), JOURNAL("journal","Mouvements")
}

private val cashNavy=Color(0xFF052163)
private val cashOrange=Color(0xFFFC7820)

@Composable
private fun BootikCashSummary(status:String,registerName:String?,basketSize:Int,total:Double,modifier:Modifier=Modifier){
 Surface(modifier.fillMaxWidth().testTag("bootik-cash-summary"),color=cashNavy,contentColor=Color.White,shape=MaterialTheme.shapes.large){
  Column(Modifier.padding(horizontal=14.dp,vertical=10.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
   Text("Caisse connectée",style=MaterialTheme.typography.titleMedium,modifier=Modifier.semantics{heading()})
   Text(status,style=MaterialTheme.typography.bodySmall,color=cashOrange,modifier=Modifier.testTag("bootik-cash-session-state"))
   if(!registerName.isNullOrBlank())Text(registerName,style=MaterialTheme.typography.bodySmall)
   if(basketSize>0){
    val formatted=remember(total){NumberFormat.getNumberInstance(Locale.FRANCE).format(total)}
    Text("${if(basketSize==1)"1 ligne" else "$basketSize lignes"} · $formatted FCFA",style=MaterialTheme.typography.titleSmall,modifier=Modifier.testTag("bootik-cash-basket-summary"))
   }
  }
 }
}

@Composable
private fun BootikCashSection(view:BootikCashView,title:String,subtitle:String?=null,body:@Composable ColumnScope.()->Unit){
 Surface(Modifier.fillMaxWidth().testTag("bootik-cash-pane-"+view.id),
  color=if(isSystemInDarkTheme())MaterialTheme.colorScheme.surface else Color.White,
  shape=MaterialTheme.shapes.large,
 ){
  Column(Modifier.padding(10.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
   Text(title,style=MaterialTheme.typography.titleMedium,modifier=Modifier.semantics{heading()})
   if(subtitle!=null)Text(subtitle,style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
   body()
  }
 }
}

@OptIn(ExperimentalLayoutApi::class,ExperimentalFoundationApi::class)
@Composable fun BootikCashPanel(api:BootikApi,session:BootikSession,site:String){
 val scope=rememberCoroutineScope();val manager=session.role!="staff"
 var section by remember{mutableStateOf(BootikCashView.POSITION)}
 val revealSection=remember{BringIntoViewRequester()}
 fun select(view:BootikCashView){
  if(view==section)return
  section=view
  scope.launch{withFrameNanos{};revealSection.bringIntoView()}
 }
 var acts by remember{mutableStateOf<List<JSONObject>>(emptyList())};var act by remember{mutableStateOf("")};var registers by remember{mutableStateOf<List<JSONObject>>(emptyList())};var sessions by remember{mutableStateOf<List<JSONObject>>(emptyList())};var items by remember{mutableStateOf<List<JSONObject>>(emptyList())}
 var reg by remember{mutableStateOf("")};var sid by remember{mutableStateOf("")};var code by remember{mutableStateOf("")};var name by remember{mutableStateOf("")};var opening by remember{mutableStateOf("0")};var query by remember{mutableStateOf("")};var item by remember{mutableStateOf("")};var qty by remember{mutableStateOf("1")};var basket by remember{mutableStateOf<List<JSONObject>>(emptyList())}
 var tender by remember{mutableStateOf("")};var movement by remember{mutableStateOf("expense")};var amount by remember{mutableStateOf("")};var reason by remember{mutableStateOf("")};var counted by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")}
 var customers by remember{mutableStateOf<List<JSONObject>>(emptyList())};var customer by remember{mutableStateOf("")};var mode by remember{mutableStateOf("cash")};var cashPart by remember{mutableStateOf("0")};var otherPart by remember{mutableStateOf("")};var other by remember{mutableStateOf("orange_money")};var reference by remember{mutableStateOf("")};var receipt by remember{mutableStateOf<JSONObject?>(null)};var creditDue by remember{mutableStateOf("")};var receipts by remember{mutableStateOf<List<JSONObject>>(emptyList())};var receiptDays by remember{mutableStateOf(30)};var receiptTruncated by remember{mutableStateOf(false)}
 val context=LocalContext.current
 val pending=remember{mutableMapOf<String,Pair<String,String>>()}
 fun rows(a:JSONArray)=(0 until a.length()).map{a.getJSONObject(it)}
 suspend fun call(a:String,p:JSONObject)=api.operation(session,site,a,p)
 fun task(f:suspend()->Unit){if(busy)return;busy=true;message="";scope.launch{try{f()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){message=if(e.message=="OFFLINE_DRAFT_SAVED")"Brouillon caisse enregistré localement. Aucun encaissement confirmé. Consultez la file Stock et achats." else if(e.message=="CASH_RECOVERY_PENDING")"Vente non confirmée sur cet appareil. Vérifiez la file Stock et achats avant de recommencer." else e.message?.takeIf{it.startsWith("APPROVAL:")}?.removePrefix("APPROVAL:")?:"Opération non confirmée. Vérifiez les droits et la connexion."}finally{busy=false}}}
 suspend fun refresh(){val v=call("cash-state",JSONObject().put("activity_id",act));registers=rows(v.getJSONArray("registers"));sessions=rows(v.getJSONArray("sessions"));customers=rows(v.optJSONArray("customers")?:JSONArray())}
 suspend fun mutate(kind:String,p:JSONObject):JSONObject{p.put("activity_id",act).put("kind",kind);val fp=p.toString();val old=pending[kind];val id=if(old?.first==fp)old.second else UUID.randomUUID().toString().also{pending[kind]=fp to it};p.put("request_id",id);val result=call("cash-action",p);if(result.has("approval_state")){val refused=result.optString("approval_state")=="refused";if(refused)pending.remove(kind);error("APPROVAL:"+if(refused)"Approbation refusée." else "Demande soumise. Réessayez avec les mêmes données après validation.")};val field=when(kind){"register"->"register_id";"open","close"->"session_id";"checkout"->"checkout_id";else->"movement_id"};check(result.getString(field)==if(kind=="close")p.getString("session_id") else id);pending.remove(kind);message="Opération caisse confirmée.";try{refresh()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){registers=emptyList();sessions=emptyList();sid="";message="Opération confirmée ; rechargez les caisses."};return result}
 fun money(x:String)=x.toLongOrNull()?.let{it>=0}==true
 val chosen=sessions.find{it.getString("id")==sid&&it.isNull("closed_at")};val selected=items.find{it.getString("item_id")==item};val total=basket.sumOf{it.getDouble("quantity")*it.getDouble("unit_price_fcfa")}
 val exportReceipt=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")){uri->if(uri!=null){val rec=receipt;if(rec!=null)task{val report=mutableListOf<List<Any?>>(listOf("BOOTIK — Reçu de vente"),listOf(rec.getString("number")),listOf(rec.getString("issued_at")),listOf(rec.getString("site")),listOf(rec.getString("customer")))
 rows(rec.getJSONArray("lines")).forEach{x->report.add(listOf(x.getString("item"),x.getString("quantity"),x.getString("unit"),x.getString("amount_fcfa")+" FCFA"))}
 rows(rec.getJSONArray("payments")).forEach{x->report.add(listOf(x.getString("method"),x.getString("amount_fcfa")+" FCFA",when(x.getString("state")){"declared_unverified"->"Déclaré, non rapproché";"credit_outstanding"->"Crédit non encaissé";else->"Espèces enregistrées"}))}
 if(!rec.isNull("credit_due_date"))report.add(listOf("Échéance crédit",rec.getString("credit_due_date")))
 report.add(listOf("Total",rec.getString("total_fcfa")+" FCFA"));report.add(listOf("Monnaie rendue",rec.getString("change_fcfa")+" FCFA"));report.add(listOf("Reçu de gestion, non facture fiscale certifiée."))
 withContext(Dispatchers.IO){context.contentResolver.openOutputStream(uri,"w")?.use{BootikReportExport.writePdf(it,report,"BOOTIK — Reçu de vente","Reçu de gestion")}?:error("Export indisponible")};message="Reçu exporté."
 }}}

 val status=when{
  chosen==null->"Aucune session sélectionnée"
  chosen.optBoolean("own")->"Votre session est ouverte"
  else->"Session d’un autre opérateur"
 }
 BootikCashSummary(status,chosen?.optString("register_name"),basket.size,total,Modifier.bringIntoViewRequester(revealSection))
 val views=if(manager)BootikCashView.entries else BootikCashView.entries.filter{it!=BootikCashView.JOURNAL}
 FlowRow(Modifier.fillMaxWidth().testTag("bootik-cash-navigation"),horizontalArrangement=Arrangement.spacedBy(6.dp)){
  views.forEach{view->
   FilterChip(selected=section==view,onClick={select(view)},label={Text(view.label)},
    modifier=Modifier.heightIn(min=48.dp).testTag("bootik-cash-view-"+view.id))
  }
 }
 if(busy)LinearProgressIndicator(Modifier.fillMaxWidth())
 when(section){
  BootikCashView.POSITION->BootikCashSection(section,"Poste de caisse","Choisissez une activité puis une caisse ou une session."){
 Button(enabled=!busy,onClick={task{acts=rows(call("activities",JSONObject()).getJSONArray("activities"))}}){Text("Charger les activités caisse")}
 acts.forEach{x->Row{RadioButton(act==x.getString("id"),{act=x.getString("id");registers=emptyList();sessions=emptyList();items=emptyList();reg="";sid="";item="";basket=emptyList();customers=emptyList();customer="";receipt=null;receipts=emptyList();receiptTruncated=false},enabled=!busy);Text(x.getString("display_name"))}}
 Button(enabled=!busy&&act.isNotBlank(),onClick={task{refresh();items=rows(api.fetchCatalog(session,site)).filter{it.optString("activity_id")==act&&!it.optBoolean("is_serialized")}.distinctBy{it.getString("item_id")}}}){Text("Charger les caisses et articles")}
 if(manager){OutlinedTextField(code,{code=it},label={Text("Code caisse")},enabled=!busy);OutlinedTextField(name,{name=it},label={Text("Nom caisse")},enabled=!busy);Button(enabled=!busy&&act.isNotBlank()&&code.isNotBlank()&&name.isNotBlank(),onClick={task{mutate("register",JSONObject().put("code",code).put("name",name));code="";name=""}}){Text("Créer la caisse")}}
 registers.forEach{x->Row{RadioButton(reg==x.getString("id"),{reg=x.getString("id")},enabled=!busy&&!x.getBoolean("occupied"));Text(x.getString("name")+if(x.getBoolean("occupied"))" — ouverte" else "")}}
 OutlinedTextField(opening,{opening=it},label={Text("Fonds initial FCFA")},enabled=!busy);Button(enabled=!busy&&reg.isNotBlank()&&money(opening),onClick={task{sid=mutate("open",JSONObject().put("register_id",reg).put("opening_float_fcfa",opening.toLong())).getString("session_id")}}){Text("Ouvrir la caisse")}
 sessions.filter{it.isNull("closed_at")}.forEach{x->Row{RadioButton(sid==x.getString("id"),{sid=x.getString("id");basket=emptyList()},enabled=!busy);Text(x.getString("register_name")+if(x.getBoolean("own"))" — Ma session" else " — Autre opérateur")}}
 chosen?.let{Text("Solde théorique espèces : "+it.getString("theoretical_fcfa")+" FCFA")}
   if(chosen?.optBoolean("own")==true)TextButton(onClick={select(BootikCashView.SALE)},modifier=Modifier.heightIn(min=48.dp)){Text("Aller au panier")}
  }
  BootikCashView.SALE->BootikCashSection(section,"Panier et règlement","Les autres moyens déclarés restent à rapprocher. Une vente hors caisse n’est pas encaissée ici."){
   if(chosen?.optBoolean("own")!=true)Text(
    "Sélectionnez votre session dans Poste pour encaisser.",
    style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.error
   )
 OutlinedTextField(query,{query=it},label={Text("Recherche article panier")},enabled=!busy)
 items.filter{BootikCatalogSearch.matches(it.getString("display_name")+" "+it.optString("sku")+" "+it.optString("barcode"),query)}.take(100).forEach{x->Row{RadioButton(item==x.getString("item_id"),{item=x.getString("item_id")},enabled=!busy);Text(x.getString("display_name")+" — "+x.getString("unit_price_fcfa")+" FCFA")}}
 OutlinedTextField(qty,{qty=it},label={Text("Quantité panier (unité de base)")},enabled=!busy)
 Button(enabled=!busy&&chosen?.optBoolean("own")==true&&selected!=null&&qty.toDoubleOrNull()?.let{it.isFinite()&&it>0}==true&&basket.size<20&&basket.none{it.getString("item_id")==item},onClick={selected?.let{basket=basket+JSONObject().put("item_id",item).put("unit_code",it.getString("base_unit_code")).put("quantity",qty.toDouble()).put("unit_price_fcfa",it.getLong("unit_price_fcfa")).put("name",it.getString("display_name"))}}){Text("Ajouter au panier caisse")}
 basket.forEach{x->Row{Text(x.getString("name")+" × "+x.getString("quantity"));TextButton(enabled=!busy,onClick={basket=basket.filterNot{it.getString("item_id")==x.getString("item_id")}}){Text("Retirer du panier")}}}
 Text("Montant panier : $total FCFA")
 Text("Client de la vente");Row{RadioButton(customer=="",{customer=""},enabled=!busy);Text("Comptoir")}
 customers.forEach{x->Row{RadioButton(customer==x.getString("id"),{customer=x.getString("id")},enabled=!busy);Text(x.getString("display_name"))}}
 (listOf("cash" to "Espèces","mixed" to "Autre moyen ou mixte")+(if(manager)listOf("credit" to "Crédit client")else emptyList())).forEach{(k,l)->Row{RadioButton(mode==k,{mode=k},enabled=!busy);Text(l)}}
 if(mode=="mixed"){
  OutlinedTextField(cashPart,{cashPart=it},label={Text("Part espèces FCFA")},enabled=!busy)
  listOf("orange_money" to "Orange Money","mtn_money" to "MTN Mobile Money","card" to "Carte","bank" to "Virement").forEach{(k,l)->Row{RadioButton(other==k,{other=k},enabled=!busy);Text(l)}}
  OutlinedTextField(otherPart,{otherPart=it},label={Text("Part autre moyen FCFA")},enabled=!busy)
  OutlinedTextField(reference,{if(it.length<=80)reference=it},label={Text("Référence du règlement déclaré")},enabled=!busy)
 }
 if(mode=="credit"){OutlinedTextField(cashPart,{cashPart=it},label={Text("Acompte espèces FCFA")},enabled=!busy);OutlinedTextField(creditDue,{creditDue=it},label={Text("Échéance crédit AAAA-MM-JJ")},enabled=!busy);Text("Reste à crédit : "+(total-(cashPart.toDoubleOrNull()?:0.0))+" FCFA")}
 OutlinedTextField(tender,{tender=it},label={Text("Espèces remises FCFA")},enabled=!busy)
 val validMixed=money(cashPart)&&money(otherPart)&&(otherPart.toLongOrNull()?:0)>0&&(cashPart.toDoubleOrNull()?:0.0)+(otherPart.toDoubleOrNull()?:0.0)==total&&(tender.toLongOrNull()?:-1)>=(cashPart.toLongOrNull()?:0)&&(cashPart.toLongOrNull()!=0L||tender.toLongOrNull()==0L)&&reference.trim().length>=3
 val validCredit=customer.isNotBlank()&&creditDue.matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}"))&&money(cashPart)&&(cashPart.toDoubleOrNull()?:0.0)<total&&total%1.0==0.0&&(tender.toLongOrNull()?:-1)>=(cashPart.toLongOrNull()?:0)&&(cashPart.toLongOrNull()!=0L||tender.toLongOrNull()==0L)
 Button(enabled=!busy&&chosen?.optBoolean("own")==true&&basket.isNotEmpty()&&money(tender)&&(if(mode=="cash")(tender.toDoubleOrNull()?:0.0)>=total else if(mode=="credit")validCredit else validMixed),onClick={task{
  val lines=JSONArray();basket.forEach{x->lines.put(JSONObject(x.toString()).apply{remove("name")})}
  val p=JSONObject().put("session_id",sid).put("lines",lines).put("tender_fcfa",tender.toLong()).put("customer_id",if(customer.isBlank())JSONObject.NULL else customer)
  if(mode=="mixed"){val parts=JSONArray();if(cashPart.toLong()>0)parts.put(JSONObject().put("method","cash").put("amount_fcfa",cashPart.toLong()));parts.put(JSONObject().put("method",other).put("amount_fcfa",otherPart.toLong()).put("reference",reference.trim()));p.put("payments",parts)}
  if(mode=="credit"){val parts=JSONArray();if(cashPart.toLong()>0)parts.put(JSONObject().put("method","cash").put("amount_fcfa",cashPart.toLong()));parts.put(JSONObject().put("method","credit").put("amount_fcfa",total.toLong()-cashPart.toLong()));p.put("payments",parts).put("credit_due_date",creditDue)}
  val x=mutate("checkout",p);receipt=x.optJSONObject("receipt");basket=emptyList();tender="";cashPart="0";otherPart="";reference="";creditDue="";message="Vente caisse confirmée. Monnaie à rendre : "+x.getString("change_fcfa")+" FCFA • reçu "+x.getString("checkout_id")
 }}){Text(if(mode=="cash")"Valider le panier espèces" else "Valider le paiement déclaré")}
   if(receipt!=null)TextButton(onClick={select(BootikCashView.RECEIPTS)},modifier=Modifier.heightIn(min=48.dp)){Text("Afficher le reçu")}
  }
  BootikCashView.RECEIPTS->BootikCashSection(section,"Historique des reçus"){
 Row{listOf(7,30,90).forEach{d->RadioButton(receiptDays==d,{receiptDays=d;receipts=emptyList();receiptTruncated=false},enabled=!busy);Text("$d j")}}
 Button(enabled=!busy&&act.isNotBlank(),onClick={task{val v=call("cash-receipts",JSONObject().put("activity_id",act).put("days",receiptDays));receipts=rows(v.getJSONArray("items"));receiptTruncated=v.getBoolean("truncated")}}){Text("Charger les reçus")}
 receipts.forEach{x->val rec=x.getJSONObject("receipt");Text(rec.getString("number")+" · "+rec.getString("total_fcfa")+" FCFA");TextButton(enabled=!busy,onClick={receipt=rec}){Text("Consulter ce reçu")}}
 if(receiptTruncated)Text("100 premiers reçus ; réduisez la période.")
 receipt?.let{rec->Text("Reçu "+rec.getString("number")+" · "+rec.getString("total_fcfa")+" FCFA");Button(enabled=!busy,onClick={exportReceipt.launch(rec.getString("number")+".pdf")}){Text("Exporter le reçu PDF")}}
  }
  BootikCashView.JOURNAL->if(manager)BootikCashSection(section,"Mouvements et clôture"){
 listOf("expense" to "Dépense","in" to "Entrée","out" to "Sortie").forEach{(k,l)->Row{RadioButton(movement==k,{movement=k},enabled=!busy);Text(l)}}
 OutlinedTextField(amount,{amount=it},label={Text("Montant mouvement caisse FCFA")},enabled=!busy);OutlinedTextField(reason,{reason=it},label={Text("Motif mouvement ou écart caisse")},enabled=!busy)
 Button(enabled=!busy&&chosen!=null&&money(amount)&&(amount.toLongOrNull()?:0)>0&&reason.trim().length>=3,onClick={task{mutate("movement",JSONObject().put("session_id",sid).put("movement_kind",movement).put("amount_fcfa",amount.toLong()).put("reason",reason));amount="";reason=""}}){Text("Enregistrer le mouvement caisse")}
 OutlinedTextField(counted,{counted=it},label={Text("Espèces comptées à la clôture FCFA")},enabled=!busy)
 Button(enabled=!busy&&chosen!=null&&money(counted),onClick={task{val x=mutate("close",JSONObject().put("session_id",sid).put("counted_close_fcfa",counted.toLong()).put("reason",reason));sid="";basket=emptyList();reason="";message="Caisse clôturée. Écart : "+x.getString("variance_fcfa")+" FCFA"}}){Text("Clôturer la caisse")}

  }
 }
 if(message.isNotBlank())Text(message,modifier=Modifier.testTag("bootik-cash-result").semantics{liveRegion=LiveRegionMode.Polite})
}
