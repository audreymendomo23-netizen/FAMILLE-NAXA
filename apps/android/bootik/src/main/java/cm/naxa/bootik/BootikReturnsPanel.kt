package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import kotlinx.coroutines.launch
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.json.JSONArray
import java.util.UUID
@Composable fun BootikReturnsPanel(api:BootikApi,session:BootikSession,site:String,activity:String){
 val scope=rememberCoroutineScope();val context=LocalContext.current;var data by remember{mutableStateOf<JSONObject?>(null)};var line by remember{mutableStateOf("")};var qty by remember{mutableStateOf("")};var disposition by remember{mutableStateOf("blocked")};var reason by remember{mutableStateOf("")};var note by remember{mutableStateOf("")};var movement by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var export by remember{mutableStateOf<JSONObject?>(null)};val pending=remember{mutableMapOf<String,Pair<String,String>>()}
 fun rows(a:JSONArray?)=if(a==null)emptyList()else(0 until a.length()).map{a.getJSONObject(it)}
 suspend fun call(a:String,p:JSONObject=JSONObject())=api.operation(session,site,a,p.put("activity_id",activity))
 suspend fun load(){data=call("return-state")}
 fun run(block:suspend()->Unit){if(busy)return;busy=true;message="";scope.launch{try{block()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){message="Opération non confirmée. Vérifiez la vente, les droits et les quantités."}finally{busy=false}}}
 suspend fun save(p:JSONObject){val k=p.getString("kind");val fp=p.toString();val old=pending[k];val id=if(old?.first==fp)old.second else UUID.randomUUID().toString().also{pending[k]=fp to it};check(call("return-action",p.put("request_id",id)).getString("event_id")==id);pending.remove(k);message="Opération confirmée dans le registre.";try{load()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){data=null;message="Opération confirmée. Rechargez les retours."}}
 val launcher=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")){uri->if(uri!=null){val x=export;if(x!=null)run{val report=listOf(listOf(x.getString("number")),listOf(x.getString("created_at")),listOf("Quantité",x.getString("quantity")),listOf("Montant",x.getString("amount_fcfa")+" FCFA"),listOf("Motif",x.getString("reason")),listOf("Remboursement rattaché",x.getString("refunded_fcfa")+" FCFA"),listOf("Document de gestion non fiscal."));withContext(Dispatchers.IO){context.contentResolver.openOutputStream(uri,"w")?.use{BootikReportExport.writePdf(it,report,"BOOTIK — Avoir de gestion","Avoir non fiscal")}?:error("Export")};message="Avoir exporté."}}}
 Text("Retours, avoirs de gestion et remboursements espèces",style=MaterialTheme.typography.titleMedium);Text("Uniquement ventes réglées intégralement en espèces.")
 Button(enabled=!busy,onClick={run{load()}}){Text("Charger les retours")}
 data?.let{d->val lines=rows(d.optJSONArray("lines"));val sel=lines.firstOrNull{it.getString("sale_id")==line};val q=qty.toDoubleOrNull()
 if(session.role=="promoteur"){
  lines.forEach{x->Row{RadioButton(line==x.getString("sale_id"),{line=x.getString("sale_id")},enabled=!busy);Text(x.optString("receipt_number")+" · "+x.getString("display_name")+" · "+x.getString("remaining_quantity"))}}
  OutlinedTextField(qty,{qty=it},label={Text("Quantité retournée")},enabled=!busy)
  listOf("blocked" to "Bloqué, non vendable","sellable" to "Vérifié, remis en vente").forEach{(k,l)->Row{RadioButton(disposition==k,{disposition=k},enabled=!busy);Text(l)}}
  OutlinedTextField(reason,{if(it.length<=500)reason=it},label={Text("Motif du retour")},enabled=!busy)
  Button(enabled=!busy&&sel!=null&&q!=null&&q.isFinite()&&q>0&&q<=sel.getDouble("remaining_quantity")&&reason.trim().length>=3,onClick={run{val x=checkNotNull(sel);save(JSONObject().put("kind","receive").put("checkout_id",x.getString("checkout_id")).put("sale_id",x.getString("sale_id")).put("quantity",checkNotNull(q)).put("disposition",disposition).put("reason",reason.trim()));qty="";reason=""}}){Text("Confirmer le retour physique")}
 }
 val items=rows(d.optJSONArray("items"))
 items.forEach{x->Text(x.getString("number")+" · Avoir "+x.getString("amount_fcfa")+" · Restant "+x.getString("due_fcfa")+" FCFA");TextButton(enabled=!busy,onClick={export=x;launcher.launch(x.getString("number")+".pdf")}){Text("Exporter l’avoir PDF")}}
 if(session.role=="promoteur"){
  Text("Avoir à rembourser");items.filter{it.getString("due_fcfa")!="0"}.forEach{x->Row{RadioButton(note==x.getString("id"),{note=x.getString("id");movement=""},enabled=!busy);Text(x.getString("number")+" · "+x.getString("due_fcfa")+" FCFA")}}
  val selected=items.firstOrNull{it.getString("id")==note};if(selected!=null){val ref="Remboursement "+selected.getString("number");Text("Enregistrer une sortie de caisse autorisée avec le motif exact : "+ref+". Recharger.")
   rows(d.optJSONArray("movements")).filter{it.getString("reason")==ref}.forEach{x->Row{RadioButton(movement==x.getString("id"),{movement=x.getString("id")},enabled=!busy);Text(x.getString("amount_fcfa")+" FCFA")}}
   Button(enabled=!busy&&movement.isNotBlank(),onClick={run{save(JSONObject().put("kind","refund").put("return_id",note).put("movement_id",movement));movement=""}}){Text("Rattacher le remboursement déclaré")}
  }
 }
 };Text("Aucun transfert d'argent automatique. Document de gestion non fiscal.");Text(message)
}
