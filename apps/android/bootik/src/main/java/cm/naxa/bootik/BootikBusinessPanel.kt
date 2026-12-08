package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import org.json.JSONObject
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.UUID

@Composable fun BootikBusinessPanel(api:BootikApi,session:BootikSession,site:String,activity:String,activityName:String){
 val scope=rememberCoroutineScope();val context=LocalContext.current
 var network by remember{mutableStateOf<JSONObject?>(null)};var forecast by remember{mutableStateOf<JSONObject?>(null)};var lead by remember{mutableStateOf("3")};var history by remember{mutableStateOf(7)}
 var days by remember{mutableStateOf(7)};var overview by remember{mutableStateOf<JSONObject?>(null)}
 var tasks by remember{mutableStateOf<JSONObject?>(null)};var partners by remember{mutableStateOf<List<Triple<String,String,String>>>(emptyList())}
 var partner by remember{mutableStateOf<Pair<String,String>?>(null)};var due by remember{mutableStateOf("")};var note by remember{mutableStateOf("")}
 var pending by remember{mutableStateOf<Pair<String,String>?>(null)};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")}
 suspend fun call(action:String,p:JSONObject=JSONObject())=api.operation(session,site,action,p.put("activity_id",activity))
 fun run(block:suspend()->Unit){if(busy)return;busy=true;message="";scope.launch{try{block()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){message="Opération non confirmée. Vérifiez vos droits ou réessayez."}finally{busy=false}}}
 suspend fun send(data:JSONObject){val fp=data.toString();if(pending?.first!=fp)pending=fp to UUID.randomUUID().toString();val id=pending!!.second
  check(call("followup-action",data.put("request_id",id)).getString("event_id")==id);pending=null;message="Suivi CRM confirmé."
  try{tasks=call("followup-list")}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){tasks=null;message="Suivi CRM confirmé. Actualisez la liste."}
 }
 suspend fun exportTo(uri:android.net.Uri,pdf:Boolean){
  val fresh=call("business-overview",JSONObject().put("days",days));overview=fresh
  val rows=bootikBusinessReportRows(fresh,session.sites.firstOrNull{it.id==site}?.name?:site,activityName)
  withContext(Dispatchers.IO){context.contentResolver.openOutputStream(uri,"w")?.use{if(pdf)BootikReportExport.writePdf(it,rows) else BootikReportExport.writeXlsx(it,rows)}?:error("Export indisponible")}
  message="Rapport exporté."
 }
 val pdfLauncher=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")){uri->if(uri!=null)run{exportTo(uri,true)}}
 val excelLauncher=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")){uri->if(uri!=null)run{exportTo(uri,false)}}
 Text("Pilotage métier par activité",style=MaterialTheme.typography.titleMedium)
 Row{listOf(1,7,30).forEach{d->Row{RadioButton(days==d,{days=d;overview=null},enabled=!busy);Text("$d j")}}}
 Button(enabled=!busy,onClick={run{overview=call("business-overview",JSONObject().put("days",days))}}){Text("Actualiser le pilotage métier")}
 overview?.let{o->
  Text(if(o.getString("universe")=="retailer")"Détaillants" else "Distributeurs")
  BootikMetricCard("Ventes enregistrées",o.getString("revenue_fcfa")+" FCFA",o.getString("sales_lines")+" lignes")
  BootikMetricCard("Marge brute",if(o.isNull("gross_margin_fcfa"))"Indéterminée (coûts manquants)" else o.getString("gross_margin_fcfa")+" FCFA","Hors charges et retours non raccordés")
  BootikMetricCard("Commandes ouvertes",o.getString("open_purchase_orders"),"Dette fournisseurs : "+o.getString("supplier_payable_fcfa")+" FCFA")
  BootikMetricCard("Alertes stock",o.getString("low_stock_count"),"200 premières au maximum")
  val a=o.getJSONArray("replenishment");for(i in 0 until a.length()){val x=a.getJSONObject(i);Text(x.getString("name")+" · disponible "+x.getString("available")+" "+x.getString("unit")+" · commandes ouvertes "+x.getString("open_purchase_quantity")+" · suggestion "+x.getString("suggested_quantity"))}
  Text("Suggestion indicative. Aucun achat transmis automatiquement.")
 overview?.let{o->Text("Conseils de gestion — règles locales");if(o.isNull("gross_margin_fcfa"))Text("Compléter les coûts d’achat avant toute décision de marge.");if(o.optString("supplier_payable_fcfa").toBigIntegerOrNull()?.signum()==1)Text("Examiner les échéances fournisseurs.");if(o.optInt("low_stock_count")>0)Text("Vérifier les alertes et propositions de réapprovisionnement.");if(o.optInt("open_purchase_orders")>0)Text("Contrôler les réceptions des commandes ouvertes.");if(o.optInt("sales_lines")==0)Text("Aucune ligne de vente : vérifier la période et les opérations en attente.");Text("Aucun modèle IA connecté ni décision automatique.")}
 }
 Button(enabled=!busy&&overview!=null,onClick={pdfLauncher.launch("bootik-pilotage-"+days+"j.pdf")}){Text("Exporter le pilotage PDF")}
 Button(enabled=!busy&&overview!=null,onClick={excelLauncher.launch("bootik-pilotage-"+days+"j.xlsx")}){Text("Exporter le pilotage Excel")}
 Text("Prévision de rupture",style=MaterialTheme.typography.titleMedium)
 Row{listOf(7,30).forEach{d->RadioButton(history==d,{history=d;forecast=null},enabled=!busy);Text("$d j")}}
 OutlinedTextField(lead,{lead=it;forecast=null},label={Text("Délai de livraison estimé (jours)")},enabled=!busy)
 Button(enabled=!busy&&lead.toIntOrNull()?.let{it in 1..90}==true,onClick={run{forecast=null;forecast=call("stock-forecast",JSONObject().put("days",history).put("lead_days",lead.toInt()))}}){Text("Calculer les prévisions")}
 forecast?.let{f->Text("Relevé : "+f.getString("as_of")+" · "+f.getInt("history_days")+" jours complets");val items=f.getJSONArray("items");for(i in 0 until items.length()){val x=items.getJSONObject(i);Text(x.getString("display_name")+" — "+(if(x.getString("status")=="estimate")(if(x.optBoolean("at_risk"))"Risque de rupture · " else "")+x.getString("days_to_stockout")+" jours estimés · besoin avant arrivages : "+x.getString("suggested_before_inbound")+" "+x.getString("base_unit_code") else "Historique insuffisant"));Text("Commandé, non reçu : "+x.optString("open_purchase_quantity","Non renseigné")+" "+x.getString("base_unit_code"),style=MaterialTheme.typography.bodySmall)};if(f.optBoolean("truncated"))Text("200 premiers articles")}
 Text("Les commandes ouvertes ne sont pas déduites : date de livraison non confirmée. Estimation hors saisonnalité et demande non satisfaite. Validation humaine obligatoire.")
 Text("Mon réseau de distribution",style=MaterialTheme.typography.titleMedium)
 Button(enabled=!busy,onClick={run{network=null;network=call("network-links")}}){Text("Actualiser les partenaires du réseau")}
 network?.let{n->val items=n.getJSONArray("items");Text("${items.length()} relation(s) active(s)");if(items.length()==0)Text("Aucun partenaire actif pour cette activité.");for(i in 0 until items.length()){val x=items.getJSONObject(i);Text(x.getString("partner_name")+" · "+x.getString("partner_profile")+" · "+x.getString("product_family_code"))};if(n.optBoolean("truncated"))Text("200 premières relations")}
 if(session.role=="promoteur"){BootikNetworkInvitations(api,session,site,activity);BootikNetworkTrade(api,session,site,activity)}
 Text("Agenda CRM — clients et fournisseurs",style=MaterialTheme.typography.titleMedium)
 Button(enabled=!busy,onClick={run{val a=call("partners");val t=call("followup-list");partners=listOf("customers" to "customer","suppliers" to "supplier").flatMap{(k,kind)->val rows=a.getJSONArray(k);(0 until rows.length()).map{val x=rows.getJSONObject(it);Triple(kind,x.getString("id"),x.getString("display_name"))}};tasks=t}}){Text("Charger le suivi CRM")}
 partners.forEach{(kind,id,label)->Row{RadioButton(partner==(kind to id),{partner=kind to id},enabled=!busy);Text((if(kind=="customer")"Client : " else "Fournisseur : ")+label)}}
 OutlinedTextField(due,{due=it},label={Text("Échéance du suivi AAAA-MM-JJ")},enabled=!busy,singleLine=true)
 OutlinedTextField(note,{if(it.length<=500)note=it},label={Text("Objet du suivi")},enabled=!busy)
 Button(enabled=!busy&&partner!=null&&due.matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}"))&&note.trim().length>=3,onClick={run{val p=partner?:return@run;send(JSONObject().put("kind","create").put("partner_kind",p.first).put("partner_id",p.second).put("due_date",due).put("note",note.trim()));note=""}}){Text("Planifier le suivi CRM")}
 tasks?.let{t->Text(t.getString("total")+" suivi(s) — 200 premiers au maximum");val a=t.getJSONArray("items");for(i in 0 until a.length()){val x=a.getJSONObject(i);val id=x.getString("id");key(id){var outcome by remember{mutableStateOf("")};val state=x.getString("state");Text(x.optString("partner_name","Tiers")+" · "+x.getString("due_date")+" · "+(when(state){"completed"->"Terminé";"overdue"->"En retard";else->"À faire"})+" · "+x.getString("note"))
 if(state=="completed")Text("Résultat : "+x.optString("outcome")) else{OutlinedTextField(outcome,{if(it.length<=500)outcome=it},label={Text("Résultat du suivi")},enabled=!busy);Button(enabled=!busy&&outcome.trim().length>=3,onClick={run{send(JSONObject().put("kind","complete").put("task_id",id).put("note",outcome.trim()))}}){Text("Clôturer le suivi CRM")}}}}}
 Text(message);Text("Agenda interne : aucun SMS, WhatsApp ni encaissement déclenché.")
}

@Composable private fun BootikMetricCard(label:String,value:String,detail:String){Card(Modifier.fillMaxWidth(),colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.surfaceVariant)){Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){Text(label,style=MaterialTheme.typography.labelLarge);Text(value,style=MaterialTheme.typography.headlineSmall);Text(detail,style=MaterialTheme.typography.bodySmall)}}}
