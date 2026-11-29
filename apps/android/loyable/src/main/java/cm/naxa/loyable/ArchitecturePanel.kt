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
 data.rows("units").forEach{r->Text(r.optString("label")+" — "+r.optInt("bps")/100.0+"%");Text(tr("Attendu","Expected","Tijjinaaɗi")+" : "+money(r,"expected",none)+" · "+tr("Encaissé","Collected","Keɓaaɗi")+" : "+money(r,"collected",none));Text(tr("Dépenses","Expenses","Ceede jaltuɗe")+" : "+money(r,"expense",none)+" · "+tr("Part","Share","Geɗal")+" : "+money(r,"share",none))}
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
@Composable internal fun ArchitecturePanel(api:LoyableAuth,s:NativeSession,locale:String,onConfig:(JSONObject)->Unit={}){
 val tr={fr:String,en:String,ff:String->archText(locale,fr,en,ff)}
 val scope=rememberCoroutineScope()
 var cfg by remember{mutableStateOf<JSONObject?>(null)};var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 var multi by remember{mutableStateOf(false)};var owners by remember{mutableStateOf(false)};var partners by remember{mutableStateOf(false)};var siteName by remember{mutableStateOf("")}
 var member by remember{mutableStateOf("")};var site by remember{mutableStateOf("")};var cap by remember{mutableStateOf("property")};var read by remember{mutableStateOf(false)};var write by remember{mutableStateOf(false)};var limit by remember{mutableStateOf("")};var care by remember{mutableStateOf("")};var sites by remember{mutableStateOf<Set<String>>(emptySet())}
 var kind by remember{mutableStateOf("unit")};var scopeId by remember{mutableStateOf("")};var units by remember{mutableStateOf<Set<String>>(emptySet())};var month by remember{mutableStateOf(archMonth())};var percent by remember{mutableStateOf("")};var convention by remember{mutableStateOf("")};var basis by remember{mutableStateOf("unconfirmed")};var confirmed by remember{mutableStateOf(false)}
 var amount by remember{mutableStateOf("")};var reference by remember{mutableStateOf("")};var channel by remember{mutableStateOf("cash")};var date by remember{mutableStateOf(archDate())};var payConfirm by remember{mutableStateOf(false)};var reason by remember{mutableStateOf("")};var report by remember{mutableStateOf<JSONObject?>(null)};var proofId by remember{mutableStateOf("")};var privacy by remember{mutableStateOf(false)};var closeConfirm by remember{mutableStateOf(false)}
 suspend fun load(){val pair=withContext(Dispatchers.IO){api.property(s,"architecture_status") to api.property(s,"architecture_members")};cfg=pair.first;data=pair.second;multi=pair.first.optBoolean("multisite");owners=pair.first.optBoolean("multi_owner");partners=pair.first.optBoolean("multi_associate");onConfig(JSONObject(pair.first.toString()).put("sites",pair.second.optJSONArray("sites")))}
 fun run(op:String="",input:JSONObject=JSONObject()){if(busy)return;busy=true;msg="";scope.launch{try{if(op.isNotEmpty()){withContext(Dispatchers.IO){api.property(s,op,archEvent(input))};msg=tr("Enregistré","Saved","Danndaama");report=null};load()}catch(e:CancellationException){throw e}catch(e:Exception){msg=tr("Action refusée ou indisponible","Action denied or unavailable","Gollal ngal waawaa timmude.")}finally{busy=false}}}
 LaunchedEffect(s.member,s.device){run()}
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
