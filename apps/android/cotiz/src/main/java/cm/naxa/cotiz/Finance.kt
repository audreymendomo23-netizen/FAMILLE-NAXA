package cm.naxa.cotiz
import androidx.compose.foundation.layout.*
import android.content.Intent
import android.net.Uri
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.Dispatchers
import org.json.JSONObject
import org.json.JSONArray
import android.Manifest
import android.content.pm.PackageManager
import android.provider.Telephony
import android.provider.OpenableColumns
private val financeActionLabels=mapOf(
 "b2_cash_delegate_request" to ("Proposer une passation de caisse" to "Propose cash responsibility handover"),
 "b2_cash_delegate_accept" to ("Accepter une responsabilité de caisse" to "Accept cash responsibility"),
 "b2_cash_delegate_review" to ("Valider la passation de caisse" to "Review cash handover"),
 "b2_restitution_request" to ("Demander une restitution documentaire" to "Request documentary restitution"),
 "b2_goal_withdraw_request" to ("Demander le retrait d’un engagement" to "Request commitment withdrawal"),
 "b2_goal_withdraw_review" to ("Statuer sur le retrait" to "Review withdrawal"),
 "b2_goal_withdraw_cancel" to ("Annuler ma demande de retrait" to "Cancel my withdrawal request"),
 "b2_restitution_review" to ("Statuer sur une restitution" to "Review restitution"),
 "b2_decision_vote_individual" to ("Voter pour chaque tour" to "Vote on each turn"),
 "b2_turn_incident_report" to ("Signaler une indisponibilité" to "Report unavailability"),
 "b2_turn_incident_review" to ("Décider de la suspension" to "Review hold"),
 "b2_case_committee_appeal" to ("Former un recours de comité" to "Appeal committee decision"),
 "b2_private_document_withdraw" to ("Retirer une pièce privée" to "Withdraw private document"),
 "b2_case_committee_publish" to ("Publier un comité documentaire" to "Publish documentary committee"),
 "b2_case_committee_vote" to ("Voter au comité" to "Committee vote"),
 "b2_case_committee_finalize" to ("Arrêter le résultat du comité" to "Finalize committee result"),
 "b2_goal_add_participant" to ("Inviter un participant supplémentaire" to "Invite additional participant"),
 "b2_goal_participant_decide" to ("Répondre à une invitation supplémentaire" to "Respond to additional invitation"),
 "b2_conditional_close_request" to ("Proposer un bilan conditionnel" to "Propose conditional report"),
 "b2_conditional_close_review" to ("Valider le bilan conditionnel" to "Review conditional report"),
 "b2_calendar_holiday" to ("Appliquer les jours fériés du règlement" to "Apply approved holidays"),
 "b2_statement_import" to ("Importer un relevé documentaire (CSV, Excel, JSON)" to "Import documentary statement (CSV, Excel, JSON)"),
 "b2_sms_debit" to ("Partager le SMS de débit" to "Share debit SMS"),
 "b2_sms_credit" to ("Partager le SMS de crédit" to "Share credit SMS"),
 "b2_sms_reconcile" to ("Rapprocher les deux SMS" to "Reconcile both SMS"),
 "b2_extra_obligation" to ("Ajouter une cotisation spéciale" to "Add special contribution"),
 "b2_expiry_policy" to ("Configurer la durée de validité" to "Configure declaration validity"),
 "b2_expire" to ("Constater une déclaration expirée" to "Record expired declaration"),
 "b2_reminder_policy" to ("Configurer les relances" to "Configure reminders"),
 "b2_cash_create" to ("Créer une caisse documentaire" to "Create documentary cashbox"),
 "b2_cash_propose" to ("Proposer une écriture de caisse" to "Propose cash entry"),
 "b2_cash_review" to ("Vérifier une écriture de caisse" to "Review cash entry"),
 "b2_cash_count" to ("Inventorier une caisse" to "Record cash count"),
 "b2_cash_count_review" to ("Vérifier un inventaire" to "Review cash count"),
 "b2_cash_period_request" to ("Demander une clôture de période" to "Request period close"),
 "b2_cash_period_review" to ("Valider une clôture de période" to "Approve period close"),
 "b2_cash_period_cancel" to ("Annuler une demande de clôture" to "Cancel period close"),
 "b2_solidarity_remit" to ("Attester une aide remise" to "Record aid handover"),
 "b2_solidarity_ack" to ("Accuser réception de l’aide" to "Acknowledge aid receipt"),
 "b2_goal_partner_offer" to ("Inviter un participant à un objectif" to "Invite goal participant"),
 "b2_goal_partner_decide" to ("Répondre à une invitation objectif" to "Respond to goal invitation"),
 "b2_solidarity_appeal_review" to ("Réexaminer un recours" to "Review aid appeal"),
 "b2_solidarity_appeal" to ("Demander un recours" to "Request appeal"),
 "b2_guarantor_release" to ("Libérer la garantie documentaire" to "Release documentary guarantee"),
 "b2_declare_grouped" to ("Déclarer un paiement groupé" to "Declare grouped payment"),
 "b2_cycle_close_cancel" to ("Annuler la demande de clôture" to "Cancel closure request"),
 "b2_turn_plan_reopen" to ("Rouvrir un plan approuvé" to "Reopen approved plan"),
 "b2_turn_plan_edit" to ("Modifier la position d’un tour" to "Edit turn position"),
 "b2_decision_publish" to ("Publier le plan collectif" to "Publish collective plan"),
 "b2_decision_vote" to ("Voter sur le plan" to "Vote on plan"),
 "b2_decision_finalize" to ("Constater le résultat collectif" to "Finalize collective result"),
 "b2_substitute_request" to ("Demander une substitution" to "Request substitution"),
 "b2_substitute_decide" to ("Répondre à la substitution" to "Respond to substitution"),
 "b2_substitute_review" to ("Valider la substitution" to "Review substitution"),
 "b2_turn_plan_approve" to ("Approuver l’ordre des tours" to "Approve turn order"),
 "b2_swap_propose" to ("Proposer une permutation" to "Propose swap"),
 "b2_swap_decide" to ("Accepter ou refuser la permutation" to "Accept or refuse swap"),
 "b2_swap_approve" to ("Valider la permutation" to "Approve swap"),
 "b2_cycle_close_request" to ("Demander la clôture du cycle" to "Request cycle closure"),
 "b2_discrepancy_plan" to ("Plan de correction" to "Correction plan"),
 "b2_discrepancy_resolve" to ("Résoudre un écart" to "Resolve discrepancy"),
 "b2_schedule_add" to ("Ajouter une échéance" to "Add instalment"),
 "b2_guarantor_offer" to ("Proposer un garant" to "Invite guarantor"),
 "b2_guarantor_decide" to ("Consentement du garant" to "Guarantor consent"),
 "b2_schedule_declare" to ("Déclarer une échéance réglée" to "Declare instalment paid"),
 "b2_schedule_review" to ("Vérifier une échéance" to "Review instalment"),
 "b2_cycle_create" to ("Créer un cycle" to "Create cycle"),
 "b2_cycle_next" to ("Préparer le prochain cycle" to "Prepare next cycle"),
 "b2_calendar_exception" to ("Reporter une échéance exceptionnelle" to "Adjust exceptional due date"),
 "b2_parts_set" to ("Attribuer des parts" to "Assign shares"),
 "b2_cycle_open" to ("Ouvrir le cycle" to "Open cycle"),
 "b2_declare" to ("Déclarer une cotisation" to "Declare contribution"),
 "b2_proof" to ("Ajouter une note justificative" to "Add evidence note"),
 "b2_confirm" to ("Confirmer après vérification" to "Confirm after review"),
 "b2_contest" to ("Contester" to "Dispute"),
 "b2_contest_reopen" to ("Rouvrir une contestation" to "Reopen disputed declaration"),
 "b2_reject" to ("Rejeter" to "Reject"),
 "b2_reverse" to ("Contrepasser" to "Reverse"),
 "b2_reconcile" to ("Rapprocher" to "Reconcile"),
 "b2_turn_designate" to ("Désigner un tour fixe" to "Designate fixed turn"),
 "b2_turn_defer_request" to ("Demander un report de tour" to "Request turn deferral"),
 "b2_turn_defer_review" to ("Décider du report" to "Review turn deferral"),
 "b2_turn_remit" to ("Attester une remise" to "Record remittance"),
 "b2_turn_ack" to ("Accuser réception de mon tour" to "Acknowledge my turn receipt"),
 "b2_case_create" to ("Créer un dossier documentaire" to "Create documentary case"),
 "b2_case_submit" to ("Soumettre un dossier" to "Submit case"),
 "b2_case_review" to ("Enregistrer une décision documentaire" to "Record documentary decision"),
 "b2_case_close" to ("Clôturer un dossier" to "Close case"),
 "b2_cycle_close" to ("Clôturer le cycle" to "Close cycle")
)
private val financeFieldLabels=mapOf(
 "allocations" to ("Ventilation" to "Allocation"),
 "amount_xaf" to ("Montant (FCFA)" to "Amount (XAF)"),
 "assignee" to ("Responsable désigné" to "Assigned reviewer"),
 "cash_kind" to ("Type de caisse" to "Cashbox type"),
 "cashbox_id" to ("Référence de la caisse" to "Cashbox reference"),
 "category" to ("Catégorie" to "Category"),
 "consent" to ("Consentement" to "Consent"),
 "contract_version" to ("Version du contrat" to "Contract version"),
 "direction" to ("Sens de l’écriture" to "Entry direction"),
 "due" to ("Échéance" to "Due date"),
 "due_override" to ("Échéance particulière" to "Specific due date"),
 "duration_months" to ("Durée (mois)" to "Duration (months)"),
 "effect" to ("Effet : conserver (preserve) ou rouvrir (reopen)" to "Effect: preserve or reopen"),
 "entries" to ("Lignes du relevé" to "Statement rows"),
 "expiry_days" to ("Validité (jours)" to "Validity (days)"),
 "first_turn" to ("Premier tour" to "First turn"),
 "goal_access_rule" to ("Règle d’accès à l’objectif" to "Goal access rule"),
 "goal_withdrawal_rule" to ("Règle de retrait" to "Withdrawal rule"),
 "id" to ("Référence du dossier ou de l’opération" to "Case or operation reference"),
 "incident_kind" to ("Type d’indisponibilité" to "Unavailability type"),
 "kind" to ("Type de dossier" to "Case type"),
 "label" to ("Intitulé" to "Title"),
 "loan_commission_xaf" to ("Commission (FCFA)" to "Commission (XAF)"),
 "loan_conditions" to ("Conditions du prêt documentaire" to "Documentary loan terms"),
 "loan_cost_xaf" to ("Coût (FCFA)" to "Cost (XAF)"),
 "member_id" to ("Référence du membre" to "Member reference"),
 "members" to ("Membres du comité" to "Committee members"),
 "method" to ("Mode de paiement" to "Payment method"),
 "mode" to ("Mode d’attribution des tours" to "Turn assignment mode"),
 "movement_kind" to ("Nature du mouvement" to "Movement type"),
 "obligation_id" to ("Référence de la cotisation attendue" to "Contribution reference"),
 "obligation_kind" to ("Nature de la cotisation" to "Contribution type"),
 "observed_xaf" to ("Montant constaté (FCFA)" to "Observed amount (XAF)"),
 "part_no" to ("Numéro de part" to "Share number"),
 "partner_role" to ("Rôle du participant" to "Participant role"),
 "parts" to ("Nombre de parts" to "Number of shares"),
 "period_kind" to ("Période" to "Period"),
 "position" to ("Position du tour" to "Turn position"),
 "reason" to ("Motif" to "Reason"),
 "recovery_terms" to ("Conditions de recouvrement" to "Recovery terms"),
 "recurrence" to ("Fréquence" to "Frequency"),
 "reference" to ("Référence du paiement" to "Payment reference"),
 "reminder_days" to ("Délai de relance (jours)" to "Reminder lead time (days)"),
 "reviewer" to ("Premier examinateur" to "First reviewer"),
 "second_reviewer" to ("Second examinateur" to "Second reviewer"),
 "second_turn" to ("Second tour" to "Second turn"),
 "severity" to ("Gravité" to "Severity"),
 "sms_text" to ("Texte du SMS à transmettre" to "SMS text to submit"),
 "solidarity_category" to ("Catégorie de solidarité" to "Solidarity category"),
 "source_id" to ("Référence de l’écriture d’origine" to "Original entry reference"),
 "state" to ("Décision" to "Decision"),
 "unit_override_xaf" to ("Montant particulier (FCFA)" to "Specific amount (XAF)"),
 "votes" to ("Bulletins par tour" to "Ballots by turn")
)
private val financeSectionLabels=mapOf(
 "cycles" to ("Cycles" to "Cycles"),
 "obligations" to ("Cotisations attendues" to "Expected contributions"),
 "payment_batches" to ("Paiements groupés" to "Grouped payments"),
 "declarations" to ("Déclarations" to "Declarations"),
 "ledger" to ("Journal comptable" to "Ledger"),
 "reconciliation" to ("Rapprochements" to "Reconciliations"),
 "turns" to ("Tours" to "Turns"),
 "turn_swaps" to ("Permutations de tours" to "Turn swaps"),
 "cases" to ("Dossiers privés" to "Private cases"),
 "case_schedule" to ("Échéanciers" to "Schedules"),
 "case_events" to ("Règlements documentaires" to "Documentary settlements"),
 "guarantors" to ("Garanties proposées" to "Proposed guarantees"),
 "discrepancy_events" to ("Historique des écarts" to "Discrepancy history"),
 "evidence" to ("Justificatifs privés" to "Private evidence"),
 "cashboxes" to ("Caisses documentaires" to "Documentary cashboxes"),
 "cash_movements" to ("Écritures de caisse" to "Cash entries"),
 "cash_counts" to ("Inventaires de caisse" to "Cash counts"),
 "cash_periods" to ("Clôtures périodiques" to "Period closures"),
 "documentary_accounts" to ("Écritures documentaires par caisse" to "Documentary cash accounts"),
 "goal_partners" to ("Participants aux objectifs" to "Goal participants"),
 "conditional_reports" to ("Bilans conditionnels" to "Conditional reports"),
 "turn_incidents" to ("Indisponibilités" to "Unavailability reports"),
 "private_documents" to ("Pièces privées" to "Private documents"),
 "restitutions" to ("Restitutions documentaires" to "Documentary restitutions"),
 "cash_responsibility" to ("Passations de caisse" to "Cash responsibility handovers"),
 "goal_withdrawals" to ("Retraits d’engagement" to "Commitment withdrawals")
)
private fun financeLabel(labels:Map<String,Pair<String,String>>,key:String,en:Boolean):String=labels[key]?.let{if(en)it.second else it.first}?:"Information"
private data class CotizSmsChoice(val sender:String,val body:String,val date:Long)
@Composable internal fun FinanceWorkspace(groups:JSONArray?,en:Boolean,call:(String,JSONObject,(Any)->Unit)->Unit){
 fun t(f:String,e:String)=if(en)e else f
 var gid by remember{mutableStateOf("")};var cid by remember{mutableStateOf("")};var snap by remember{mutableStateOf<JSONObject?>(null)};var act by remember{mutableStateOf("b2_declare")};val fields=remember{mutableStateMapOf<String,String>()}
 val proofEnabled=snap?.optBoolean("proof_enabled")==true // Server approval, not a client override.
 val ctx=LocalContext.current;val coroutine=rememberCoroutineScope();var receipt by remember{mutableStateOf<JSONObject?>(null)};var pdfMessage by remember{mutableStateOf("")};val picker=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")){uri->val data=receipt;receipt=null;if(uri!=null&&data!=null)coroutine.launch{try{withContext(Dispatchers.IO){writeCotizReceipt(ctx,uri,data)};pdfMessage=t("PDF enregistré","PDF saved")}catch(e:Exception){pdfMessage=t("Export refusé","Export failed")}}}
 var importTarget by remember{mutableStateOf<Triple<String,String,String>?>(null)}
 val importPicker=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->val target=importTarget;importTarget=null;if(uri!=null&&target!=null)coroutine.launch{try{
  val content=withContext(Dispatchers.IO){val limit=if(target.third=="entries")262144 else 8000;val name=ctx.contentResolver.query(uri,arrayOf(OpenableColumns.DISPLAY_NAME),null,null,null)?.use{if(it.moveToFirst())it.getString(0) else null}?:"";val bytes=ctx.contentResolver.openInputStream(uri)?.use{stream->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(4096);while(true){val n=stream.read(buf);if(n<0)break;require(out.size()+n<=limit);out.write(buf,0,n)};out.toByteArray()}?:error("empty file");name to bytes}
  if(gid!=target.first||cid!=target.second)return@launch
  if(target.third=="entries"&&act=="b2_statement_import"){
   fields.remove("entries");call("b2_statement_preview",JSONObject().put("group_id",gid).put("cycle_id",cid).put("file_name",content.first).put("file_data",android.util.Base64.encodeToString(content.second,android.util.Base64.NO_WRAP))){result->if(gid==target.first&&cid==target.second&&act=="b2_statement_import"){val rows=(result as JSONObject).getJSONArray("entries");fields["entries"]=rows.toString();pdfMessage=t("Relevé chargé : vérifier chaque ligne avant envoi","Statement loaded: review each row before submission")}}
  }else if(target.third=="sms_text"&&act in listOf("b2_sms_debit","b2_sms_credit")){fields["sms_text"]=content.second.toString(Charsets.UTF_8);fields.remove("capture_source");fields.remove("consent");pdfMessage=t("SMS chargé — vérifier avant envoi","SMS loaded — review before submission")}
  content.second.fill(0)
 }catch(e:Exception){pdfMessage=t("Fichier refusé","File refused")}}}
 var smsChoices by remember{mutableStateOf<List<CotizSmsChoice>>(emptyList())}
 var smsScope by remember{mutableStateOf<Triple<String,String,String>?>(null)}
 var smsConsent by remember{mutableStateOf(false)}
 fun selectSms(target:Triple<String,String,String>){coroutine.launch{try{
  val rows=withContext(Dispatchers.IO){
   val list=mutableListOf<CotizSmsChoice>();val since=System.currentTimeMillis()-30L*86400000L
   ctx.contentResolver.query(Telephony.Sms.Inbox.CONTENT_URI,arrayOf(Telephony.Sms.ADDRESS,Telephony.Sms.BODY,Telephony.Sms.DATE),"date >= ?",arrayOf(since.toString()),"date DESC")?.use{cursor->var scanned=0;while(cursor.moveToNext()&&scanned++<500&&list.size<20){
    val sender=cursor.getString(0)?:"";val body=cursor.getString(1)?:"";val lower=body.lowercase(java.util.Locale.ROOT)
    val operator=sender.lowercase(java.util.Locale.ROOT);val knownSender=operator.contains("mtn")||operator.contains("momo")||operator.contains("orange")
    val debit=lower.contains("votre paiement")||lower.contains("your payment")||lower.contains("paiement de")&&lower.contains("id transaction")
    val credit=lower.contains("vous avez reçu")||lower.contains("vous avez recu")||lower.contains("you have received")||lower.contains("payment de")&&lower.contains("id transaction")
    val isMoney=lower.contains("transaction")&&(lower.contains("fcfa")||lower.contains("xaf"))
    if(knownSender&&isMoney&&body.length in 12..8000&&(if(target.third=="b2_sms_debit")debit else credit))list.add(CotizSmsChoice(sender,body,cursor.getLong(2)))
   }};list
  }
  if(gid==target.first&&cid==target.second&&act==target.third&&snap?.optBoolean("sms_capture_enabled")==true){smsChoices=rows;pdfMessage=if(rows.isEmpty())t("Aucun SMS compatible. Le partage manuel reste possible.","No compatible SMS. Manual sharing remains available.") else t("Choisir un seul SMS à vérifier","Choose exactly one SMS to review")}
 }catch(e:Exception){pdfMessage=t("Lecture refusée ; partage manuel disponible","Reading refused; manual sharing available")}}}
 val smsPermission=rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()){granted->val target=smsScope;smsScope=null;if(granted&&target!=null&&gid==target.first&&cid==target.second&&act==target.third&&snap?.optBoolean("sms_capture_enabled")==true)selectSms(target) else pdfMessage=t("Lecture non autorisée ; partage manuel disponible","Reading not authorized; manual sharing available")}
 LaunchedEffect(gid,cid,act){smsChoices=emptyList();smsConsent=false;smsScope=null;fields.remove("capture_source");fields.remove("consent")}

 var uploadTarget by remember{mutableStateOf<Triple<String,String,String>?>(null)};var privateBytes by remember{mutableStateOf<ByteArray?>(null)}
 val privateSave=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")){uri->val bytes=privateBytes;privateBytes=null;if(uri!=null&&bytes!=null)coroutine.launch{try{withContext(Dispatchers.IO){ctx.contentResolver.openOutputStream(uri)?.use{it.write(bytes)}?:error("Destination indisponible")};pdfMessage=t("Pièce enregistrée","Evidence saved")}catch(e:Exception){pdfMessage=t("Export refusé","Export failed")}finally{bytes.fill(0)}} else bytes?.fill(0)}
 val privatePick=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->val dest=uploadTarget;uploadTarget=null;if(uri!=null&&dest!=null&&gid==dest.first&&proofEnabled)coroutine.launch{try{val encoded=withContext(Dispatchers.IO){val mime=ctx.contentResolver.getType(uri)?:error("Type inconnu");require(mime in listOf("image/jpeg","image/png","application/pdf"));val input=ctx.contentResolver.openInputStream(uri)?:error("Document indisponible");val out=java.io.ByteArrayOutputStream();input.use{val buf=ByteArray(16384);while(true){val n=it.read(buf);if(n<0)break;require(out.size()+n<=5242880);out.write(buf,0,n)}};require(out.size()>0);mime to android.util.Base64.encodeToString(out.toByteArray(),android.util.Base64.NO_WRAP)};if(gid==dest.first&&proofEnabled){val q=JSONObject().put("group_id",dest.first).put("id",dest.second).put("mime",encoded.first).put("data",encoded.second);if(dest.third!="declaration")q.put("kind",dest.third);call(if(dest.third=="declaration")"b2_evidence_upload" else "b2_private_document_upload",q){if(gid==dest.first)call("b2_snapshot",JSONObject().put("group_id",dest.first)){v->if(gid==dest.first)snap=v as JSONObject}}}}catch(e:Exception){pdfMessage=t("Pièce refusée","Evidence refused")}}}
 fun load(g:String){if(g.isNotBlank())call("b2_snapshot",JSONObject().put("group_id",g)){if(gid==g)snap=it as JSONObject}}
 val actions=linkedMapOf("b2_cash_delegate_request" to listOf("cashbox_id","member_id","reason"),"b2_cash_delegate_accept" to listOf("id","state"),"b2_cash_delegate_review" to listOf("id","state"),"b2_restitution_request" to listOf("id","amount_xaf","reason","effect"),"b2_goal_withdraw_request" to listOf("id","reason"),"b2_goal_withdraw_review" to listOf("id","state","reason"),"b2_goal_withdraw_cancel" to listOf("id","reason"),"b2_restitution_review" to listOf("id","state","reason"),"b2_decision_vote_individual" to listOf("votes"),"b2_turn_incident_report" to listOf("id","incident_kind","reason"),"b2_turn_incident_review" to listOf("id","state","reason"),"b2_private_document_withdraw" to listOf("id","reason"),"b2_case_committee_appeal" to listOf("id","members"),"b2_case_committee_publish" to listOf("id","members"),"b2_case_committee_vote" to listOf("id","state","amount_xaf"),"b2_case_committee_finalize" to listOf("id"),"b2_goal_add_participant" to listOf("id","member_id","partner_role"),"b2_goal_participant_decide" to listOf("id","state"),"b2_conditional_close_request" to listOf("reason"),"b2_conditional_close_review" to listOf("id","state"),"b2_calendar_holiday" to emptyList(),"b2_statement_import" to listOf("entries"),"b2_sms_debit" to listOf("id","method","sms_text","consent"),"b2_sms_credit" to listOf("id","method","sms_text","consent"),"b2_sms_reconcile" to listOf("id","reason"),"b2_extra_obligation" to listOf("member_id","obligation_kind","label","amount_xaf","due"),"b2_expiry_policy" to listOf("expiry_days"),"b2_expire" to listOf("id","reason"),"b2_reminder_policy" to listOf("reminder_days"),"b2_cash_create" to listOf("label","cash_kind","member_id"),"b2_cash_propose" to listOf("cashbox_id","movement_kind","direction","amount_xaf","source_id","reason"),"b2_cash_review" to listOf("cashbox_id","id","state","reason"),"b2_cash_count" to listOf("cashbox_id","observed_xaf","source_id","reason"),"b2_cash_count_review" to listOf("cashbox_id","id","reason"),"b2_cash_period_request" to listOf("cashbox_id","period_kind","due","reason"),"b2_cash_period_review" to listOf("cashbox_id","id","reason"),"b2_cash_period_cancel" to listOf("cashbox_id","id","reason"),"b2_solidarity_remit" to listOf("id","amount_xaf"),"b2_solidarity_ack" to listOf("id"),"b2_solidarity_appeal" to listOf("id"),"b2_solidarity_appeal_review" to listOf("id","amount_xaf"),"b2_goal_partner_offer" to listOf("id","member_id","partner_role"),"b2_goal_partner_decide" to listOf("id","state"),"b2_guarantor_release" to listOf("id","member_id"),"b2_declare_grouped" to listOf("allocations","amount_xaf","method","reference"),"b2_cycle_close_cancel" to listOf("reason"),"b2_turn_plan_reopen" to listOf("reason"),"b2_turn_plan_edit" to listOf("id","position","reason"),"b2_decision_publish" to emptyList(),"b2_decision_vote" to listOf("state"),"b2_decision_finalize" to emptyList(),"b2_substitute_request" to listOf("id","member_id","reason"),"b2_substitute_decide" to listOf("id","state"),"b2_substitute_review" to listOf("id","state"),"b2_turn_plan_approve" to listOf(),"b2_swap_propose" to listOf("first_turn","second_turn","reason"),"b2_swap_decide" to listOf("id","state"),"b2_swap_approve" to listOf("id"),"b2_cycle_close_request" to listOf(),"b2_discrepancy_plan" to listOf("id","reason","due","severity","assignee"),"b2_discrepancy_resolve" to listOf("id","reason","observed_xaf"),"b2_schedule_add" to listOf("id","due","amount_xaf","member_id"),"b2_guarantor_offer" to listOf("id","member_id"),"b2_guarantor_decide" to listOf("id","state"),"b2_schedule_declare" to listOf("id","amount_xaf"),"b2_schedule_review" to listOf("id","state"),"b2_cycle_create" to listOf("label","mode","amount_xaf","due","recurrence"),"b2_cycle_next" to listOf("label"),"b2_calendar_exception" to listOf("due","reason"),"b2_parts_set" to listOf("member_id","parts","unit_override_xaf","due_override"),"b2_cycle_open" to emptyList(),"b2_declare" to listOf("obligation_id","amount_xaf","method","reference"),"b2_proof" to listOf("id","reason"),"b2_confirm" to listOf("id","reason"),"b2_contest" to listOf("id","reason"),"b2_contest_reopen" to listOf("id","reason"),"b2_reject" to listOf("id","reason"),"b2_reverse" to listOf("id","reason"),"b2_reconcile" to listOf("id","observed_xaf","reason"),"b2_turn_designate" to listOf("member_id","position","part_no"),"b2_turn_defer_request" to listOf("id","due","reason"),"b2_turn_defer_review" to listOf("id","state","reason"),"b2_turn_remit" to listOf("id","reason"),"b2_turn_ack" to listOf("id"),"b2_case_create" to listOf("kind","label","amount_xaf","due","reviewer","second_reviewer","category","duration_months","contract_version","loan_conditions","loan_cost_xaf","loan_commission_xaf","recovery_terms","solidarity_category","goal_access_rule","goal_withdrawal_rule"),"b2_case_submit" to listOf("id"),"b2_case_review" to listOf("id","state","amount_xaf"),"b2_case_close" to listOf("id"),"b2_cycle_close" to emptyList())
 if(pdfMessage.isNotBlank())Text(pdfMessage)
 Text(t("Cotisations et cycles","Contributions and cycles"),style=MaterialTheme.typography.titleLarge);Text(t("Suivi documentaire, aucun fonds détenu par COTIZ.","Documentary tracking, no funds held by COTIZ."));if(!proofEnabled)Text(t("Dépôt de pièces privées désactivé.","Private evidence upload disabled."))
 (0 until (groups?.length()?:0)).mapNotNull{groups?.optJSONObject(it)}.filter{it.optString("state")=="active"}.forEach{g->Row{RadioButton(gid==g.optString("id"),{gid=g.optString("id");cid="";snap=null;receipt=null;fields.clear();load(gid)},modifier=Modifier.testTag("finance-group-"+g.optString("id")));Text(g.optJSONObject("dossier")?.optString("name")?:"")}}
 Button(enabled=gid.isNotBlank(),onClick={load(gid)}){Text(t("Actualiser","Refresh"))}
 val data=snap?:return
 Text(t("Échéances et alertes","Due dates and alerts"),style=MaterialTheme.typography.titleMedium)
 val receiverNotices=data.optJSONArray("receiver_notices")?:JSONArray();Text(t("Notifications de réception","Receipt notifications"),style=MaterialTheme.typography.titleMedium);for(i in 0 until receiverNotices.length()){val x=receiverNotices.getJSONObject(i);Text(if(x.optBoolean("action_required"))t("Une déclaration ou preuve vous attend. Vérifiez la réception réelle.","A declaration or proof awaits you. Verify actual receipt.") else t("Notification archivée","Archived notification"),modifier=Modifier.testTag("receiver-notice-"+x.optString("id")));Text(x.optLong("amount_xaf").toString()+" FCFA · "+x.optString("method")+" · "+x.optString("reference_mask")+" · "+x.optString("payment_state"));if(x.optBoolean("can_submit_credit"))TextButton(onClick={cid=x.optString("cycle_id");act="b2_sms_credit";fields.clear();fields["id"]=x.optString("id");fields["method"]=x.optString("method")}){Text(t("Fournir le SMS de crédit","Provide credit SMS"))};TextButton(enabled=!x.optBoolean("read"),onClick={val current=gid;call("b2_receiver_notice_read",JSONObject().put("group_id",current).put("cycle_id",x.optString("cycle_id")).put("id",x.optString("id")).put("revision",x.optInt("revision"))){if(gid==current)load(current)}}){Text(if(x.optBoolean("read"))t("Lu — reste visible","Read — remains visible") else t("Marquer comme lu","Mark read"))}}
 val reminders=data.optJSONArray("reminders")?:JSONArray();for(i in 0 until reminders.length()){val x=reminders.getJSONObject(i);Text(x.optString("due")+" · "+x.optLong("remaining_xaf")+" FCFA · "+when(x.optString("stage")){"overdue"->t("En retard","Overdue");"due"->t("Échéance aujourd’hui","Due today");else->t("Échéance prochaine","Upcoming")});TextButton(modifier=Modifier.testTag("finance-reminder-"+x.optString("id")),enabled=!x.optBoolean("read"),onClick={val current=gid;call("b2_reminder_read",JSONObject().put("group_id",current).put("cycle_id",x.optString("cycle_id")).put("id",x.optString("id")).put("stage",x.optString("stage"))){if(gid==current)load(current)}}){Text(if(x.optBoolean("read"))t("Lu","Read") else t("Marquer comme lu","Mark read"))}}
 val obligations=data.optJSONArray("obligations")?:JSONArray();var overdueCount=0;for(i in 0 until obligations.length()){val x=obligations.getJSONObject(i);if(x.optBoolean("overdue")){overdueCount++;Text(t("Retard","Overdue")+": "+x.optString("due")+" — "+x.optLong("remaining_xaf")+" FCFA · "+x.optInt("days_late")+" "+t("jour(s) de retard","day(s) overdue"),modifier=Modifier.testTag("cotiz-arrears-"+x.optString("id")))}};if(overdueCount==0)Text(t("Aucun arriéré visible","No visible overdue contribution"))
 Text(t("Trésorerie documentaire","Documentary treasury"),style=MaterialTheme.typography.titleMedium);val summaries=data.optJSONArray("summaries")?:JSONArray();for(i in 0 until summaries.length()){val x=summaries.getJSONObject(i);Text(x.optString("cycle_id"));Text(t("Attendu","Expected")+": "+x.optLong("expected_xaf")+" FCFA · "+t("Déclaré","Declared")+": "+x.optLong("declared_xaf")+" FCFA · "+t("Confirmé","Confirmed")+": "+x.optLong("confirmed_xaf")+" FCFA · "+t("Rapproché","Reconciled")+": "+x.optLong("reconciled_xaf")+" FCFA");Text(t("Tours remis attestés","Recorded remittances")+": "+x.optInt("turns_remitted"))}
 var fromDate by remember(gid){mutableStateOf("")};var throughDate by remember(gid){mutableStateOf("")}
 val validRegisterPeriod=runCatching{val start=java.time.LocalDate.parse(fromDate);val end=java.time.LocalDate.parse(throughDate);fromDate.matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}"))&&throughDate.matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}"))&&!end.isBefore(start)&&java.time.temporal.ChronoUnit.DAYS.between(start,end)<=366}.getOrDefault(false)
 if(fromDate.isNotBlank()&&throughDate.isNotBlank()&&!validRegisterPeriod)Text(t("Période invalide : dates réelles, ordre chronologique et 366 jours maximum","Invalid period: real dates, chronological order and at most 366 days"),color=MaterialTheme.colorScheme.error)
 OutlinedTextField(fromDate,{fromDate=it},label={Text(t("Du (AAAA-MM-JJ)","From (YYYY-MM-DD)"))},modifier=Modifier.testTag("finance-register-from"));OutlinedTextField(throughDate,{throughDate=it},label={Text(t("Au (AAAA-MM-JJ)","Through (YYYY-MM-DD)"))},modifier=Modifier.testTag("finance-register-through"))
 Button(enabled=validRegisterPeriod,onClick={val current=gid;call("b2_receipt_register",JSONObject().put("group_id",current).put("from_date",fromDate).put("through_date",throughDate)){if(gid==current){val reg=it as JSONObject;receipt=reg;picker.launch("COTIZ-registre-"+reg.optString("from_date")+"-"+reg.optString("through_date")+".pdf")}}},modifier=Modifier.testTag("finance-register-download")){Text(t("Registre PDF","PDF register"))}
 val reports=data.optJSONArray("closure_reports")?:JSONArray();for(i in 0 until reports.length()){val x=reports.getJSONObject(i);TextButton(onClick={receipt=JSONObject(x.toString()).put("state","closed");picker.launch("COTIZ-cloture-"+x.optString("cycle_id")+".pdf")}){Text(t("Rapport de clôture PDF","Closure report PDF")+" · "+x.optString("cycle_id"))}}
 val periods=data.optJSONArray("cash_periods")?:JSONArray();for(i in 0 until periods.length()){val x=periods.getJSONObject(i);if(x.optString("state")=="closed")TextButton(onClick={receipt=x;picker.launch("COTIZ-caisse-"+x.optString("id")+".pdf")}){Text(t("Rapport de caisse PDF","Cash report PDF")+" · "+x.optString("through_date"))}}
 val cycles=data.optJSONArray("cycles")?:JSONArray();for(i in 0 until cycles.length()){val c=cycles.getJSONObject(i);Row{RadioButton(cid==c.optString("id"),{cid=c.optString("id");fields.clear()},modifier=Modifier.testTag("finance-cycle-"+c.optString("id")));Text(c.optString("label")+" · "+c.optString("state")+(if(c.isNull("recurrence"))"" else " · "+c.optString("recurrence")+" · "+c.optString("due")))};if(!c.isNull("national_calendar_version"))Text(t("Calendrier national","National calendar")+": "+c.optString("national_calendar_version"));if(c.optBoolean("national_calendar_pending"))Text(t("Date lunaire à confirmer avant ouverture","Lunar date must be confirmed before opening"));if(!c.isNull("decision_policy")){Text(t("Règle publiée","Published rule")+": "+c.optString("decision_policy"));Text(t("Votes","Votes")+": "+c.optInt("vote_count")+"/"+c.optInt("electorate_count")+" · "+t("Mon vote","My vote")+": "+c.optString("own_vote","—"));Text(t("Poids de mon bulletin","My ballot weight")+": "+c.optInt("own_weight")+" · "+t("Poids exprimé / total","Cast / total weight")+": "+c.optLong("cast_vote_weight")+"/"+c.optLong("total_vote_weight"));Text(c.optJSONObject("decision_result")?.toString()?:t("En attente","Pending"))}}
 val drawCycles=data.optJSONArray("cycles")?:JSONArray()
 val drawCycle=(0 until drawCycles.length()).mapNotNull{drawCycles.optJSONObject(it)}.firstOrNull{it.optString("id")==cid&&it.optString("mode")=="random"}
 if(drawCycle!=null)key(cid){MeetingDrawNative(drawCycle,data,en,{a,p->val selected=gid;p.put("group_id",gid).put("cycle_id",cid);call(a,p){if(gid==selected)load(selected)}},{pv->receipt=pv;picker.launch("COTIZ-DRAW-"+pv.optString("publication_id")+".pdf")})}
 val opts=actions.filterKeys{when(it){"b2_statement_import"->data.optBoolean("controller");"b2_restitution_review"->data.optBoolean("controller")&&!data.optBoolean("manager");"b2_goal_withdraw_review"->{val a=data.optJSONArray("cases")?:JSONArray();(0 until a.length()).any{n->a.optJSONObject(n)?.let{x->x.optString("reviewer")==data.optString("actor_id")&&x.optString("kind")=="goal"}==true}};else->data.optBoolean("manager")||data.optBoolean("controller")||(it.startsWith("b2_cash_")&&(data.optJSONArray("cashboxes")?.length()?:0)>0)||it in listOf("b2_cash_delegate_accept","b2_declare","b2_declare_grouped","b2_restitution_request","b2_goal_withdraw_request","b2_goal_withdraw_review","b2_goal_withdraw_cancel","b2_sms_debit","b2_turn_ack","b2_turn_defer_request","b2_decision_vote","b2_decision_vote_individual","b2_turn_incident_report","b2_substitute_request","b2_substitute_decide","b2_proof","b2_contest","b2_case_create","b2_private_document_withdraw","b2_case_committee_appeal","b2_case_committee_publish","b2_case_committee_vote","b2_case_committee_finalize","b2_case_submit","b2_case_review","b2_solidarity_remit","b2_solidarity_ack","b2_solidarity_appeal","b2_solidarity_appeal_review","b2_goal_partner_offer","b2_goal_partner_decide","b2_goal_add_participant","b2_goal_participant_decide","b2_guarantor_release","b2_case_close","b2_schedule_add","b2_guarantor_offer","b2_guarantor_decide","b2_swap_propose","b2_swap_decide","b2_schedule_declare","b2_schedule_review")}}
 opts.keys.forEach{k->val name=financeLabel(financeActionLabels,k,en);Row{RadioButton(act==k,{act=k;fields.clear()},modifier=Modifier.testTag("finance-action-"+k).semantics{contentDescription=name});Text(name)}}
 val allocationRows=(0 until obligations.length()).map{obligations.getJSONObject(it)}.filter{it.optString("cycle_id")==cid&&it.optString("member_id")==data.optString("actor_id")&&it.optLong("amount_xaf")>it.optLong("declared_xaf")}
 if(act=="b2_declare_grouped"){Text(t("Ventiler sur vos obligations","Allocate to your obligations"));allocationRows.forEach{x->val k="allocation:"+x.optString("id");val available=x.optLong("amount_xaf")-x.optLong("declared_xaf");OutlinedTextField(fields[k]?:"",{v->if(v.isEmpty()||v.toLongOrNull()?.let{it in 0..available}==true)fields[k]=v},label={Text(t("Part","Share")+" "+x.optString("part_no")+" / "+available+" FCFA")},modifier=Modifier.testTag("finance-field-"+k))}}
 val groupedRows=allocationRows.mapNotNull{x->val n=fields["allocation:"+x.optString("id")]?.toLongOrNull()?:0L;if(n>0)JSONObject().put("obligation_id",x.optString("id")).put("amount_xaf",n) else null}
 actions[act].orEmpty().filter{act!="b2_declare_grouped"||it !in listOf("allocations","amount_xaf")}.forEach{k->
 if(k=="consent"&&act in listOf("b2_sms_debit","b2_sms_credit"))Row{Checkbox(fields[k]=="yes",{fields[k]=if(it)"yes" else ""},modifier=Modifier.testTag("finance-sms-consent"));Text(t("Je consens à transmettre uniquement le SMS affiché","I consent to submit only the displayed SMS"))}
 else OutlinedTextField(fields[k]?:"",{fields[k]=it;if(k=="sms_text"){fields.remove("capture_source");fields.remove("consent")}},label={Text(financeLabel(financeFieldLabels,k,en))},modifier=Modifier.testTag("finance-field-"+k))
 if(k in listOf("entries","sms_text"))TextButton(enabled=cid.isNotBlank(),onClick={importTarget=Triple(gid,cid,k);fields.remove(k);importPicker.launch(if(k=="entries")arrayOf("application/json","text/csv","text/plain","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") else arrayOf("text/plain"))}){Text(if(k=="entries")t("Choisir un relevé CSV, Excel ou JSON — aperçu serveur","Choose CSV, Excel or JSON — server preview") else t("Importer un SMS texte (facultatif)","Import a text SMS (optional)"))}
 }
 if(act in listOf("b2_sms_debit","b2_sms_credit")&&data.optBoolean("sms_capture_enabled")){
  Row{Checkbox(smsConsent,{smsConsent=it;if(!it){smsChoices=emptyList();smsScope=null;fields.remove("capture_source");fields.remove("sms_text");fields.remove("consent")}});Text(t("Autoriser une lecture ponctuelle des SMS Mobile Money récents","Allow a one-time read of recent Mobile Money SMS"))}
  Button(enabled=smsConsent&&cid.isNotBlank(),onClick={val target=Triple(gid,cid,act);if(ctx.checkSelfPermission(Manifest.permission.READ_SMS)==PackageManager.PERMISSION_GRANTED)selectSms(target)else{smsScope=target;smsPermission.launch(Manifest.permission.READ_SMS)}}){Text(t("Choisir un SMS du téléphone","Choose SMS from phone"))}
  smsChoices.forEach{choice->TextButton(onClick={fields["sms_text"]=choice.body;fields["capture_source"]="device";fields.remove("consent");smsChoices=emptyList();smsConsent=false}){Text(choice.sender+" · "+java.text.DateFormat.getDateTimeInstance().format(java.util.Date(choice.date))+" · "+choice.body.take(120))}}
 }
 Button(enabled=act in opts&&(act=="b2_cycle_create"||cid.isNotBlank())&&(act!="b2_declare_grouped"||groupedRows.size>=2)&&(act !in listOf("b2_sms_debit","b2_sms_credit")||fields["consent"]=="yes")&&actions[act].orEmpty().filter{act!="b2_declare_grouped"||it !in listOf("allocations","amount_xaf")}.all{it in listOf("reviewer","unit_override_xaf","due_override","second_reviewer","category","duration_months","contract_version","source_id","severity","assignee","loan_conditions","loan_cost_xaf","loan_commission_xaf","recovery_terms","recurrence","solidarity_category","goal_access_rule","goal_withdrawal_rule","expiry_days","effect")||(act=="b2_schedule_add"&&it=="member_id")||(act in listOf("b2_case_review","b2_case_committee_vote")&&it=="amount_xaf")||!fields[it].isNullOrBlank()},onClick={val p=JSONObject().put("group_id",gid).put("cycle_id",cid);fields.forEach{(k,v)->if(!k.startsWith("allocation:"))p.put(k,v)};if(act=="b2_declare_grouped"){p.put("allocations",JSONArray(groupedRows));p.put("amount_xaf",groupedRows.sumOf{it.getLong("amount_xaf")})};call(act,p){r->fields.clear();if((r as? JSONObject)?.optString("state")=="queued")pdfMessage=t("Brouillon enregistré, non confirmé. Synchroniser depuis Tontines.","Draft queued, not confirmed. Sync from groups.") else load(gid)}},modifier=Modifier.testTag("finance-submit")){Text(t("Enregistrer","Save"))}
 listOf("obligations","payment_batches","declarations","ledger","reconciliation","turns","turn_swaps","cases","case_schedule","case_events","guarantors","discrepancy_events","evidence","cashboxes","cash_movements","cash_counts","cash_periods","documentary_accounts","goal_partners","conditional_reports","turn_incidents","private_documents","restitutions","cash_responsibility","goal_withdrawals").forEach{k->Text(financeLabel(financeSectionLabels,k,en),style=MaterialTheme.typography.titleMedium);val rows=data.optJSONArray(k)?:JSONArray();for(i in 0 until rows.length()){val x=rows.getJSONObject(i);Text(x.optString("label",x.optString("id"))+" · "+x.optString("state")+" · "+x.optString("amount_xaf")+" FCFA",modifier=Modifier.testTag("finance-row-"+k+"-"+x.optString("id")));Text(x.optString("id"));if(k=="documentary_accounts")Text(t("Débit","Debit")+": "+x.optString("debit")+" · "+t("Crédit","Credit")+": "+x.optString("credit")+" · "+x.optString("entry_date"));if(k=="cash_responsibility")Text(x.optString("previous_member")+" → "+x.optString("next_member")+" · "+x.optString("state"));if(k=="restitutions")Text(t("Restitution documentaire — aucun transfert","Documentary restitution — no transfer")+" · "+x.optString("state"));if(k=="turn_incidents")Text(t("Indisponibilité signalée","Reported unavailability")+" · "+x.optString("category")+" · "+x.optString("state")+" · "+x.optString("reason"));if(k=="goal_partners")Text(x.optString("member_id")+" · "+x.optString("role")+" · "+x.optString("state"));if(k=="conditional_reports"){Text(t("Bilan provisoire, cycle encore ouvert","Provisional report, cycle remains open")+" · "+x.optString("state"));Button(onClick={receipt=x;picker.launch("COTIZ-bilan-conditionnel-"+x.optString("id")+".pdf")}){Text(t("Bilan PDF","PDF report"))}};if(x.has("documented_balance_xaf"))Text(t("Solde documentaire","Documented balance")+": "+x.optLong("documented_balance_xaf")+" FCFA");if(x.has("observed_xaf")&&x.has("expected_xaf"))Text(t("Attendu / constaté","Expected / observed")+": "+x.optLong("expected_xaf")+" / "+x.optLong("observed_xaf"));if(x.has("from_date"))Text(x.optString("from_date")+" → "+x.optString("through_date"));if(x.has("progress_xaf"))Text(t("Progression documentaire","Documentary progress")+": "+x.optLong("progress_xaf")+" / "+x.optLong("amount_xaf")+" FCFA");if(!x.isNull("aid_amount_xaf"))Text(t("Aide décidée","Recorded aid decision")+": "+x.optLong("aid_amount_xaf")+" FCFA");if(k=="cases"&&!x.isNull("committee_policy")){Text(t("Comité documentaire","Documentary committee")+" · "+x.optString("committee_policy")+" · "+t("Votes","Votes")+": "+x.optInt("committee_vote_count"));x.optJSONObject("committee_result")?.let{Text(t("Décision du comité","Committee decision")+": "+it.optString("state"))}};if(k=="cases"&&x.optString("kind")=="solidarity"){Text(t("Catégorie confidentielle","Private category")+": "+x.optString("solidarity_category"));if(!x.isNull("appeal_at")){val resolved=!x.isNull("appeal_resolved_at");val conflict=!resolved&&!x.isNull("appeal_first_amount")&&!x.isNull("appeal_second_amount");Text(if(resolved)t("Recours résolu","Appeal resolved") else if(conflict)t("Désaccord persistant — aucune remise autorisée","Persistent disagreement — no handover allowed") else t("Recours en attente","Appeal pending"),modifier=Modifier.testTag("finance-appeal-"+x.optString("id")));if(conflict)Text(t("Décisions de recours","Appeal decisions")+": "+x.optLong("appeal_first_amount")+" / "+x.optLong("appeal_second_amount")+" FCFA")}};if(x.has("position")){Text(t("Position","Position")+": "+x.optString("position"));if(x.optString("state")=="remitted")Text(if(x.isNull("acknowledged_at"))t("Réception à confirmer","Receipt pending") else t("Réception confirmée","Receipt acknowledged"))};if(!x.isNull("severity"))Text(t("Gravité","Severity")+": "+x.optString("severity")+" · "+t("Responsable","Assignee")+": "+x.optString("assignee"));if(k=="case_schedule"&&x.optBoolean("overdue"))Text(t("Échéance en retard","Overdue instalment")+" · "+x.optLong("remaining_xaf")+" FCFA");if(k=="cases"&&x.optString("kind")=="loan"){Text(t("Conditions proposées (documentaires)","Proposed documentary terms")+": "+x.optString("loan_conditions","—"));Text(t("Coût et commission proposés","Proposed cost and commission")+": "+x.optString("loan_cost_xaf","—")+" / "+x.optString("loan_commission_xaf","—")+" FCFA");Text(t("Recouvrement documentaire","Documentary recovery terms")+": "+x.optString("recovery_terms","—"));Text(t("Aucun crédit activé","No credit activated"))};if(!x.isNull("goal_partner"))Text(t("Participant","Participant")+": "+x.optString("goal_partner")+" · "+x.optString("goal_partner_role")+" · "+x.optString("goal_partner_state"));if(!x.isNull("goal_access_rule"))Text(t("Accès","Access")+": "+x.optString("goal_access_rule"));if(!x.isNull("goal_withdrawal_rule"))Text(t("Retrait documentaire","Documentary withdrawal")+": "+x.optString("goal_withdrawal_rule"));if(!x.isNull("solidarity_category"))Text(t("Catégorie confidentielle","Private category")+": "+x.optString("solidarity_category"));if(!x.isNull("appeal_at"))Text(t("Recours","Appeal")+": "+if(x.isNull("appeal_resolved_at"))t("En attente","Pending") else t("Résolu","Resolved"));if(!x.isNull("calendar_exception_reason"))Text(t("Échéance théorique","Nominal due")+": "+x.optString("nominal_due")+" · "+t("Exception","Exception")+": "+x.optString("calendar_exception_reason"));if(k=="payment_batches")Text(t("Déclaré / confirmé / rapproché","Declared / confirmed / reconciled")+": "+x.optLong("declared_xaf")+" / "+x.optLong("confirmed_xaf")+" / "+x.optLong("reconciled_xaf")+" FCFA · "+t("Expiré","Expired")+": "+x.optLong("expired_xaf")+" · "+t("Rejeté","Rejected")+": "+x.optLong("rejected_xaf")+" · "+t("Contrepassé","Reversed")+": "+x.optLong("reversed_xaf")+" · "+(if(x.optBoolean("fully_reconciled"))t("Lot rapproché","Batch reconciled") else t("Lot non intégralement rapproché","Batch not fully reconciled")));if(k=="declarations"&&(x.optBoolean("sms_debit_received")||x.optBoolean("sms_credit_received")))Text(t("SMS débit / crédit","Debit / credit SMS")+": "+(if(x.optBoolean("sms_debit_received"))"✓" else "—")+" / "+(if(x.optBoolean("sms_credit_received"))"✓" else "—"));if(!x.isNull("expiry_note"))Text(t("Expiration","Expiration")+": "+x.optString("expiry_note")+" · "+x.optString("expired_at"));if(!x.isNull("substitution_state"))Text(t("Substitution","Substitution")+": "+x.optString("substitute_member")+" · "+x.optString("substitution_state"));if(!x.isNull("deferral_state"))Text(t("Report","Deferral")+": "+x.optString("deferral_date")+" · "+when(x.optString("deferral_state")){"pending"->t("En attente","Pending");"approved"->t("Approuvé","Approved");else->t("Refusé","Refused")});if(!x.isNull("contest_note"))Text(t("Contestation","Dispute")+": "+x.optString("contest_note"));if(!x.isNull("contest_resolution_note"))Text(t("Résolution","Resolution")+": "+x.optString("contest_resolution_note"));if(x.has("first_position"))Text(x.optString("first_position")+" ↔ "+x.optString("second_position"));if(k=="cases"&&x.optString("kind") in listOf("goal","loan")&&data.optString("actor_id") in listOf(x.optString("owner"),x.optString("reviewer")))TextButton(onClick={val current=gid;call("b2_case_summary",JSONObject().put("group_id",current).put("id",x.optString("id"))){if(gid==current){receipt=it as JSONObject;picker.launch("COTIZ-dossier-"+x.optString("id")+".pdf")}}}){Text(t("Bilan privé PDF","Private PDF report"))};if(proofEnabled&&((k=="declarations"&&x.optString("state") in listOf("declared","justified"))||k in listOf("cases","turns")))TextButton(onClick={uploadTarget=Triple(gid,x.optString("id"),when(k){"cases"->"case";"turns"->"turn";else->"declaration"});privatePick.launch(arrayOf("image/jpeg","image/png","application/pdf"))}){Text(t("Ajouter une pièce privée","Attach private evidence"))};if(x.has("restituted_xaf"))Text(t("Restitué","Refunded")+": "+x.optLong("restituted_xaf")+" FCFA · "+t("Net imputé à l’obligation","Net applied to obligation")+": "+x.optLong("net_obligation_xaf")+" FCFA");if(x.optLong("released_xaf")>0)Text(t("Engagement réaffecté","Reassigned commitment")+": "+x.optLong("released_xaf")+" FCFA");if(k=="goal_withdrawals")Text(x.optString("policy")+" · "+x.optString("reason")+" · "+x.optString("review_note"));if(k=="private_documents"&&!x.isNull("withdrawn_at"))Text(t("Pièce retirée — historique conservé","Withdrawn evidence — history retained"));if(k=="cases"&&!x.isNull("committee_initial_result"))Text(t("Décision initiale du comité","Initial committee decision")+": "+x.optJSONObject("committee_initial_result"));if(proofEnabled&&k in listOf("evidence","private_documents")&&x.isNull("withdrawn_at"))TextButton(onClick={val current=gid;val q=JSONObject().put("group_id",current).put("id",x.optString("id"));if(k=="private_documents")q.put("kind",if(x.isNull("case_id"))"turn" else "case");call(if(k=="evidence")"b2_evidence_download_json" else "b2_private_document_download",q){v->if(gid==current){val d=v as JSONObject;val bytes=android.util.Base64.decode(d.getString("data"),android.util.Base64.DEFAULT);require(bytes.size==d.getInt("bytes"));privateBytes=bytes;val ext=when(d.optString("mime")){"application/pdf"->"pdf";"image/png"->"png";else->"jpg"};privateSave.launch("COTIZ-piece-"+x.optString("id")+"."+ext)}}}){Text(t("Télécharger la pièce privée","Download private evidence"))};if(k=="declarations")TextButton(onClick={val current=gid;call("b2_receipt",JSONObject().put("group_id",current).put("id",x.optString("id"))){if(gid==current){receipt=it as JSONObject;picker.launch("COTIZ-recu-"+receipt?.optString("id")+".pdf")}}}){Text(t("Reçu PDF","PDF receipt"))}}}
}

@Composable private fun MeetingDrawNative(c:JSONObject,s:JSONObject,en:Boolean,send:(String,JSONObject)->Unit,pdf:(JSONObject)->Unit){
 fun t(f:String,e:String)=if(en)e else f
 val d=c.optJSONObject("draw_record")?:JSONObject();val state=if(d.isNull("state"))"" else d.optString("state","")
 val roster=d.optJSONArray("roster")?:c.optJSONArray("draw_roster")?:JSONArray()
 var eligibility by remember{mutableStateOf("")};var cancelNote by remember{mutableStateOf("")};var method by remember{mutableStateOf("physical")};var date by remember{mutableStateOf("")};var note by remember{mutableStateOf("")};var adopted by remember{mutableStateOf(false)};var rect by remember{mutableStateOf(false)};var contest by remember{mutableStateOf("")}
 val ranks=remember{mutableStateMapOf<Int,String>()};val resolutions=remember{mutableStateMapOf<String,String>()}
 val contests=d.optJSONArray("contests")?:JSONArray();val pending=(0 until contests.length()).any{contests.optJSONObject(it)?.optString("state")=="pending"}
 Text("COTIZ DRAW",style=MaterialTheme.typography.titleMedium);Text(t("La réunion décide, COTIZ conserve.","The meeting decides, COTIZ records."))
 Text(when(state){"official"->t("Officiel — validé en réunion","Official — meeting approved");"recorded"->t("À valider","Awaiting approval");"frozen"->t("Liste figée","Roster frozen");"cancel_requested"->t("Annulation à confirmer","Cancellation awaiting approval");"cancelled"->t("Annulé par la réunion","Cancelled by meeting");else->t("Préparation","Preparation")},modifier=Modifier.testTag("draw-state"))
 for(i in 0 until roster.length()){val x=roster.getJSONObject(i);Text(x.optString("name")+" · "+t("part","share")+" "+x.optInt("part_no"))}
 if(s.optBoolean("manager")&&state.isBlank()){val unassigned=c.optJSONArray("draw_unassigned")?:JSONArray();if(unassigned.length()>0){Text(t("Membres sans part dans ce cycle","Members without shares in this cycle"));for(i in 0 until unassigned.length())Text(unassigned.getJSONObject(i).optString("name"));OutlinedTextField(eligibility,{eligibility=it},modifier=Modifier.testTag("draw-eligibility"),label={Text(t("Motif selon le règlement","Reason under rules"))})};Button(enabled=roster.length()>=2&&(unassigned.length()==0||eligibility.trim().length in 3..500),onClick={send("b2_draw_freeze",JSONObject().put("reason",eligibility))},modifier=Modifier.testTag("draw-freeze")){Text(t("Figer les parts","Freeze shares"))}}
 if(s.optBoolean("manager")&&c.optString("state") in listOf("draft","open")&&state in listOf("recorded","official"))TextButton(onClick={rect=true;method="physical";adopted=false}){Text(t("Rectifier par décision de réunion","Correct by meeting decision"))}
 if(s.optBoolean("manager")&&(state=="frozen"||rect)){
  Row{RadioButton(method=="physical",{method="physical"});Text(t("Tirage physique","Physical draw"))};if(!rect)Row{RadioButton(method=="assisted",{method="assisted"});Text(t("Tirage assisté COTIZ","COTIZ assisted draw"))}
  if(method=="physical")for(i in 0 until roster.length()){val x=roster.getJSONObject(i);OutlinedTextField(value=ranks[i]?:"",onValueChange={ranks[i]=it},modifier=Modifier.testTag("draw-rank-"+i),label={Text(x.optString("name")+" · "+x.optInt("part_no")+" — "+t("Position","Position"))})}
  OutlinedTextField(date,{date=it},modifier=Modifier.testTag("draw-date"),label={Text(t("Date réunion AAAA-MM-JJ","Meeting date YYYY-MM-DD"))});OutlinedTextField(note,{note=it},modifier=Modifier.testTag("draw-note"),label={Text(t("Décision verbale / motif","Verbal decision / reason"))})
  Row{Checkbox(adopted,{adopted=it},modifier=Modifier.testTag("draw-adopt"));Text(t("Résultat physique adopté ou tirage assisté choisi","Physical result adopted or assisted draw chosen"))}
  val order=(0 until roster.length()).sortedBy{ranks[it]?.toIntOrNull()?:0};val valid=order.withIndex().all{(i,v)->ranks[v]?.toIntOrNull()==i+1}
  Button(enabled=adopted&&date.matches(Regex("\\d{4}-\\d{2}-\\d{2}"))&&note.trim().length in 3..500&&(method=="assisted"||valid),onClick={val p=JSONObject().put("draw_method",method).put("meeting_date",date).put("reason",note).put("adopted","yes");if(method=="physical"){val rows=JSONArray();order.forEach{val x=roster.getJSONObject(it);rows.put(JSONObject().put("member_id",x.optString("member_id")).put("part_no",x.optInt("part_no")))};p.put("draw_order",rows)};send(if(rect)"b2_draw_rectify" else "b2_draw_record",p);rect=false},modifier=Modifier.testTag("draw-record")){Text(t("Enregistrer pour validation","Record for approval"))}
 }
 val order=d.optJSONArray("order")?:JSONArray();for(i in 0 until order.length()){val x=order.getJSONObject(i);Text((i+1).toString()+". "+x.optString("name")+" · "+x.optInt("part_no"))}
 if(state=="recorded"&&s.optBoolean("controller")&&!s.optBoolean("manager"))Button(enabled=!pending,onClick={send("b2_draw_approve",JSONObject())},modifier=Modifier.testTag("draw-approve")){Text(t("Confirmer le résultat adopté et publier","Confirm adopted result and publish"))}
 if(s.optBoolean("manager")&&c.optString("state")=="draft"&&state in listOf("frozen","recorded","official")){OutlinedTextField(cancelNote,{cancelNote=it},label={Text(t("Motif de l’annulation décidée en réunion","Meeting cancellation reason"))});Button(enabled=cancelNote.trim().length in 3..500,onClick={send("b2_draw_cancel_request",JSONObject().put("reason",cancelNote))}){Text(t("Enregistrer l’annulation","Record cancellation"))}}
 if(s.optBoolean("controller")&&!s.optBoolean("manager")&&state=="cancel_requested")Button(onClick={send("b2_draw_cancel_confirm",JSONObject())}){Text(t("Confirmer l’annulation adoptée","Confirm adopted cancellation"))}
 if(d.optString("eligibility_note").isNotBlank())Text(d.optString("eligibility_note"));if(d.optString("cancel_reason").isNotBlank())Text(d.optString("cancel_reason"))
 val history=c.optJSONArray("draw_history")?:JSONArray();val previousIds=mutableSetOf<String>();for(i in 0 until history.length()){val previous=history.optJSONObject(i)?.optJSONObject("record")?:continue;if(previous.optString("state")=="official"&&(state!="official"||previous.optString("publication_id")!=d.optString("publication_id"))&&previousIds.add(previous.optString("publication_id")))Button(onClick={pdf(JSONObject(previous.toString()).put("purpose","meeting_draw"))}){Text(t("PV précédent","Previous minutes")+" · "+previous.optString("meeting_date"))}}
 if(state=="official")Button(onClick={pdf(JSONObject(d.toString()).put("purpose","meeting_draw"))},modifier=Modifier.testTag("draw-pv")){Text(t("Télécharger le PV","Download minutes"))}
 if(state in listOf("recorded","official","cancel_requested","cancelled")){OutlinedTextField(contest,{contest=it},modifier=Modifier.testTag("draw-contest-note"),label={Text(t("Contestation","Contest"))});Button(enabled=contest.trim().length in 3..500,onClick={send("b2_draw_contest",JSONObject().put("reason",contest))},modifier=Modifier.testTag("draw-contest")){Text(t("Signaler une erreur","Report an error"))}}
 for(i in 0 until contests.length()){val x=contests.getJSONObject(i);val id=x.optString("id");Text(x.optString("reason")+" — "+x.optString("state"));if(x.optString("state")=="pending"&&s.optBoolean("controller")&&!s.optBoolean("manager")&&x.optString("actor")!=s.optString("actor_id")){OutlinedTextField(resolutions[id]?:"",{resolutions[id]=it},label={Text(t("Décision de réunion","Meeting decision"))});Button(enabled=(resolutions[id]?:"").trim().length in 3..500,onClick={send("b2_draw_resolve",JSONObject().put("id",id).put("reason",resolutions[id]))}){Text(t("Clore la contestation","Resolve contest"))}}}
}
