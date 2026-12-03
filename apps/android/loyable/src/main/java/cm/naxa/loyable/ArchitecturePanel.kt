package cm.naxa.loyable

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.json.JSONArray
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID

private fun archMonth()=LocalDate.now(ZoneId.of("Africa/Douala")).toString().take(7)
private fun archDate()=LocalDate.now(ZoneId.of("Africa/Douala")).toString()
private fun json(vararg args:Pair<String,Any?>)=JSONObject().apply{args.forEach{(k,v)->put(k,v?:JSONObject.NULL)}}
private fun JSONObject?.rows(key:String):List<JSONObject>{val a=this?.optJSONArray(key)?:return emptyList();return (0 until a.length()).mapNotNull{a.optJSONObject(it)}}
private fun JSONObject.strings(key:String):Set<String>{val a=optJSONArray(key)?:return emptySet();return (0 until a.length()).map{a.optString(it)}.toSet()}
private fun archEvent(input:JSONObject)=input.put("event_id",UUID.randomUUID().toString())
private fun archText(locale:String,fr:String,en:String,ff:String)=when(locale){"en"->en;"ff-CM"->ff;else->fr}
private val caps=listOf("property","tenant","lease","payment","expense","deposit","reminder","report","supervision")
private fun capLabel(locale:String,cap:String):String{
 val names=when(locale){"en"->listOf("Property","Tenants","Leases","Payments","Expenses","Deposits","Reminders","Reports","Supervision");"ff-CM"->listOf("Jawdi","Hoɗɓe","Jaɓale","Njoɓdi","Ceede jaltuɗe","Caution","Tintine","Jaŋtol","Toppitagol");else->listOf("Patrimoine","Locataires","Baux","Paiements","Dépenses","Cautions","Relances","Rapports","Supervision")}
 return names.getOrElse(caps.indexOf(cap)){cap}
}
@Composable private fun ArchChoice(label:String,value:String,choices:List<Pair<String,String>>,enabled:Boolean=true,onChange:(String)->Unit){
 var open by remember{mutableStateOf(false)}
 Box{OutlinedButton(onClick={open=true},enabled=enabled,modifier=Modifier.fillMaxWidth()){Text(label+" : "+(choices.find{it.first==value}?.second?:"—"))}
 DropdownMenu(expanded=open,onDismissRequest={open=false}){choices.forEach{(id,name)->DropdownMenuItem(text={Text(name)},onClick={open=false;onChange(id)})}}}
}
@Composable private fun ArchCheck(label:String,value:Boolean,enabled:Boolean=true,onChange:(Boolean)->Unit){
 Row(verticalAlignment=Alignment.CenterVertically){Checkbox(checked=value,onCheckedChange=onChange,enabled=enabled);Text(label)}
}
@Composable private fun ArchField(label:String,value:String,enabled:Boolean=true,onChange:(String)->Unit){
 OutlinedTextField(value,onChange,label={Text(label)},enabled=enabled,modifier=Modifier.fillMaxWidth(),singleLine=true)
}
private fun money(data:JSONObject,key:String,none:String)=if(data.isNull(key))none else data.optString(key)+" FCFA"
private fun csv(value:String):String="\""+(if(value.firstOrNull() in listOf('=','+','-','@','\t','\r'))"'"+value else value).replace("\"","\"\"")+"\""
private fun reportCsv(d:JSONObject):String{
 val header=listOf("month","unit","participation_bps","expected","collected","expense","indicative_share")
 val lines=mutableListOf(header)
 d.rows("units").forEach{r->lines.add(listOf(d.optString("month"),r.optString("label"),r.optString("bps"),r.optString("expected"),r.optString("collected"),r.optString("expense"),if(r.isNull("share"))"" else r.optString("share")))}
 listOf("indicative_share","paid","balance").forEach{k->lines.add(listOf(k,"","","","","",if(d.isNull(k))"" else d.optString(k)))}
 return lines.joinToString("\n"){row->row.joinToString(";"){csv(it)}}
}
@Composable private fun AssociateReport(data:JSONObject?,locale:String,refresh:suspend ()->JSONObject){
 if(data==null)return
 val tr={fr:String,en:String,ff:String->archText(locale,fr,en,ff)}
 val none=tr("Non calculé","Not calculated","Limaaka")
 Text(tr("Quote-part indicative","Indicative share","Geɗal limaaɗo")+" : "+money(data,"indicative_share",none),style=MaterialTheme.typography.titleMedium)
 Text(tr("Versé","Paid","Yoɓaaɗi")+" : "+money(data,"paid",none))
 Text(tr("Solde","Balance","Ko heddii")+" : "+money(data,"balance",none))
 data.rows("units").forEach{r->Text(r.optString("label")+" — "+r.optInt("bps")/100.0+"%");Text(tr("Attendu","Expected","Tijjinaaɗi")+" : "+money(r,"expected",none)+" · "+tr("Encaissé","Collected","Keɓaaɗi")+" : "+money(r,"collected",none));Text(tr("Dépenses","Expenses","Ceede jaltuɗe")+" : "+money(r,"expense",none)+" · "+tr("Part","Share","Geɗal")+" : "+money(r,"share",none));Text(tr("Impayés","Arrears","Njoɓdi heddiiɗi")+" : "+money(r,"arrears",none))}
 data.rows("payments").forEach{r->Text(r.optString("occurred_on")+" — "+r.optString("reference")+" — "+money(r,"amount",none)+(if(r.optBoolean("reversed"))" ×" else ""))}
 val ctx=LocalContext.current
 val scope=rememberCoroutineScope()
 var pending by remember{mutableStateOf<ByteArray?>(null)}
 var exportBusy by remember{mutableStateOf(false)}
 var exportError by remember{mutableStateOf(false)}
 val save=androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.CreateDocument("text/csv")){uri->val bytes=pending;pending=null;if(uri!=null&&bytes!=null){scope.launch{try{withContext(Dispatchers.IO){requireNotNull(ctx.contentResolver.openOutputStream(uri)).use{it.write(bytes)}}}catch(e:CancellationException){throw e}catch(e:Exception){exportError=true}}}}
 Button(enabled=!exportBusy,onClick={exportBusy=true;exportError=false;scope.launch{try{val fresh=withContext(Dispatchers.IO){refresh()};pending=reportCsv(fresh).toByteArray(Charsets.UTF_8);save.launch("LOYABLE_Associe_"+fresh.optString("month").take(7)+".csv")}catch(e:CancellationException){throw e}catch(e:Exception){pending=null;exportError=true}finally{exportBusy=false}}}){Text(tr("Télécharger le rapport CSV","Download CSV report","Aawto jaŋtol CSV"))}
 if(exportError)Text(tr("Export refusé","Export denied","Aawtagol salaama"),color=MaterialTheme.colorScheme.error)
}
@Composable internal fun AssociatePanel(api:LoyableAuth,s:NativeSession,locale:String){
 val tr={fr:String,en:String,ff:String->archText(locale,fr,en,ff)}
 var month by remember{mutableStateOf(archMonth())};var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)}
 val scope=rememberCoroutineScope()
 suspend fun load(){busy=true;data=null;error=false;try{data=withContext(Dispatchers.IO){api.property(s,"associate_view",json("month" to month+"-01"))}}catch(e:CancellationException){throw e}catch(e:Exception){error=true}finally{busy=false}}
 LaunchedEffect(s.member,s.device){load()}
 Text(tr("Espace associé — lecture seule","Associate workspace — read only","Nokkuure renndiiɗo — janngude tan"),style=MaterialTheme.typography.titleLarge)
 ArchField(tr("Mois (AAAA-MM)","Month (YYYY-MM)","Lewru"),month,!busy){month=it.take(7);data=null}
 Button(enabled=!busy&&month.matches(Regex("[0-9]{4}-[0-9]{2}")),onClick={scope.launch{load()}}){Text(tr("Actualiser","Refresh","Hesɗitin"))}
 if(error)Text(tr("Accès indisponible","Access unavailable","Waawaa heɓde"),color=MaterialTheme.colorScheme.error)
 AssociateReport(data,locale){api.property(s,"associate_view",json("month" to month+"-01"))}
 val ctx=LocalContext.current
 var proofBytes by remember{mutableStateOf<ByteArray?>(null)}
 val proofSave=androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.CreateDocument("application/octet-stream")){uri->val bytes=proofBytes;proofBytes=null;if(uri!=null&&bytes!=null)scope.launch{try{withContext(Dispatchers.IO){requireNotNull(ctx.contentResolver.openOutputStream(uri)).use{it.write(bytes)}}}catch(e:CancellationException){throw e}catch(e:Exception){error=true}}}
 data.rows("proofs").forEach{p->Text(p.optString("unit")+" — "+p.optString("description"));Button(enabled=!busy,onClick={busy=true;scope.launch{try{val proof=withContext(Dispatchers.IO){api.property(s,"associate_proof_get",json("proof_id" to p.optString("id")))};proofBytes=android.util.Base64.decode(proof.getString("content"),android.util.Base64.DEFAULT);proofSave.launch("LOYABLE_Justificatif_"+p.optString("id")+when(proof.getString("mime")){"application/pdf"->".pdf";"image/png"->".png";else->".jpg"})}catch(e:CancellationException){throw e}catch(e:Exception){proofBytes=null;error=true}finally{busy=false}}}){Text(tr("Justificatif","Evidence","Seedamfaagu"))}}
 data.rows("notices").forEach{n->Text(n.optString("created_at").take(10)+" — "+when(n.optString("kind")){"share_changed"->tr("Participation actualisée","Share updated","Geɗal hesɗitinaama");"scope_changed"->tr("Périmètre actualisé","Scope updated","Keeri hesɗitinaama");"payment_recorded"->tr("Versement enregistré","Disbursement recorded","Njoɓdi danndaama");"payment_reversed"->tr("Versement annulé","Disbursement reversed","Njoɓdi momtaama");else->tr("Mois clôturé","Month closed","Lewru udditaama")});if(n.isNull("read_at"))TextButton(enabled=!busy,onClick={busy=true;scope.launch{try{withContext(Dispatchers.IO){api.property(s,"associate_notification_read",json("id" to n.optString("id")))};load()}catch(e:CancellationException){throw e}catch(e:Exception){error=true}finally{busy=false}}}){Text(tr("Marquer comme lu","Mark as read","Janngaama"))}}
}
@Composable internal fun ArchitecturePanel(api:LoyableAuth,s:NativeSession,locale:String,onInventoryChanged:()->Unit={},revision:Int=0,onConfig:(JSONObject)->Unit={}){
 val tr={fr:String,en:String,ff:String->archText(locale,fr,en,ff)}
 val scope=rememberCoroutineScope()
 var cfg by remember{mutableStateOf<JSONObject?>(null)};var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 var multi by remember{mutableStateOf(false)};var owners by remember{mutableStateOf(false)};var partners by remember{mutableStateOf(false)};var siteName by remember{mutableStateOf("")}
 var member by remember{mutableStateOf("")};var site by remember{mutableStateOf("")};var cap by remember{mutableStateOf("property")};var read by remember{mutableStateOf(false)};var write by remember{mutableStateOf(false)};var limit by remember{mutableStateOf("")};var care by remember{mutableStateOf("")};var sites by remember{mutableStateOf<Set<String>>(emptySet())}
 var kind by remember{mutableStateOf("unit")};var scopeId by remember{mutableStateOf("")};var units by remember{mutableStateOf<Set<String>>(emptySet())};var month by remember{mutableStateOf(archMonth())};var percent by remember{mutableStateOf("")};var convention by remember{mutableStateOf("")};var basis by remember{mutableStateOf("unconfirmed")};var confirmed by remember{mutableStateOf(false)}
 var amount by remember{mutableStateOf("")};var reference by remember{mutableStateOf("")};var channel by remember{mutableStateOf("cash")};var date by remember{mutableStateOf(archDate())};var payConfirm by remember{mutableStateOf(false)};var reason by remember{mutableStateOf("")};var report by remember{mutableStateOf<JSONObject?>(null)};var proofId by remember{mutableStateOf("")};var privacy by remember{mutableStateOf(false)};var closeConfirm by remember{mutableStateOf(false)}
 suspend fun load(){val pair=withContext(Dispatchers.IO){api.property(s,"architecture_status") to api.property(s,"architecture_members")};cfg=pair.first;data=pair.second;multi=pair.first.optBoolean("multisite");owners=pair.first.optBoolean("multi_owner");partners=pair.first.optBoolean("multi_associate");onConfig(JSONObject(pair.first.toString()).put("sites",pair.second.optJSONArray("sites")))}
 fun run(op:String="",input:JSONObject=JSONObject()){if(busy)return;busy=true;msg="";scope.launch{try{if(op.isNotEmpty()){withContext(Dispatchers.IO){api.property(s,op,archEvent(input))};msg=tr("Enregistré","Saved","Danndaama");report=null;if(op=="architecture_site_create")onInventoryChanged()};load()}catch(e:CancellationException){throw e}catch(e:Exception){msg=tr("Action refusée ou indisponible","Action denied or unavailable","Gollal ngal waawaa timmude.")}finally{busy=false}}}
 var observedRevision by remember(s.member,s.device){mutableStateOf<Int?>(null)}
 LaunchedEffect(revision,busy){if(!busy&&observedRevision!=revision){observedRevision=revision;run()}}
 val save=tr("Enregistrer","Save","Danndu")
 Text(tr("Architecture du patrimoine","Property architecture","Darnol jawdi"),style=MaterialTheme.typography.titleLarge)
 Button(enabled=!busy,onClick={run()}){Text(tr("Actualiser","Refresh","Hesɗitin"))}
 if(msg.isNotBlank())Text(msg)
 cfg?.let{x->
  val premium=x.optBoolean("premium_entitled");Text("Premium : "+if(premium)tr("Actif","Active","Hurminaama") else tr("Non activé","Not enabled","Hurminaaka"))
  ArchCheck(tr("Multisite","Multiple sites","Nokkuuji keewɗi"),multi,premium&&!busy){multi=it}
  ArchCheck(tr("Multi-propriétaires","Multiple owners","Jomiraaɓe keewɓe"),owners,premium&&!busy){owners=it}
  ArchCheck(tr("Multi-associés","Multiple associates","Renndiiɓe"),partners,premium&&!busy){partners=it}
  Button(enabled=!busy,onClick={run("architecture_save",json("multisite" to multi,"multi_owner" to owners,"multi_associate" to partners))}){Text(save)}
  if(data.rows("sites").isEmpty()||premium&&x.optBoolean("multisite")){ArchField(tr("Nom du nouveau site","New site name","Innde nokkuure"),siteName,!busy){siteName=it.take(120)};Button(enabled=!busy&&siteName.isNotBlank(),onClick={run("architecture_site_create",json("name" to siteName));siteName=""}){Text(tr("Ajouter le site","Add site","Ɓeydu nokkuure"))}}
 }
 val all=data.rows("members");val selected=all.find{it.optString("id")==member};val siteRows=data.rows("sites");val available=siteRows.filter{selected?.strings("sites")?.contains(it.optString("id"))==true}
 fun choices(rows:List<JSONObject>,label:String="name")=rows.map{it.optString("id") to it.optString(label)}
 ArchChoice(tr("Compte","Account","Konte"),member,all.map{it.optString("id") to (it.optString("name")+" — "+it.optString("role"))},!busy){id->member=id;site="";care="";scopeId="";units=emptySet();report=null;sites=all.find{it.optString("id")==id}?.strings("sites")?:emptySet()}
 if(selected!=null){
  Button(enabled=!busy,onClick={run("member_active",json("account_id" to member,"active" to !selected.optBoolean("active")))}){Text(if(selected.optBoolean("active"))tr("Suspendre","Suspend","Dartin") else tr("Réactiver","Reactivate","Hurmin"))}
  Text(tr("Sites autorisés","Authorized sites","Nokkuuji yamiraaɗi"))
  siteRows.forEach{x->val id=x.optString("id");ArchCheck(x.optString("name"),id in sites,!busy){checked->sites=if(checked)sites+id else sites-id}}
  Button(enabled=!busy&&sites.isNotEmpty(),onClick={run("member_sites",json("account_id" to member,"site_ids" to JSONArray(sites.toList())))}){Text(save)}
 }
 if(selected?.optString("role")=="manager"){
  Text(tr("Délégations du responsable","Manager permissions","Jamirooje hooreejo"),style=MaterialTheme.typography.titleMedium)
  fun grant(st:String,cp:String){site=st;cap=cp;val g=data.rows("grants").find{it.optString("account_id")==member&&it.optString("site_id")==st&&it.optString("capability")==cp};read=g?.optBoolean("can_read")==true;write=g?.optBoolean("can_write")==true;limit=if(g==null||g.isNull("amount_limit"))"" else g.optString("amount_limit")}
  ArchChoice(tr("Site","Site","Nokkuure"),site,choices(available),!busy){grant(it,cap)}
  ArchChoice(tr("Délégation","Permission","Jamirool"),cap,caps.map{it to capLabel(locale,it)},!busy){grant(site,it)}
  ArchCheck(tr("Lecture","Read","Janngu"),read,!busy){read=it;if(!it)write=false};ArchCheck(tr("Écriture métier","Business write","Winndu golle"),write,read&&!busy){write=it}
  val financial=cap in setOf("payment","expense","deposit")
  if(financial)ArchField(tr("Plafond par opération FCFA","FCFA limit per operation","Keeri FCFA"),limit,!busy){limit=it.filter{c->c.isDigit()}.take(10)}
  Button(enabled=!busy&&site.isNotBlank()&&(!write||!financial||(limit.toLongOrNull()?:0)>0),onClick={run("manager_grant",json("account_id" to member,"site_id" to site,"capability" to cap,"read" to read,"write" to write,"amount_limit" to limit.toLongOrNull()))}){Text(save)}
  ArchChoice(tr("Concierge","Caretaker","Reenooɗo"),care,choices(all.filter{it.optString("role")=="concierge"&&site in it.strings("sites")}),!busy){care=it}
  Button(enabled=!busy&&site.isNotBlank()&&care.isNotBlank(),onClick={run("manager_assign_caretaker",json("account_id" to member,"site_id" to site,"caretaker_id" to care,"assigned" to true))}){Text(tr("Affecter","Assign","Jokkondir"))}
  data.rows("hierarchy").filter{it.optString("manager_id")==member}.forEach{h->Text(all.find{it.optString("id")==h.optString("caretaker_id")}?.optString("name")?:"—");TextButton(enabled=!busy,onClick={run("manager_assign_caretaker",json("account_id" to member,"site_id" to h.optString("site_id"),"caretaker_id" to h.optString("caretaker_id"),"assigned" to false))}){Text(tr("Retirer","Remove","Ittu"))}}
 }
 if(selected?.optString("role")=="associate"&&cfg?.optBoolean("multi_associate")==true){
  Text(tr("Participations","Participations","Geɗe"),style=MaterialTheme.typography.titleMedium)
  ArchChoice(tr("Périmètre","Scope","Keeri"),kind,listOf("organization" to tr("Organisation","Organization","Fedde"),"site" to tr("Site","Site","Nokkuure"),"building" to tr("Immeuble","Building","Mahdi"),"unit" to tr("Logement","Unit","Suudu"),"units" to tr("Logements sélectionnés","Selected units","Cuuɗi cuɓaaɗi")),!busy){kind=it;scopeId="";units=emptySet()}
  val scopeRows=when(kind){"site"->available;"building"->data.rows("buildings").filter{it.optString("site_id") in selected.strings("sites")};else->data.rows("units").filter{it.optString("site_id") in selected.strings("sites")}}
  if(kind=="units")scopeRows.forEach{x->val id=x.optString("id");ArchCheck(x.optString("label"),id in units,!busy){checked->units=if(checked)units+id else units-id}}else if(kind!="organization")ArchChoice(tr("Périmètre","Scope","Keeri"),scopeId,choices(scopeRows,if(kind=="unit")"label" else "name"),!busy){scopeId=it}
  ArchField(tr("Mois (AAAA-MM)","Month (YYYY-MM)","Lewru"),month,!busy){month=it.take(7);report=null}
  ArchField(tr("Participation (%)","Participation (%)","Geɗe (%)"),percent,!busy){percent=it.take(6)}
  ArchField(tr("Référence convention","Agreement reference","Innol jaɓal"),convention,!busy){convention=it.take(160)}
  ArchChoice(tr("Assiette contractuelle","Contractual basis","Aslol jaɓal"),basis,listOf("unconfirmed" to tr("Non calculée","Not calculated","Limaaka"),"net_collected_rent" to tr("Loyers encaissés moins dépenses","Collected rent less expenses","Njoɓdi les ceede jaltuɗe")),!busy){basis=it}
  ArchCheck(tr("Je confirme la convention et le périmètre","I confirm agreement and scope","Mi jaɓii jaɓal e keeri"),confirmed,!busy){confirmed=it}
  val bps=percent.toBigDecimalOrNull()?.multiply(java.math.BigDecimal(100))?.let{runCatching{it.intValueExact()}.getOrNull()}
  Button(enabled=!busy&&confirmed&&bps!=null&&bps in 0..10000&&convention.trim().length>=5&&month.matches(Regex("[0-9]{4}-[0-9]{2}"))&&(kind=="organization"||kind=="units"&&units.isNotEmpty()||scopeId.isNotBlank()),onClick={run("associate_share",json("account_id" to member,"scope_kind" to kind,"scope_id" to scopeId.takeIf{it.isNotBlank()},"unit_ids" to JSONArray(units.toList()),"month" to month+"-01","bps" to bps,"convention" to convention,"basis" to basis,"confirmed" to confirmed))}){Text(save)}
  data.rows("shares").filter{it.optString("account_id")==member}.forEach{x->Text((data.rows("units").find{it.optString("id")==x.optString("unit_id")}?.optString("label")?:"—")+" — "+x.optString("effective_month")+" — "+x.optInt("bps")/100.0+"%")}
  Text(tr("Périmètre de visibilité","Visibility scope","Keeri"),style=MaterialTheme.typography.titleMedium)
  val allowedUnits=data.rows("associate_scopes").filter{it.optString("account_id")==member&&it.optBoolean("active")}.map{it.optString("unit_id")}.toSet()
  data.rows("units").filter{it.optString("id") in allowedUnits}.forEach{u->Text(u.optString("label"));TextButton(enabled=!busy,onClick={run("associate_scope_revoke",json("account_id" to member,"unit_id" to u.optString("id")))}){Text(tr("Retirer l’accès","Revoke access","Ittu jamirool"))}}
  ArchChoice(tr("Justificatif","Evidence","Seedamfaagu"),proofId,data.rows("proofs").filter{it.optString("unit_id") in allowedUnits}.map{it.optString("id") to (it.optString("date")+" — "+it.optString("description"))},!busy){proofId=it}
  ArchCheck(tr("Document sans données privées de locataires ou tiers","Document contains no private tenant or third-party data","Ɗerewol ngol alaa keɓe cuuɗiiɗe"),privacy,!busy){privacy=it}
  Button(enabled=!busy&&privacy&&proofId.isNotBlank(),onClick={run("associate_proof_access",json("account_id" to member,"proof_id" to proofId,"active" to true,"privacy_confirmed" to true))}){Text(tr("Autoriser","Authorize","Yamir"))}
  data.rows("proof_access").filter{it.optString("account_id")==member&&it.optBoolean("active")}.forEach{x->Text(data.rows("proofs").find{it.optString("id")==x.optString("proof_id")}?.optString("description")?:"—");TextButton(enabled=!busy,onClick={run("associate_proof_access",json("account_id" to member,"proof_id" to x.optString("proof_id"),"active" to false))}){Text(tr("Retirer","Remove","Ittu"))}}
  Text(tr("Versements","Disbursements","Njoɓdi"),style=MaterialTheme.typography.titleMedium)
  ArchField(tr("Montant FCFA","Amount FCFA","Keewal FCFA"),amount,!busy){amount=it.filter{c->c.isDigit()}.take(10)}
  ArchChoice(tr("Moyen de paiement","Payment method","Laawol yoɓde"),channel,listOf("cash" to tr("Espèces","Cash","Ceede"),"mtn_momo" to "MTN MoMo","orange_money" to "Orange Money"),!busy){channel=it}
  ArchField(tr("Référence","Reference","Innol"),reference,!busy){reference=it.take(120)};ArchField(tr("Date","Date","Ñalngu"),date,!busy){date=it.take(10)};ArchCheck(tr("Versement effectué","Disbursement completed","Yoɓaama"),payConfirm,!busy){payConfirm=it}
  Button(enabled=!busy&&payConfirm&&(amount.toLongOrNull()?:0)>0&&reference.trim().length>=3,onClick={run("associate_payment",json("account_id" to member,"month" to month+"-01","amount" to amount.toLongOrNull(),"channel" to channel,"reference" to reference,"occurred_on" to date,"confirmed" to payConfirm))}){Text(save)}
  ArchField(tr("Motif de correction","Correction reason","Daliilu"),reason,!busy){reason=it.take(500)}
  data.rows("payments").filter{it.optString("account_id")==member}.forEach{x->Text(x.optString("reference")+" — "+x.optString("amount")+" FCFA");if(!x.optBoolean("reversed"))TextButton(enabled=!busy&&reason.trim().length>=10,onClick={run("associate_payment_reverse",json("payment_id" to x.optString("id"),"reason" to reason))}){Text(tr("Annuler le versement","Reverse disbursement","Momtu njoɓdi"))}}
  Button(enabled=!busy,onClick={busy=true;report=null;scope.launch{try{report=withContext(Dispatchers.IO){api.property(s,"associate_view",json("account_id" to member,"month" to month+"-01"))}}catch(e:CancellationException){throw e}catch(e:Exception){msg=tr("Action refusée","Action denied","Gollal ngal waawaa.")}finally{busy=false}}}){Text(tr("Consulter","View","Ƴeewto"))}
  AssociateReport(report,locale){api.property(s,"associate_view",json("account_id" to member,"month" to month+"-01"))}
  report?.let{r->if(!r.optBoolean("closed")){ArchCheck(tr("Confirmer la clôture du mois","Confirm month closing","Mi jaɓii udditde lewru"),closeConfirm,!busy){closeConfirm=it};Button(enabled=!busy&&closeConfirm&&month<archMonth()&&!r.isNull("indicative_share"),onClick={run("associate_close_month",json("account_id" to member,"month" to month+"-01","confirmed" to true))}){Text(tr("Clôturer le mois","Close month","Uddit lewru"))}}}
 }
 SupervisionTaskPanel(api,s,locale,data.rows("members").filter{it.optString("role")=="concierge"&&it.optBoolean("active")}.flatMap{r->r.strings("sites").map{site->CaretakerTarget(r.optString("id"),r.optString("name"),site,true)}})
}
@Composable internal fun ManagerPanel(api:LoyableAuth,s:NativeSession,locale:String){
 val tr={fr:String,en:String,ff:String->archText(locale,fr,en,ff)}
 var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")};val scope=rememberCoroutineScope()
 var unit by remember{mutableStateOf("")};var name by remember{mutableStateOf("")};var due by remember{mutableStateOf("")};var amount by remember{mutableStateOf("")};var channel by remember{mutableStateOf("cash")};var ref by remember{mutableStateOf("")}
 var expUnit by remember{mutableStateOf("")};var desc by remember{mutableStateOf("")};var expense by remember{mutableStateOf("")};var expRef by remember{mutableStateOf("")};var date by remember{mutableStateOf(archDate())};var category by remember{mutableStateOf("")};var provider by remember{mutableStateOf("")}
 var tenant by remember{mutableStateOf("")};var contact by remember{mutableStateOf<JSONObject?>(null)}
 fun run(op:String="",input:JSONObject=JSONObject()){if(busy)return;busy=true;msg="";scope.launch{try{if(op.isNotEmpty()){withContext(Dispatchers.IO){api.property(s,op,archEvent(input))};msg=tr("Enregistré","Saved","Danndaama")};data=withContext(Dispatchers.IO){api.property(s,"manager_view")}}catch(e:CancellationException){throw e}catch(e:Exception){data=null;contact=null;msg=tr("Action refusée","Action denied","Gollal ngal waawaa.")}finally{busy=false}}}
 LaunchedEffect(s.member,s.device){run()}
 fun canWrite(cap:String,site:String?=null)=data.rows("grants").any{it.optString("capability")==cap&&it.optBoolean("can_write")&&(site==null||it.optString("site_id")==site)}
 fun choices(rows:List<JSONObject>,label:String)=rows.map{it.optString("id") to it.optString(label)}
 val save=tr("Enregistrer","Save","Danndu")
 Text(tr("Espace responsable","Manager workspace","Nokkuure hooreejo"),style=MaterialTheme.typography.titleLarge)
 Button(enabled=!busy,onClick={run()}){Text(tr("Actualiser","Refresh","Hesɗitin"))};if(msg.isNotBlank())Text(msg)
 data?.let{d->
  d.rows("reports").forEach{r->Text(r.optString("site"),style=MaterialTheme.typography.titleMedium);Text(tr("Attendu","Expected","Tijjinaaɗi")+" : "+r.optString("expected")+" FCFA · "+tr("Encaissé","Collected","Keɓaaɗi")+" : "+r.optString("collected")+" FCFA · "+tr("Dépenses","Expenses","Ceede jaltuɗe")+" : "+r.optString("expense")+" FCFA")}
  d.rows("units").forEach{r->Text(r.optString("site")+" — "+r.optString("label"))}
  d.rows("leases").forEach{r->Text(r.optString("unit")+" — "+r.optString("starts_on")+" / "+r.optString("ends_on"))}
  d.rows("dues").forEach{r->Text(r.optString("unit")+" — "+r.optString("due_on")+" — "+r.optString("balance")+" FCFA")}
  d.rows("charges").forEach{r->Text(r.optString("unit")+" — "+r.optString("description")+" — "+r.optString("amount")+" FCFA")}
  d.rows("caretakers").forEach{r->Text(tr("Concierge","Caretaker","Reenooɗo")+" : "+r.optString("name"))}
  if(canWrite("property")){ArchChoice(tr("Logement","Unit","Suudu"),unit,choices(d.rows("units").filter{canWrite("property",it.optString("site_id"))},"label"),!busy){unit=it};ArchField(tr("Nouveau nom","New name","Innde hesere"),name,!busy){name=it.take(120)};Button(enabled=!busy&&unit.isNotBlank()&&name.isNotBlank(),onClick={run("rename_unit",json("unit_id" to unit,"label" to name))}){Text(save)}}
  if(canWrite("payment")){ArchChoice(tr("Échéance","Rent due","Ñalngu njoɓdi"),due,d.rows("dues").filter{it.optLong("balance")>0&&canWrite("payment",it.optString("site_id"))}.map{it.optString("id") to (it.optString("unit")+" — "+it.optString("due_on"))},!busy){due=it};ArchField(tr("Montant FCFA","Amount FCFA","Keewal FCFA"),amount,!busy){amount=it.filter{c->c.isDigit()}.take(10)};ArchChoice(tr("Moyen de paiement","Payment method","Laawol yoɓde"),channel,listOf("cash" to tr("Espèces","Cash","Ceede"),"mtn_momo" to "MTN MoMo","orange_money" to "Orange Money"),!busy){channel=it};ArchField(tr("Référence","Reference","Innol"),ref,!busy){ref=it.take(120)};Button(enabled=!busy&&due.isNotBlank()&&(amount.toLongOrNull()?:0)>0&&ref.isNotBlank(),onClick={run("confirm_payment",json("due_id" to due,"amount" to amount.toLongOrNull(),"channel" to channel,"reference" to ref))}){Text(save)}}
  if(canWrite("expense")){ArchChoice(tr("Logement","Unit","Suudu"),expUnit,choices(d.rows("expense_units").filter{canWrite("expense",it.optString("site_id"))},"label"),!busy){expUnit=it};ArchField(tr("Description","Description","Cifagol"),desc,!busy){desc=it.take(160)};ArchField(tr("Montant FCFA","Amount FCFA","Keewal FCFA"),expense,!busy){expense=it.filter{c->c.isDigit()}.take(10)};ArchField(tr("Référence","Reference","Innol"),expRef,!busy){expRef=it.take(120)};ArchField(tr("Catégorie","Category","Fedde"),category,!busy){category=it.take(80)};ArchField(tr("Prestataire","Provider","Gollotooɗo"),provider,!busy){provider=it.take(120)};ArchField(tr("Date","Date","Ñalngu"),date,!busy){date=it.take(10)};Button(enabled=!busy&&expUnit.isNotBlank()&&desc.trim().length>=3&&(expense.toLongOrNull()?:0)>0&&expRef.trim().length>=3,onClick={run("record_charge",json("unit_id" to expUnit,"kind" to "expense","description" to desc,"amount" to expense.toLongOrNull(),"reference" to expRef,"category" to category,"provider_name" to provider,"occurred_on" to date))}){Text(save)}}
  ArchChoice(tr("Fiche locataire","Tenant record","Fiilde hodɗo"),tenant,choices(d.rows("tenants"),"name"),!busy){id->tenant=id;contact=d.rows("tenants").find{it.optString("id")==id}}
  contact?.let{r->val writable=canWrite("tenant",r.optString("site_id"));listOf("phone" to tr("Téléphone","Phone","Telefoon"),"email" to tr("Email","Email","Iimeel"),"contact_name" to tr("Contact d’urgence","Emergency contact","Neɗɗo jokkindirteeɗo"),"contact_phone" to tr("Numéro d’urgence","Emergency phone","Telefoon makko")).forEach{(key,label)->ArchField(label,r.optString(key),writable&&!busy){v->contact=JSONObject(r.toString()).put(key,v)}};if(writable)Button(enabled=!busy,onClick={run("save_tenant_contact",json("membership_id" to tenant,"phone" to r.optString("phone"),"email" to r.optString("email"),"civilite" to r.optString("civilite"),"contact_name" to r.optString("contact_name"),"contact_phone" to r.optString("contact_phone")))}){Text(save)}}
  ManagerDelegatedActions(api,s,locale,d){run()}
  SupervisionTaskPanel(api,s,locale,d.rows("caretakers").map{r->CaretakerTarget(r.optString("id"),r.optString("name"),r.optString("site_id"),canWrite("supervision",r.optString("site_id")))})
 }
}
@Composable internal fun PremiumEntitlementPanel(api:LoyableAuth,s:NativeSession,locale:String){
 val tr={fr:String,en:String,ff:String->archText(locale,fr,en,ff)};val scope=rememberCoroutineScope()
 var id by remember{mutableStateOf("")};var note by remember{mutableStateOf("")};var enabled by remember{mutableStateOf(true)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 Text(tr("Droit Premium","Premium entitlement","Premium"),style=MaterialTheme.typography.titleMedium)
 ArchField("LOYABLE ID",id,!busy){id=it.uppercase().take(15)};ArchCheck(tr("Actif","Active","Hurminaama"),enabled,!busy){enabled=it};ArchField(tr("Justificatif / référence","Evidence / reference","Seedamfaagu"),note,!busy){note=it.take(500)}
 Button(enabled=!busy&&id.matches(Regex("LY-[A-Z0-9]{4,12}"))&&note.trim().length>=10,onClick={busy=true;scope.launch{try{withContext(Dispatchers.IO){api.property(s,"architecture_entitlement_set",json("identifier" to id,"enabled" to enabled,"note" to note))};msg=tr("Enregistré","Saved","Danndaama")}catch(e:CancellationException){throw e}catch(e:Exception){msg=tr("Action refusée","Action denied","Gollal ngal waawaa.")}finally{busy=false}}}){Text(tr("Enregistrer","Save","Danndu"))}
 if(msg.isNotBlank())Text(msg)
}

private data class ManagerField(val key:String,val label:String,val kind:String="text",val options:List<Pair<String,String>>?=null,val optional:Boolean=false)
private data class ManagerOperation(val id:String,val label:String,val cap:String,val fields:List<ManagerField>,val confirm:Boolean=false,val constant:Map<String,Any> = emptyMap(),val uploadId:String?=null)
@Composable private fun ManagerDelegatedActions(api:LoyableAuth,s:NativeSession,locale:String,data:JSONObject,onRefresh:()->Unit){
 val tr={fr:String,en:String,ff:String->archText(locale,fr,en,ff)}
 val scope=rememberCoroutineScope();val ctx=LocalContext.current
 var op by remember{mutableStateOf("")};var values by remember{mutableStateOf<Map<String,String>>(emptyMap())};var confirmed by remember{mutableStateOf(false)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")};var upload by remember{mutableStateOf<JSONObject?>(null)};var share by remember{mutableStateOf<JSONObject?>(null)}
 val grants=data.rows("grants");fun allowed(cap:String,site:String?=null,write:Boolean=true)=grants.any{it.optString("capability")==cap&&it.optBoolean(if(write)"can_write" else "can_read")&&(site==null||it.optString("site_id")==site)}
 fun rows(k:String,cap:String,label:String,filter:(JSONObject)->Boolean={true}):List<Pair<String,String>> = data.rows(k).filter{allowed(cap,it.optString("site_id",it.optString("id")))&&filter(it)}.map{it.optString("id") to (it.optString(label,it.optString("unit"))+(if(it.has("due_on"))" — "+it.optString("due_on") else ""))}
 fun pick(k:String,label:String,opts:List<Pair<String,String>>,optional:Boolean=false)=ManagerField(k,label,options=opts,optional=optional)
 fun field(k:String,label:String,kind:String="text",optional:Boolean=false)=ManagerField(k,label,kind,optional=optional)
 val unit=tr("Logement","Unit","Suudu");val lease=tr("Bail","Lease","Jaɓal");val due=tr("Échéance","Due","Ñalngu njoɓdi");val amount=tr("Montant FCFA","Amount FCFA","Keewal FCFA");val note=tr("Justification","Reason","Daliilu");val date=tr("Date","Date","Ñalngu");val ref=tr("Référence","Reference","Innol")
 val channel=pick("channel",tr("Moyen de paiement","Payment method","Laawol yoɓde"),listOf("cash" to tr("Espèces","Cash","Ceede"),"mtn_momo" to "MTN MoMo","orange_money" to "Orange Money"))
 val l=pick("lease_id",lease,rows("leases","lease","unit"));val pl=pick("lease_id",lease,rows("payment_leases","payment","unit"))
 val av=pick("advance_id",tr("Avance","Advance","Njoɓdi arande"),rows("advances","payment","reference"){it.optLong("balance")>0})
 val all=listOf(
  ManagerOperation("create_unit",tr("Créer un logement","Create unit","Sos suudu"),"property",listOf(pick("site_id",tr("Site","Site","Nokkuure"),rows("sites","property","name")),field("label",tr("Nom du logement","Unit name","Innde suudu")))),
  ManagerOperation("create_building",tr("Créer un immeuble","Create building","Sos mahdi"),"property",listOf(pick("site_id",tr("Site","Site","Nokkuure"),rows("sites","property","name")),field("name",tr("Nom","Name","Innde")),field("address",tr("Adresse","Address","Ɗo woni"),optional=true))),
  ManagerOperation("save_unit_profile",tr("Actualiser la fiche logement","Update unit profile","Hesɗitin fiilde suudu"),"property",listOf(pick("unit_id",unit,rows("units","property","label")),pick("building_id",tr("Immeuble","Building","Mahdi"),rows("buildings","property","name"),true),field("address",tr("Adresse","Address","Ɗo woni"),optional=true),field("property_type",tr("Type de bien","Property type","Fannu jawdi"),optional=true),field("room_count",tr("Pièces","Rooms","Cuuɗi"),"number",true),field("equipment",tr("Équipements","Equipment","Kaɓirɗe"),optional=true),field("neighborhood",tr("Quartier","Neighborhood","Nokkuure"),optional=true))),
  ManagerOperation("create_lease",tr("Créer un bail","Create lease","Sos jaɓal"),"lease",listOf(pick("unit_id",unit,rows("lease_units","lease","label")),pick("membership_id",tr("Locataire","Tenant","Hodɗo"),rows("lease_memberships","lease","name")),field("starts_on",tr("Début","Start","Fuɗɗorde"),"date"),field("ends_on",tr("Fin","End","Joofnde"),"date"),field("monthly_rent",amount,"number")),true),
  ManagerOperation("create_due",tr("Créer une échéance","Create rent due","Sos ñalngu njoɓdi"),"lease",listOf(l,field("due_on",date,"date"))),
  ManagerOperation("generate_schedule",tr("Générer les échéances","Generate rent schedule","Sos ñalɗi njoɓdi"),"lease",listOf(l,field("from",tr("Du","From","Gila"),"date"),field("through",tr("Au","Through","Haa"),"date"),field("day",tr("Jour du mois","Day of month","Ñalngu lewru"),"number"))),
  ManagerOperation("save_renewal_reminder",tr("Rappel renouvellement","Renewal reminder","Tintinol hesɗitinde"),"lease",listOf(l,field("remind_on",date,"date"))),
  ManagerOperation("record_lease_notice",tr("Enregistrer un préavis","Record lease notice","Danndu tintinol"),"lease",listOf(l,field("notice_on",date,"date"),field("proposed_end",tr("Fin proposée","Proposed end","Joofnde"),"date"),field("note",note))),
  ManagerOperation("renew_lease",tr("Renouveler le bail","Renew lease","Hesɗitin jaɓal"),"lease",listOf(l,field("ends_on",tr("Nouvelle fin","New end","Joofnde hesere"),"date")),true),
  ManagerOperation("close_lease",tr("Clôturer le bail","Close lease","Uddit jaɓal"),"lease",listOf(l,field("note",note)),true),
  ManagerOperation("decide_lease_request",tr("Répondre à une demande de bail","Answer lease request","Jaabo ɗaɓɓitannde jaɓal"),"lease",listOf(pick("request_id",lease,rows("lease_requests","lease","unit"){it.optString("state")=="pending"}),pick("decision",tr("Décision","Decision","Cuɓol"),listOf("approved" to tr("Approuver","Approve","Jaɓ"),"rejected" to tr("Refuser","Reject","Sala"))),field("note",note))),
  ManagerOperation("contract_put",tr("Joindre un contrat","Attach contract","Jokkondir jaɓal"),"lease",listOf(l,field("file",tr("Document PDF ou photo","PDF or photo","Ɗerewol walla natal"),"file")),uploadId="contract_id"),
  ManagerOperation("contract_revoke",tr("Révoquer un contrat","Revoke contract","Momtu jaɓal"),"lease",listOf(pick("contract_id",lease,rows("contracts","lease","unit"){!it.optBoolean("revoked")})),true),
  ManagerOperation("record_deposit",tr("Enregistrer une caution","Record deposit","Danndu caution"),"deposit",listOf(pick("lease_id",lease,rows("deposit_leases","deposit","unit")),pick("kind",tr("Type","Type","Fannu"),listOf("received" to tr("Reçue","Received","Keɓaaɗi"),"returned" to tr("Restituée","Returned","Ruttaaɗi"),"retained" to tr("Retenue","Retained","Heddaaɗi"))),field("amount",amount,"number"),field("occurred_on",date,"date"),field("reference",ref),field("justification",note))),
  ManagerOperation("import_arrears",tr("Importer un arriéré","Import arrears","Naatnu njoɓdi heddiiɗi"),"payment",listOf(pl,field("due_on",date,"date"),field("amount",amount,"number"),field("evidence_note",note)),true),
  ManagerOperation("receive_advance",tr("Recevoir une avance","Receive advance","Heɓ njoɓdi arande"),"payment",listOf(pl,field("amount",amount,"number"),channel,field("reference",ref)),true),
  ManagerOperation("refund_advance",tr("Rembourser une avance","Refund advance","Ruttu njoɓdi arande"),"payment",listOf(av,field("amount",amount,"number"),channel,field("reference",ref),field("note",note)),true),
  ManagerOperation("allocate_advance",tr("Affecter une avance","Allocate advance","Seerndu njoɓdi arande"),"payment",listOf(av,pick("due_id",due,rows("dues","payment","unit"){it.optLong("balance")>0}),field("amount",amount,"number"))),
  ManagerOperation("decide_declaration",tr("Traiter une déclaration","Process declaration","Toppito seedamfaagu"),"payment",listOf(pick("declaration_id",tr("Déclaration","Declaration","Seedamfaagu"),rows("declarations","payment","reference"){it.optString("state")=="pending"}),pick("decision",tr("Décision","Decision","Cuɓol"),listOf("confirmed" to tr("Confirmer","Confirm","Tabbitin"),"rejected" to tr("Rejeter","Reject","Sala"))),field("note",note)),true),
  ManagerOperation("record_rebill",tr("Refacturer une charge","Rebill an expense","Yoɓtin ceede"),"expense",listOf(pick("expense_id",tr("Dépense","Expense","Ceede"),rows("charges","expense","description"){it.optString("kind")=="expense"}),l,field("amount",amount,"number"),field("note",note)),true,mapOf("authorized" to true)),
  ManagerOperation("settle_rebill",tr("Régler une refacturation","Settle rebill","Yoɓ ceede"),"payment",listOf(pick("rebill_id",tr("Refacturation","Rebill","Ceede"),rows("rebills","payment","unit"){it.optLong("balance")>0}),field("amount",amount,"number"),channel,field("reference",ref)),true),
  ManagerOperation("expense_proof_put",tr("Joindre un justificatif de dépense","Attach expense evidence","Jokkondir seedamfaagu ceede"),"expense",listOf(pick("expense_id",tr("Dépense","Expense","Ceede"),rows("charges","expense","description"){it.optString("kind")=="expense"}),field("file",tr("Document PDF ou photo","PDF or photo","Ɗerewol walla natal"),"file")),uploadId="proof_id"),
  ManagerOperation("unit_photo_put",tr("Ajouter une photo logement","Add unit photo","Ɓeydu natal suudu"),"property",listOf(pick("unit_id",unit,rows("units","property","label")),field("file",tr("Photo","Photo","Natal"),"file")),uploadId="photo_id"),
  ManagerOperation("draft_reminder",tr("Préparer une relance","Draft reminder","Heblun tintinol"),"reminder",listOf(pick("due_id",due,rows("reminder_dues","reminder","unit"){it.optLong("balance")>0}),pick("level",tr("Niveau","Level","Tolno"),listOf("1" to "1","2" to "2","3" to "3")),pick("tone",tr("Ton","Tone","Nol"),listOf("courteous" to tr("Courtois","Courteous","Moƴƴere"),"neutral" to tr("Neutre","Neutral","Hakkunde"),"firm" to tr("Ferme","Firm","Semmbe")))),constant=mapOf("message_locale" to locale)),
  ManagerOperation("decide_reminder",tr("Valider une relance","Approve reminder","Jaɓ tintinol"),"reminder",listOf(pick("reminder_id",due,rows("reminders","reminder","unit"){it.optString("state")=="draft"}),pick("decision",tr("Décision","Decision","Cuɓol"),listOf("approved" to tr("Approuver","Approve","Jaɓ"),"dismissed" to tr("Écarter","Dismiss","Ittu"))))),
  ManagerOperation("publish_rent_reminder",tr("Publier une relance","Publish reminder","Hollu tintinol"),"reminder",listOf(pick("reminder_id",due,rows("reminders","reminder","unit"){it.optString("state")=="approved"&&!it.optBoolean("published")})),true),
  ManagerOperation("prepare_reminder_share",tr("Préparer WhatsApp","Prepare WhatsApp","Heblun WhatsApp"),"reminder",listOf(pick("reminder_id",due,rows("reminders","reminder","unit"){it.optString("state")=="approved"}))),
  ManagerOperation("queue_manual_reminder_email",tr("Préparer un email manuel","Queue manual email","Heblun iimeel"),"reminder",listOf(pick("reminder_id",due,rows("reminders","reminder","unit"){it.optString("state")=="approved"})),true)
 ).filter{allowed(it.cap)}
 val selected=all.find{it.id==op}
 val picker=androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.OpenDocument()){uri->if(uri!=null){busy=true;scope.launch{try{upload=withContext(Dispatchers.IO){val mime=ctx.contentResolver.getType(uri);require(mime in setOf("application/pdf","image/jpeg","image/png"));val bytes=requireNotNull(ctx.contentResolver.openInputStream(uri)).use{stream->val out=java.io.ByteArrayOutputStream();val buffer=ByteArray(8192);var size=0;while(true){val n=stream.read(buffer);if(n<0)break;size+=n;require(size<=2097152);out.write(buffer,0,n)};out.toByteArray()};require(bytes.isNotEmpty());json("mime" to mime,"content" to android.util.Base64.encodeToString(bytes,android.util.Base64.NO_WRAP))}}catch(e:CancellationException){throw e}catch(e:Exception){upload=null;msg=tr("Fichier refusé","File refused","Ɗerewol salaama")}finally{busy=false}}}}
 Text(tr("Gestion déléguée","Delegated management","Toppitagol yamiraangol"),style=MaterialTheme.typography.titleMedium)
 if(all.isNotEmpty())ArchChoice(tr("Opération","Operation","Gollal"),op,all.map{it.id to it.label},!busy){op=it;values=emptyMap();confirmed=false;upload=null;share=null}
 if(selected!=null){
  selected.fields.forEach{f->val value=values[f.key]?:"";when{f.options!=null->ArchChoice(f.label,value,(if(f.optional)listOf("" to "—") else emptyList())+f.options,!busy){values=values+(f.key to it)}
   f.kind=="file"->Button(enabled=!busy,onClick={picker.launch(if(op=="unit_photo_put")arrayOf("image/png","image/jpeg") else arrayOf("application/pdf","image/png","image/jpeg"))}){Text(f.label+if(upload!=null)" ✓" else "")}
   else->ArchField(f.label,value,!busy){values=values+(f.key to it.take(if(f.kind=="date")10 else 500))}
  }}
  if(selected.confirm)ArchCheck(tr("Je confirme cette opération","I confirm this operation","Mi tabbitinii gollal"),confirmed,!busy){confirmed=it}
  Button(enabled=!busy&&(!selected.confirm||confirmed)&&selected.fields.all{it.optional||if(it.kind=="file")upload!=null else !values[it.key].isNullOrBlank()},onClick={busy=true;msg="";share=null;scope.launch{try{val input=JSONObject();selected.constant.forEach{(k,v)->input.put(k,v)};selected.fields.filter{it.kind!="file"}.forEach{f->val value=values[f.key]?:"";input.put(f.key,if((f.kind=="number"||f.key=="level")&&value.isNotBlank())value.toLong() else value)};if(selected.confirm)input.put("confirmed",true);selected.uploadId?.let{idKey->val file=requireNotNull(upload);input.put(idKey,UUID.randomUUID().toString()).put("mime",file.getString("mime")).put("content",file.getString("content"))};val result=withContext(Dispatchers.IO){api.property(s,selected.id,archEvent(input))};if(selected.id=="prepare_reminder_share")share=result else{values=emptyMap();confirmed=false;upload=null;msg=tr("Enregistré","Saved","Danndaama");onRefresh()}}catch(e:CancellationException){throw e}catch(e:Exception){msg=tr("Action refusée","Action denied","Gollal salaama")}finally{busy=false}}}){Text(tr("Enregistrer","Save","Danndu"))}
 }
 share?.let{r->Text(r.optString("recipient_name"));Text(reminderMessage(r));val phone=r.optString("whatsapp_phone");if(phone.matches(Regex("[1-9][0-9]{6,14}")))Button(onClick={val url=android.net.Uri.parse("https://wa.me/"+phone).buildUpon().appendQueryParameter("text",reminderMessage(r)).build();runCatching{ctx.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW,url))}}){Text(tr("Ouvrir WhatsApp","Open WhatsApp","Uddit WhatsApp"))}}
 var pending by remember{mutableStateOf<ByteArray?>(null)}
 val save=androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.CreateDocument("application/octet-stream")){uri->val bytes=pending;pending=null;if(uri!=null&&bytes!=null)scope.launch{try{withContext(Dispatchers.IO){requireNotNull(ctx.contentResolver.openOutputStream(uri)).use{it.write(bytes)}}}catch(e:CancellationException){throw e}catch(e:Exception){msg=tr("Export impossible","Export failed","Aawtagol waawaani")}}}
 var reportSite by remember{mutableStateOf("")};var reportMonth by remember{mutableStateOf(LocalDate.now(ZoneId.of("Africa/Douala")).toString().take(7))}
 val reportSites=data.rows("sites").filter{allowed("report",it.optString("id"),false)}.map{it.optString("id") to it.optString("name")}
 if(reportSites.isNotEmpty()){Text(tr("Journal comptable par site","Site accounting journal","Deftere konte nokkuure"));ArchChoice(tr("Site","Site","Nokkuure"),reportSite,reportSites,!busy){reportSite=it};ArchField(tr("Mois AAAA-MM","Month YYYY-MM","Lewru"),reportMonth,!busy){reportMonth=it.take(7)}
 Button(enabled=!busy&&reportSites.any{it.first==reportSite}&&reportMonth.matches(Regex("[0-9]{4}-[0-9]{2}")),onClick={busy=true;scope.launch{try{val d=withContext(Dispatchers.IO){api.property(s,"accounting_journal",json("site_id" to reportSite,"month" to reportMonth))};val keys=listOf("journal_date","category","reference","debit_account","credit_account","entry_amount","cash_delta","deposit_delta");fun cell(v:String):String{val x=if(v.firstOrNull() in listOf('=','+','@','-'))"'"+v else v;return "\""+x.replace("\"","\"\"")+"\""};pending=(keys.joinToString(";")+"\r\n"+d.rows("rows").joinToString("\r\n"){r->keys.joinToString(";"){cell(r.optString(it))}}).toByteArray(Charsets.UTF_8);save.launch("LOYABLE_Journal_"+reportMonth+".csv")}catch(e:CancellationException){throw e}catch(e:Exception){pending=null;msg=tr("Export refusé","Export denied","Aawtagol salaama")}finally{busy=false}}}){Text(tr("Exporter CSV","Export CSV","Aawto CSV"))}}
 fun retrieve(operation:String,input:JSONObject,name:String){if(busy)return;busy=true;scope.launch{try{val r=withContext(Dispatchers.IO){api.property(s,operation,input)};pending=android.util.Base64.decode(r.getString("content"),android.util.Base64.DEFAULT);save.launch(name+when(r.getString("mime")){"application/pdf"->".pdf";"image/png"->".png";else->".jpg"})}catch(e:CancellationException){throw e}catch(e:Exception){pending=null;msg=tr("Accès refusé","Access denied","Salaama")}finally{busy=false}}}
 data.rows("contracts").filter{!it.optBoolean("revoked")&&allowed("lease",it.optString("site_id"),false)}.forEach{r->Text(r.optString("unit"));TextButton(enabled=!busy,onClick={retrieve("contract_get",json("contract_id" to r.optString("id")),"LOYABLE_Contrat_"+r.optString("id"))}){Text(tr("Contrat","Contract","Jaɓal"))}}
 data.rows("expense_proofs").filter{allowed("expense",it.optString("site_id"),false)}.forEach{r->Text(r.optString("description"));TextButton(enabled=!busy,onClick={retrieve("expense_proof_get",json("expense_id" to r.optString("expense_id"),"proof_id" to r.optString("id")),"LOYABLE_Justificatif_"+r.optString("id"))}){Text(tr("Justificatif","Evidence","Seedamfaagu"))}}
 data.rows("declarations").filter{!it.isNull("proof_id")&&allowed("payment",it.optString("site_id"),false)}.forEach{r->Text(r.optString("reference"));TextButton(enabled=!busy,onClick={retrieve("proof_get",json("declaration_id" to r.optString("id"),"proof_id" to r.optString("proof_id")),"LOYABLE_Declaration_"+r.optString("id"))}){Text(tr("Justificatif","Evidence","Seedamfaagu"))}}
 if(msg.isNotBlank())Text(msg)
}
internal data class CaretakerTarget(val id:String,val name:String,val siteId:String,val canWrite:Boolean)
@Composable internal fun SupervisionTaskPanel(api:LoyableAuth,s:NativeSession,locale:String,caretakers:List<CaretakerTarget> = emptyList()){
 val tr={fr:String,en:String,ff:String->archText(locale,fr,en,ff)};val scope=rememberCoroutineScope()
 var tasks by remember{mutableStateOf<List<JSONObject>>(emptyList())};var target by remember{mutableStateOf("")};var title by remember{mutableStateOf("")};var note by remember{mutableStateOf("")};var due by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 fun run(op:String="",input:JSONObject=JSONObject()){if(busy)return;busy=true;msg="";scope.launch{try{if(op.isNotBlank()){withContext(Dispatchers.IO){api.property(s,op,archEvent(input))};title="";note="";due=""};tasks=withContext(Dispatchers.IO){api.property(s,"supervision_tasks")}.rows("tasks")}catch(e:CancellationException){throw e}catch(e:Exception){tasks=emptyList();msg=tr("Action refusée","Action denied","Salaama")}finally{busy=false}}}
 LaunchedEffect(s.member,s.device){run()}
 val available=caretakers.filter{s.role=="owner"||it.canWrite};val selected=available.find{it.id+"|"+it.siteId==target}
 Text(tr("Tâches des concierges","Caretaker tasks","Golle reenooɓe"),style=MaterialTheme.typography.titleMedium)
 Button(enabled=!busy,onClick={run()}){Text(tr("Actualiser","Refresh","Hesɗitin"))}
 if(s.role!="concierge"&&available.isNotEmpty()){
  ArchChoice(tr("Concierge affecté","Assigned caretaker","Reenooɗo"),target,available.map{it.id+"|"+it.siteId to it.name},!busy){target=it}
  ArchField(tr("Tâche","Task","Gollal"),title,!busy){title=it.take(160)};ArchField(tr("Instructions","Instructions","Jamirooje"),note,!busy){note=it.take(500)};ArchField(tr("Échéance","Due date","Ñalngu"),due,!busy){due=it.take(10)}
  Button(enabled=!busy&&selected!=null&&title.trim().length>=3,onClick={selected?.let{run("supervision_task_create",json("caretaker_id" to it.id,"site_id" to it.siteId,"title" to title,"note" to note,"due_on" to due))}}){Text(tr("Affecter","Assign","Jokkondir"))}
 }
 tasks.forEach{r->Text(r.optString("title"),style=MaterialTheme.typography.titleMedium);val state=r.optString("state");Text(r.optString("caretaker")+" — "+r.optString("due_on")+" — "+when(state){"assigned"->tr("Affectée","Assigned","Jokkondiraama");"in_progress"->tr("En cours","In progress","E golle");"completed"->tr("Terminée","Completed","Timmii");else->tr("Annulée","Cancelled","Momtaama")});Text(r.optString("note"))
  if(state !in setOf("completed","cancelled")&&(s.role!="manager"||available.any{it.id==r.optString("caretaker_id")&&it.siteId==r.optString("site_id")})){
   if(state!="in_progress")TextButton(enabled=!busy,onClick={run("supervision_task_state",json("task_id" to r.optString("id"),"state" to "in_progress","note" to ""))}){Text(tr("Démarrer","Start","Fuɗɗo"))}
   TextButton(enabled=!busy,onClick={run("supervision_task_state",json("task_id" to r.optString("id"),"state" to "completed","note" to ""))}){Text(tr("Terminer","Complete","Timminde"))}
   if(s.role!="concierge")TextButton(enabled=!busy,onClick={run("supervision_task_state",json("task_id" to r.optString("id"),"state" to "cancelled","note" to ""))}){Text(tr("Annuler","Cancel","Momtu"))}
  }
 }
 if(msg.isNotBlank())Text(msg)
}
