package cm.naxa.kiosko
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import java.util.UUID

@Composable fun ConnectedBusinessReadScreen(scope:TreasuryScope,gateway:NativeTreasuryGateway,canWrite:Boolean,onBack:()->Unit){
 var supportTicket by remember(scope){mutableStateOf("")}
 var cameraRows by remember(scope){mutableStateOf<Pair<Boolean,List<String>>?>(null)}
 var supportRows by remember(scope){mutableStateOf<List<Map<String,String>>>(emptyList())}
 var supportHistory by remember(scope){mutableStateOf<List<String>>(emptyList())}
 var advice by remember(scope){mutableStateOf<List<String>>(emptyList())}
 var reminders by remember(scope){mutableStateOf<List<NativeServiceReminder>>(emptyList())}
 var reminderError by remember(scope){mutableStateOf(false)}
 var section by remember{mutableStateOf("products")}
 var references by remember{mutableStateOf<Map<String,List<Map<String,String>>>>(emptyMap())}
 var financialSummary by remember(scope){mutableStateOf<NativeServiceFinancialSummary?>(null)}
 var rows by remember{mutableStateOf<NativeBusinessRecords?>(null)}
 var status by remember{mutableStateOf("")}
 var refresh by remember{mutableStateOf(0)}
 LaunchedEffect(scope,gateway,refresh){while(true){try{reminders=gateway.reminders(scope);reminderError=false}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){reminders=emptyList();reminderError=true};kotlinx.coroutines.delay(60000)}}
 var input by remember{mutableStateOf<Map<String,String>>(emptyMap())}
 var pending by remember{mutableStateOf<BusinessWrite?>(null)}
 var busy by remember{mutableStateOf(false)}
 val coroutine=rememberCoroutineScope()
 var selected by remember{mutableStateOf(0)}
 val op=NativeBusinessWritePolicy.actions(section).getOrNull(selected)
 val actionAllowed=canWrite||section=="staff_self"||section=="remote_consents"
 val ctx=LocalContext.current
 val recovery=remember(scope,gateway){NativeDurableBusiness(scope,gateway,NativeRecoveryDatabase.get(ctx))}
 var ready by remember{mutableStateOf(false)}
 LaunchedEffect(scope,gateway){try{val c=recovery.restore();pending=c;if(c!=null){section=NativeBusinessWritePolicy.sectionFor(c.op);selected=NativeBusinessWritePolicy.actions(section).indexOf(c.op);status="Demande précédente à confirmer"};ready=true}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Récupération indisponible"}}
 fun submit(){if(busy||!actionAllowed||op==null||!ready)return;val c=try{pending?:NativeBusinessWritePolicy.prepare(op,if(NativeBusinessWritePolicy.existingId(op))input["existing_id"]?:error("NO_SELECTION") else UUID.randomUUID().toString(),when(op){"declare_operation"->mapOf("p_reference" to "")+input;"declare_service_payment"->mapOf("p_reference" to "","p_next_due" to "")+input;"link_service_customer"->mapOf("p_due" to "")+input;else->input.filterKeys{it!="existing_id"}})}catch(e:Exception){status="Vérifiez les champs";return};val fresh=pending==null;busy=true;coroutine.launch{try{if(fresh){recovery.stage(c);pending=c};recovery.send(c.id);pending=null;input=emptyMap();status="Enregistrement déclaré";refresh++}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Réponse non confirmée. Reprendre la même demande."}finally{busy=false}}}
 LaunchedEffect(scope,section,refresh){rows=null;references=emptyMap();financialSummary=null;if(pending==null)status="Chargement…";try{val loaded=gateway.records(scope,section);val related=when(section){"staff"->mapOf("staff_members" to gateway.records(scope,"staff_members").rows);"remote_consents"->mapOf("support_tickets" to gateway.supportTickets(scope));"planning","pay"->mapOf("staff" to gateway.records(scope,"staff").rows);"loyalty"->mapOf("customers" to gateway.records(scope,"customers").rows);"service_accounts"->mapOf("customers" to gateway.records(scope,"customers").rows,"services" to gateway.records(scope,"services").rows);"service_payments"->mapOf("service_accounts" to gateway.records(scope,"service_accounts").rows);else->emptyMap()};rows=loaded;references=related+(section to loaded.rows);if(section=="service_payments"){try{financialSummary=gateway.serviceFinancialSummary(scope)}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){financialSummary=null}};if(pending==null)status=""}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Accès ou données indisponibles."}}
 Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
  Button(enabled=ready&&!busy&&pending==null,onClick=onBack){Text("Retour à la trésorerie")}
  Text("Gestion métier",style=MaterialTheme.typography.headlineSmall)
  Text("Conseiller de gestion",style=MaterialTheme.typography.titleMedium)
  Text("Données déclaratives : aucun paiement, solde ou droit modifié.")
  OutlinedButton(enabled=ready&&!busy&&pending==null,onClick={busy=true;coroutine.launch{try{advice=emptyList();advice=gateway.advisory(scope)}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Conseils indisponibles"}finally{busy=false}}}){Text("Analyser les indicateurs")}
  advice.forEach{Text(it)}
  Text("Suivi de mes tickets",style=MaterialTheme.typography.titleMedium)
  OutlinedButton(enabled=ready&&!busy&&pending==null,onClick={busy=true;coroutine.launch{try{supportRows=gateway.supportTickets(scope,false);supportHistory=emptyList()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){supportRows=emptyList();supportHistory=emptyList();status="Tickets indisponibles"}finally{busy=false}}}){Text("Consulter mes tickets")}
  supportRows.forEach{r->val ticket=r.getValue("event_id");Text(r.getValue("name")+" · "+NativeSupportPolicy.label(r.getValue("status")));OutlinedButton(enabled=ready&&!busy&&pending==null,onClick={supportTicket=ticket}){Text("Ouvrir la conversation")};OutlinedButton(enabled=ready&&!busy&&pending==null,onClick={busy=true;coroutine.launch{try{supportHistory=emptyList();supportHistory=gateway.supportTimeline(scope,ticket)}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Historique indisponible"}finally{busy=false}}}){Text("Historique du ticket")};if(r["status"]=="resolved")OutlinedButton(enabled=ready&&!busy&&pending==null,onClick={busy=true;coroutine.launch{try{gateway.closeSupport(scope,ticket);supportRows=gateway.supportTickets(scope,false);status="Ticket fermé"}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Fermeture non confirmée"}finally{busy=false}}}){Text("Fermer le ticket résolu")}}
  supportRows.find{it["event_id"]==supportTicket}?.let{r->key(supportTicket){NativeSupportConversation(scope,gateway,supportTicket,r.getValue("status"),!ready||busy||pending!=null)}}
  supportHistory.forEach{Text(it)}
  Text("NAXA SECURITY — état des caméras",style=MaterialTheme.typography.titleMedium)
  OutlinedButton(enabled=ready&&!busy&&pending==null,onClick={busy=true;coroutine.launch{try{cameraRows=null;cameraRows=gateway.cameraHealth(scope)}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Caméras indisponibles"}finally{busy=false}}}){Text("Consulter les équipements compatibles")}
  cameraRows?.let{r->Text(if(r.first)"Configuration vérifiée" else "Connecteur non vérifié");if(r.second.isEmpty())Text("Aucun équipement compatible attesté.");r.second.forEach{Text(it)};Text("Aucun direct vidéo, audio ou alerte générée.")}
  Text("Ne communiquez jamais de PIN, OTP, mot de passe ou SMS brut dans un ticket.")
  Text("Relances CRM : "+reminders.count{!it.contacted})
  if(reminderError)Text("Relances indisponibles pour ce compte")
  reminders.forEach{r->Text(r.customer+" · "+r.service+" · "+r.due+" · "+if(r.days<0)"En retard" else if(r.days==0)"Aujourd’hui" else "Dans "+r.days+" j");if(!r.contacted)OutlinedButton(enabled=!busy&&pending==null,onClick={busy=true;coroutine.launch{try{gateway.markContacted(scope,r.id);refresh++}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Relance non confirmée"}finally{busy=false}}}){Text("Marquer comme relancé")}}
  NativeBusinessPolicy.sections.forEach{(k,label)->OutlinedButton(enabled=ready&&!busy&&pending==null,onClick={section=k;selected=0;input=emptyMap()},modifier=Modifier.fillMaxWidth()){Text(label)}}
  Text(NativeBusinessPolicy.sections.getValue(section),style=MaterialTheme.typography.titleLarge)
  if(section=="service_payments")Text("Date AAAA-MM-JJ. Déclaration interne : aucun règlement fournisseur effectué par KIOSKO.")
  if(section=="service_payments"){financialSummary?.let{f->Text("Commissions estimées : "+f.estimated+" FCFA");Text("Commissions déclarées : "+f.actual+" FCFA");Text("Commissions manquantes : "+f.missing+" · Règlements à examiner : "+f.pending)};Text("Aucun bénéfice ni paiement fournisseur certifié.")}
  if(section=="remote_consents")Text("Demande révocable de 15 minutes. Aucun accès écran, audio ou finances.")
  if(section=="declarations")Text("Ne saisissez jamais de PIN, OTP ni de SMS brut. Une référence absente reste à vérifier.")
  Button(enabled=ready&&!busy&&pending==null,onClick={refresh++}){Text("Actualiser")}
  if(actionAllowed&&ready&&pending==null){NativeBusinessWritePolicy.actions(section).forEachIndexed{i,a->OutlinedButton(enabled=!busy,onClick={selected=i;input=emptyMap()}){Text(mapOf("review_service_payment" to "Examiner le règlement","link_staff_member" to "Associer un compte","request_remote_consent" to "Demander une assistance","revoke_remote_consent" to "Retirer mon consentement","attach_service_draft_evidence" to "Joindre un justificatif","revoke_staff_link" to "Révoquer l’association","post_credit" to "Crédit / remboursement","post_attendance" to "Pointage","post_self_attendance" to "Mon pointage","publish_shift" to "Publier horaire","prepare_pay" to "Préparer rémunération","define_loyalty" to "Définir règle","record_loyalty_consent" to "Consentement")[a]?:"Créer / déclarer")}}}
  if(actionAllowed&&ready&&op!=null&&rows!=null&&pending==null){
   if(NativeBusinessWritePolicy.existingId(op)){val available=rows?.rows.orEmpty().filter{row->if(op=="review_service_payment")row["status"]=="needs_review"&&(row["actor"]!=scope.userId||row["solo_review_available"]=="Oui") else row["status"]=="pending_support"};available.forEach{row->val id=row["event_id"]?:return@forEach;OutlinedButton(enabled=!busy,onClick={input=input+("existing_id" to id)}){Text((if(input["existing_id"]==id)"✓ " else "")+(row["provider"]?.let{it+" · "+row["amount"]+" FCFA"}?:row["created_at"]?:"Demande")+" · "+id.takeLast(8))}}}

   NativeBusinessWritePolicy.fields.getValue(op).forEach{k->
    val referenceSection=when(k){"p_member"->"staff_members";"p_ticket"->"support_tickets";"p_draft"->"service_payments";"p_link"->"staff";"p_customer"->"customers";"p_staff"->if(section=="staff_self")"staff_self" else "staff";"p_rule"->"loyalty";"p_service"->"services";"p_account"->if(op=="declare_service_payment")"service_accounts" else null;else->null}
    if(referenceSection!=null){
     val key=when(k){"p_member"->"member_id";"p_ticket"->"event_id";"p_draft"->"event_id";"p_link"->"link_id";"p_customer"->"customer_id";"p_staff"->"staff_id";"p_service","p_account"->"event_id";else->"rule_id"}
     Text(when(k){"p_member"->"Compte actif";"p_ticket"->"Mon ticket ouvert";"p_draft"->"Brouillon sans justificatif";"p_link"->"Association active";"p_customer"->"Client";"p_staff"->"Agent";"p_service"->"Service";"p_account"->"Compte client";else->"Règle de fidélité"})
     val options=references[referenceSection].orEmpty().filter{row->when(k){"p_draft"->row["status"]=="needs_review"&&row["reason"]=="missing_reference"&&row["reference"]=="—"&&row["attached_reference"]=="—";"p_link"->row["link_status"]=="linked";"p_staff"->op!="link_staff_member"||row["link_status"] in listOf("unlinked","revoked")&&row["present"]=="Non";else->true}}
     if(options.isEmpty())Text("Aucun choix disponible")
     options.forEach{row->val id=row[key];if(id!=null)OutlinedButton(enabled=!busy,onClick={input=input+(k to id);if("p_version" in NativeBusinessWritePolicy.fields.getValue(op))input=input+("p_version" to (row["version"]?:""))}){Text((if(input[k]==id)"✓ " else "")+(row["name"]?:row["customer_name"]?.let{it+" · "+row["service_name"]}?:row["terms_version"]?:row["provider"]?.let{it+" · "+row["amount"]+" FCFA"}?:"Règle"))}}
    }else if(k=="p_version"){ /* taken from selected scoped server record */ }
    else if(k=="p_decision"||k=="p_kind"||k=="p_consent"||k=="p_network"||k=="p_category"||k in listOf("p_recurring","p_reminders","p_channel")){
     val choices=when(k){"p_decision"->listOf("record" to "Enregistrer en interne","reject" to "Rejeter");"p_recurring","p_reminders"->listOf("true" to "Oui","false" to "Non");"p_channel"->listOf("cash" to "Espèces","OM" to "Orange Money","MTN" to "MTN MoMo","other" to "Autre");"p_consent"->if(op=="request_remote_consent")listOf("true" to "Autoriser la demande seulement") else listOf("true" to "Accord","false" to "Retrait");"p_network"->listOf("OM" to "Orange Money","MTN" to "MTN MoMo");"p_category"->listOf("rent" to "Loyer","utilities" to "Services","staff" to "Personnel","transport" to "Transport","other" to "Autre");else->when(op){"declare_operation"->listOf("deposit" to "Dépôt","withdrawal" to "Retrait","supply" to "Approvisionnement","destock" to "Déstockage à classer","c2c" to "C2C à classer","airtime" to "Crédit téléphonique","bundle" to "Forfait","bill" to "Facture","other" to "Autre");"post_credit"->listOf("credit" to "Crédit","repay" to "Remboursement");"post_attendance","post_self_attendance"->listOf("in" to "Arrivée","out" to "Départ");else->listOf("advance" to "Avance","bonus" to "Prime","commercial_commission" to "Commission commerciale")}}
     choices.forEach{(value,label)->OutlinedButton(enabled=!busy,onClick={input=input+(k to value)}){Text((if(input[k]==value)"✓ " else "")+label)}}
    }else OutlinedTextField(value=input[k]?:"",onValueChange={input=input+(k to it)},enabled=!busy&&pending==null,label={Text(mapOf("p_provider" to "Code fournisseur (CANAL_PLUS, ENEO…)","p_lead" to "Rappel avant échéance (jours)","p_bps" to "Taux estimatif (100 = 1 %)","p_account" to "Compte client (jamais PIN/OTP)","p_due" to "Échéance réelle (AAAA-MM-JJ)","p_next_due" to "Nouvelle échéance réelle (AAAA-MM-JJ)","p_name" to "Nom","p_sku" to "Référence article","p_price" to "Prix FCFA","p_limit" to "Plafond FCFA","p_reference" to "Référence (facultative pour déclaration)","p_observed" to "Solde observé FCFA","p_occurred" to "Date (AAAA-MM-JJThh:mm:ss+01:00)","p_amount" to "Montant FCFA","p_category" to "Catégorie (rent, utilities, staff, transport, other)","p_network" to "Réseau","p_start" to "Début (AAAA-MM-JJThh:mm:ss+01:00)","p_end" to "Fin (AAAA-MM-JJThh:mm:ss+01:00)","p_break" to "Pause (minutes)","p_ref" to "Référence","p_threshold" to "Seuil FCFA","p_points" to "Points par seuil","p_expiry" to "Validité (jours)","p_terms" to "Version des conditions")[k]?:k)},modifier=Modifier.fillMaxWidth())}
   Button(enabled=!busy,onClick={submit()}){Text("Enregistrer")}
  }
  if(actionAllowed&&ready&&pending!=null)Button(enabled=!busy,onClick={submit()}){Text("Reprendre la demande précédente")}
  if(!ready&&!busy)Text("Quittez puis rouvrez l’application pour retenter la récupération.")
  Text(status)
  rows?.let{result->if(result.truncated)Text("100 premiers enregistrements uniquement");if(result.rows.isEmpty())Text("Aucun enregistrement");result.rows.forEach{row->Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp)){row.filterKeys{!it.endsWith("_id")&&it!="version"&&it!="actor"}.values.forEach{Text(it)}}}}}
 }
}
