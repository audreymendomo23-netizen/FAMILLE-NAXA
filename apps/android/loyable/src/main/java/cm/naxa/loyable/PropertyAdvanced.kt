package cm.naxa.loyable

import android.util.Base64
import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/** In-memory form state, separate for each authorized root; no saved-instance-state serialization. */
internal fun livingAdvancedTabs(owner:Boolean,tabIds:Set<Int>?)=(if(owner)(0..8).toList() else listOf(0,1,3,4,6,7,8)).filter{tabIds==null||it in tabIds}
internal class PropertyAdvancedDraft(initialTab:Int){
 val tab=mutableIntStateOf(initialTab)
 val shareHours=mutableIntStateOf(24)
 val level=mutableIntStateOf(1)
 val expenseTarget=mutableStateOf("")
 val proofTarget=mutableStateOf("")
 val reqLease=mutableStateOf("")
 val reqKind=mutableStateOf("renewal")
 val reqDate=mutableStateOf("")
 val reqNote=mutableStateOf("")
 val reqAnswer=mutableStateOf("")
 val calDate=mutableStateOf(java.time.LocalDate.now(java.time.ZoneId.of("Africa/Douala")).toString())
 val calView=mutableStateOf("month")
 val calLease=mutableStateOf("")
 val noticeDate=mutableStateOf("")
 val proposedEnd=mutableStateOf("")
 val calNote=mutableStateOf("")
 val newEnd=mutableStateOf("")
 val refundAmount=mutableStateOf("")
 val refundRef=mutableStateOf("")
 val refundNote=mutableStateOf("")
 val avLease=mutableStateOf("")
 val avAmount=mutableStateOf("")
 val avRef=mutableStateOf("")
 val avId=mutableStateOf("")
 val avDue=mutableStateOf("")
 val avAlloc=mutableStateOf("")
 val rebillId=mutableStateOf("")
 val settleAmount=mutableStateOf("")
 val settleRef=mutableStateOf("")
 val attestId=mutableStateOf("")
 val attestRef=mutableStateOf("")
 val attestStatus=mutableStateOf("sent_reported")
 val tone=mutableStateOf("courteous")
 val renewReminder=mutableStateOf("")
 val lease=mutableStateOf("")
 val due=mutableStateOf("")
 val expense=mutableStateOf("")
 val amount=mutableStateOf("")
 val reference=mutableStateOf("")
 val note=mutableStateOf("")
 val channel=mutableStateOf("cash")
 val month=mutableStateOf(java.time.YearMonth.now(java.time.ZoneId.of("Africa/Douala")).toString())
 val allocations=mutableStateOf(listOf("" to "","" to ""))
 val data=mutableStateOf<JSONObject?>(null)
 val journal=mutableStateOf<JSONObject?>(null)
 val retry=mutableStateOf<Pair<String,String>?>(null)
 val declarationRetry=mutableStateOf<Pair<String,String>?>(null)
 val declarationStatus=mutableIntStateOf(0)
 val shareRetry=mutableStateOf<Triple<String,String,String>?>(null)
}
@Composable internal fun PropertyAdvanced(api:LoyableAuth,s:NativeSession,locale:String,tabIds:Set<Int>?=null,draft:PropertyAdvancedDraft=remember(s.role,tabIds){PropertyAdvancedDraft(livingAdvancedTabs(s.role=="owner",tabIds).firstOrNull()?:0)},autoLoad:Boolean=false){
 val owner=s.role=="owner"
 val t=when(locale){
 "en"->listOf("Advanced rental management","Refresh operations","Private contracts","Rent declarations","Rent allocation","Overdue reminders","Expense rebilling","Cash journal","Lease","Due","Amount FCFA","Channel","Reference","Confirm actual receipt","Upload contract","Download contract","Revoke contract","Declare rent","Confirm declaration","Reject declaration","Decision note","Confirm allocation","Reminder level","Prepare reminder","Approve reminder","Dismiss reminder","Actual expense","Rebilling authorization verified","Record rebilling","Accounting month","Load journal","Export CSV","Operation saved","Request refused or unavailable","No automatic sending","Add allocation","Remove")
 "ff-CM"->listOf("Toppitagol cuuɗi","Hesɗitin golle","Konnguɗi cuuɗiiɗi","Hollirde njoɓdi","Seerndugol njoɓdi","Tintinol njoɓdi ɓooyɗi","Ceede ruttoɗe","Deftere ceede","Konngol","Ñalngu","Ceede FCFA","Feere","Innol","Tabbitin keɓgol ceede","Naatnu konngol","Aawto konngol","Ittu konngol","Hollu njoɓdi","Tabbitin","Sala","Hujja","Tabbitin seerndugol","Tolno tintinol","Heblu tintinol","Jaɓ tintinol","Sala tintinol","Ceede jaltuɗe","Yamiroore tabbitinaama","Danndu","Lewru ceede","Janngu deftere","Aawto CSV","Danndaama","Heɓotaako","Neldataako e hoore mum","Ɓeydu seerndugol","Ittu")
 else->listOf("Gestion locative avancée","Actualiser les opérations","Contrats privés","Déclarations locatives","Ventilation des loyers","Relances des impayés","Refacturation","Journal de trésorerie","Bail","Échéance","Montant FCFA","Canal","Référence","Confirmer l’encaissement réel","Déposer le contrat","Télécharger le contrat","Révoquer le contrat","Déclarer le loyer","Confirmer la déclaration","Rejeter la déclaration","Motif de décision","Confirmer la ventilation","Niveau de relance","Préparer la relance","Approuver la relance","Écarter la relance","Dépense réelle","Autorisation de refacturer vérifiée","Enregistrer la refacturation","Mois comptable","Charger le journal","Exporter CSV","Opération enregistrée","Demande refusée ou indisponible","Aucun envoi automatique","Ajouter une affectation","Retirer")
 }
 val proofCopy=when(locale){"en"->listOf("Attach evidence","Upload evidence","Download evidence","Decision reason");"ff-CM"->listOf("Jokkondir seedamfaagu","Naatnu seedamfaagu","Aawto seedamfaagu","Hujja");else->listOf("Joindre un justificatif","Déposer le justificatif","Télécharger le justificatif","Motif communiqué")}
 val expenseCopy=when(locale){"en"->listOf("Private expense evidence","Attach expense evidence","Upload expense evidence","Download expense evidence");"ff-CM"->listOf("Seedeeji ceede cuuɗiiɗi","Jokkondir seedamfaagu ceede","Naatnu seedamfaagu ceede","Aawto seedamfaagu ceede");else->listOf("Pièces de dépenses privées","Joindre une pièce de dépense","Déposer la pièce de dépense","Télécharger la pièce de dépense")}
 var expenseTarget by draft.expenseTarget;var pendingExpense by remember{mutableStateOf<JSONObject?>(null)}
 var proofTarget by draft.proofTarget;var pendingProof by remember{mutableStateOf<JSONObject?>(null)}
 val cal=when(locale){"en"->listOf("Lease calendar","Calendar date","Monthly view","Daily view","Selected lease","Notice date","Proposed end","Notice or closure reason","Record notice","Confirm actual expiry","Close lease","New end date","Confirm renewal at unchanged rent","Renew lease","Lease start","Lease end","Notice","Lease closed","Lease renewed","No events");"ff-CM"->listOf("Doggol konnguɗi","Ñalngu doggol","Jiytol lewru","Jiytol ñalngu","Konngol suɓaaɗo","Ñalngu tintinol","Timmugol miijaaɗo","Hujja tintinol walla timmugol","Danndu tintinol","Tabbitin timmugol","Udditu konngol","Ñalngu timmugol keso","Tabbitin hesɗitinde njoɓdi waylaaki","Hesɗitin konngol","Fuɗɗoode konngol","Timmugol konngol","Tintinol","Konngol udditaama","Konngol hesɗitinaama","Alaa kewle");else->listOf("Calendrier des baux","Date du calendrier","Vue mensuelle","Vue journalière","Bail concerné","Date du préavis","Fin proposée","Motif du préavis ou de clôture","Consigner le préavis","Confirmer la fin effective","Clôturer le bail","Nouvelle date de fin","Confirmer le renouvellement à loyer inchangé","Renouveler le bail","Début de bail","Fin de bail","Préavis","Bail clôturé","Bail renouvelé","Aucun événement")}
 val reqCopy=when(locale){"en"->listOf("Lease requests","Request type","Renewal","Notice","Termination","Proposed date","Request reason","Submit request","Owner response","Accept request","Reject request","Pending","Accepted","Rejected","The response does not change the lease.");"ff-CM"->listOf("Ɗaɓɓitanɗe konngol","Fannu ɗaɓɓitannde","Hesɗitinde","Tintinol","Udditugol","Ñalngu miijaaɗo","Hujja ɗaɓɓitannde","Neldu ɗaɓɓitannde","Jaabawol jeyɗo","Jaɓ ɗaɓɓitannde","Sala ɗaɓɓitannde","Faddu","Jaɓaama","Salaama","Jaabawol waylataa konngol.");else->listOf("Demandes de bail","Type de demande","Renouvellement","Préavis","Résiliation","Date proposée","Motif de la demande","Envoyer la demande","Réponse du bailleur","Accepter la demande","Refuser la demande","En attente","Acceptée","Refusée","La réponse ne modifie pas le contrat.")}
 var reqLease by draft.reqLease;var reqKind by draft.reqKind;var reqDate by draft.reqDate;var reqNote by draft.reqNote;var reqAnswer by draft.reqAnswer
 var calDate by draft.calDate;var calView by draft.calView;var calLease by draft.calLease;var noticeDate by draft.noticeDate;var proposedEnd by draft.proposedEnd;var calNote by draft.calNote;var newEnd by draft.newEnd;var closeConfirm by remember{mutableStateOf(false)};var renewConfirm by remember{mutableStateOf(false)}
 val avCopy=when(locale){"en"->listOf("Unallocated advances","Advance lease","Advance amount","Advance reference","Confirm actual advance receipt","Record advance","Advance to allocate","Due to settle using advance","Allocation amount","Allocate advance","Advance balance");"ff-CM"->listOf("Njoɓdi yeeso","Konngol njoɓdi yeeso","Ceede yeeso","Innol njoɓdi yeeso","Tabbitin keɓgol","Danndu njoɓdi yeeso","Suɓo njoɓdi","Ñalngu yoɓeteeɗo","Ceede seerndeteeɗe","Seerndu njoɓdi","Ko heddii e njoɓdi yeeso");else->listOf("Avances non affectées","Bail de l’avance","Montant de l’avance","Référence de l’avance","Confirmer la réception de l’avance","Enregistrer l’avance","Avance à affecter","Échéance à solder par avance","Montant de l’affectation","Affecter l’avance","Solde d’avance")}
 val refundCopy=when(locale){"en"->listOf("Refund amount","Refund reference","Refund reason","Confirm actual refund","Record refund","Refunded");"ff-CM"->listOf("Ceede ruttoɗe","Innol ruttagol","Hujja ruttagol","Tabbitin ruttagol","Danndu ruttagol","Ruttaama");else->listOf("Montant remboursé","Référence du remboursement","Motif du remboursement","Confirmer le remboursement effectué","Enregistrer le remboursement","Remboursé")}
 var refundAmount by draft.refundAmount;var refundRef by draft.refundRef;var refundNote by draft.refundNote;var refundConfirmed by remember{mutableStateOf(false)}
 var avLease by draft.avLease;var avAmount by draft.avAmount;var avRef by draft.avRef;var avConfirmed by remember{mutableStateOf(false)};var avId by draft.avId;var avDue by draft.avDue;var avAlloc by draft.avAlloc
 val extra=when(locale){"en"->listOf("Publish to tenant workspace","Mark reminder as read","Published","Read","Settle charge","Charge to settle","Charge balance","Confirm charge settlement");"ff-CM"->listOf("Bayyin e nokkuure hodɗo","Maanto tintinol janngaama","Bayyinaama","Janngaama","Yoɓu ceede","Ceede yoɓeteeɗe","Ko heddii","Tabbitin njoɓdi");else->listOf("Publier dans l’espace locataire","Marquer la relance comme lue","Publiée","Lue","Régler une charge","Charge à régler","Solde de charge","Confirmer le règlement de charge")}
 var rebillId by draft.rebillId;var settleAmount by draft.settleAmount;var settleRef by draft.settleRef;var settleConfirmed by remember{mutableStateOf(false)}
 val scope=rememberCoroutineScope();val ctx=LocalContext.current
 val availableTabs=livingAdvancedTabs(owner,tabIds)
 var data by draft.data;var journal by draft.journal;var tab by draft.tab;var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 val rm=when(locale){"en"->listOf("Reminder tone","Courteous","Neutral","Firm","Prepare external sharing","Copy approved message","Open WhatsApp","Verify recipient and send yourself. LOYABLE does not confirm delivery.","Draft formal notice for review before sending","Renewal reminder date","Save reminder","Renewal reminder","Renewal reminders to handle");"ff-CM"->listOf("Nol yumtugol","Moƴƴere","Hakkunde","Semmbe","Heblun lollingol yaasi","Nattin ɓatakuru jaɓaangu","Uddit WhatsApp","Ƴeewto jaɓoowo, neldu hoore maa. LOYABLE tabbitinaaki neldol.","Ɓatakuru tintinol ƴeewtotooɗu","Ñalngu tintinol hesɗitinde","Danndu tintinol","Tintinol hesɗitinde","Tintine hesɗitinde");else->listOf("Ton de la relance","Courtois","Neutre","Ferme","Préparer le partage externe","Copier le message validé","Ouvrir WhatsApp","Vérifier le destinataire et envoyer vous-même. Aucun envoi confirmé par LOYABLE.","Projet de mise en demeure à vérifier avant envoi","Date du rappel de renouvellement","Enregistrer le rappel","Rappel de renouvellement","Rappels de renouvellement à traiter")}
 val ext=when(locale){"en"->listOf("Create temporary accounting link","Hours","I confirm sharing this snapshot with my accountant","Copy private link","Revoke link","Revoked","Accounting links","Manually attest WhatsApp status","Sent reported","Received reported","Evidence reference or detail","I confirm this manual statement","Save attestation","Landlord statement — not verified by WhatsApp");"ff-CM"->listOf("Sos jokkol ceede sahaa","Waktuuji","Mi jaɓii lollingol jaŋtol ceede","Nattin jokkol cuuɗiiɗo","Momtu jokkol","Momtaama","Jokke ceede","Tabbitin neldol WhatsApp e juuɗe","Neldol innaangol","Keɓgol innaangol","Seedamfaagu","Mi tabbitinii seedamfaagu","Danndu seedamfaagu","Seedamfaagu jom suudu — WhatsApp ƴeewtaaki");else->listOf("Créer un lien comptable temporaire","Durée en heures","Je confirme le partage de cet instantané avec mon comptable","Copier le lien privé","Révoquer le lien","Révoqué","Liens comptables","Attester manuellement le statut WhatsApp","Envoi déclaré","Réception déclarée","Référence ou détail de la preuve","Je confirme cette déclaration manuelle","Enregistrer l’attestation","Déclaration du bailleur — non vérifiée par WhatsApp")}
 var shareHours by draft.shareHours;var shareConfirm by remember{mutableStateOf(false)};var shareLink by remember{mutableStateOf("")};var shareRetry by draft.shareRetry
 var attestId by draft.attestId;var attestRef by draft.attestRef;var attestStatus by draft.attestStatus;var attestConfirm by remember{mutableStateOf(false)}
 val mailCopy=when(locale){"en"->listOf("Due date and email notifications","Email accepted by sending service","Email pending connection or sending","Email address missing","Request manual email","Confirm email request?","Payment receipt","Rent due");"ff-CM"->listOf("Tintine njoɓdi e iimeel","Iimeel jaɓaama","Iimeel ina sabbii","Iimeel alaa","Heblun iimeel","Tabbitin ɗaɓɓitannde iimeel?","Ɗerewol joɓdi","Njoɓdi suudu");else->listOf("Notifications des échéances et emails","Email accepté par le service d’envoi","Email en attente de raccordement ou d’envoi","Adresse email manquante","Préparer un envoi email manuel","Confirmer la demande d’envoi email ?","Reçu de paiement","Échéance de loyer")}
 var mailConfirmId by remember{mutableStateOf("")}
 val waCopy=when(locale){"en"->listOf("Reminder recipient","Missing or unrecognized WhatsApp number. Enter the tenant’s phone in international format (+country code...) or Cameroonian local format.","Open WhatsApp conversation");"ff-CM"->listOf("Jaɓoowo tintinol","Tonngo WhatsApp alaa walla anndaaka. Winndu tonngo jooɗiiɗo e mbaydi leydi (+...) walla Kamerun.","Uddit haala WhatsApp");else->listOf("Destinataire de la relance","Numéro WhatsApp absent ou non reconnu. Renseignez le téléphone du locataire dans sa fiche, au format international (+indicatif...) ou au format local camerounais.","Ouvrir la conversation WhatsApp")}
 var tone by draft.tone;var renewReminder by draft.renewReminder;var preparedReminder by remember{mutableStateOf<JSONObject?>(null)}

 var lease by draft.lease;var due by draft.due;var expense by draft.expense;var amount by draft.amount;var reference by draft.reference;var note by draft.note;var channel by draft.channel;var confirmed by remember{mutableStateOf(false)};var level by draft.level;var month by draft.month
 var allocations by draft.allocations
 var retry by draft.retry
 var pendingDocument by remember{mutableStateOf<JSONObject?>(null)}
 fun rows(key:String):List<JSONObject>{val arr=data?.optJSONArray(key)?:return emptyList();return (0 until arr.length()).map{arr.getJSONObject(it)}}
 fun money(v:String)=v.toLongOrNull()?.let{it in 1L..1000000000L}==true
 fun json(vararg pairs:Pair<String,Any>)=JSONObject().apply{pairs.forEach{put(it.first,it.second)}}
 var declarationRetry by draft.declarationRetry
 var declarationStatus by draft.declarationStatus
 fun submitRentDeclaration(input:JSONObject){
  if(busy||owner)return
  val key=input.toString()
  val id=declarationRetry?.takeIf{it.first==key}?.second?:UUID.randomUUID().toString()
  declarationRetry=key to id;declarationStatus=0;busy=true;msg=""
  scope.launch(Dispatchers.Main.immediate){
   try{
    val ack=withContext(Dispatchers.IO){api.property(s,"declare_rent",JSONObject(key).put("event_id",id))}
    require(ack.getString("id")==id)
    declarationRetry=null;amount="";reference="";declarationStatus=1
    try{data=withContext(Dispatchers.IO){api.property(s,"bulk_list")}}
    catch(e:CancellationException){throw e}
    catch(_:Exception){declarationStatus=2}
   }catch(e:CancellationException){throw e}
   catch(e:AuthFailure){declarationStatus=if(e.status in 400..499&&e.status !in setOf(408,429))4 else 3}
   catch(_:Exception){declarationStatus=3}
   finally{busy=false}
  }
 }
 fun run(op:String,input:JSONObject=JSONObject(),mutate:Boolean=true){if(busy)return;busy=true;msg="";preparedReminder=null;scope.launch(Dispatchers.Main.immediate){try{
 if(op=="create_journal_share"){val key=input.getString("month")+":"+input.getInt("hours");val pending=shareRetry?.takeIf{it.first==key}?:Triple(key,UUID.randomUUID().toString(),ByteArray(32).also{java.security.SecureRandom().nextBytes(it)}.joinToString(""){ "%02x".format(it.toInt() and 255) });shareRetry=pending;withContext(Dispatchers.IO){api.property(s,op,JSONObject(input.toString()).put("event_id",pending.second).put("token",pending.third))};shareLink="https://loyable.naxa.cm/#journal="+pending.third;shareRetry=null;shareConfirm=false;data=withContext(Dispatchers.IO){api.property(s,"bulk_list")}}
 else if(op=="prepare_reminder_share")preparedReminder=withContext(Dispatchers.IO){api.property(s,op,input)}
 else if(op=="bulk_list"){data=withContext(Dispatchers.IO){api.property(s,op,input)};if(declarationStatus==2)declarationStatus=1}
 else if(op=="accounting_journal")journal=withContext(Dispatchers.IO){api.property(s,op,input)}
 else if(op=="expense_proof_get")pendingExpense=withContext(Dispatchers.IO){api.property(s,op,input)}
 else if(op=="proof_get")pendingProof=withContext(Dispatchers.IO){api.property(s,op,input)}
 else if(op=="contract_get")pendingDocument=withContext(Dispatchers.IO){api.property(s,op,input)}
 else{
 val key=op+input.toString();val id=retry?.takeIf{it.first==key}?.second?:UUID.randomUUID().toString();retry=key to id
 val payload=JSONObject(input.toString()).put(when(op){"contract_put"->"contract_id";"proof_put","expense_proof_put"->"proof_id";else->"event_id"},id)
 withContext(Dispatchers.IO){api.property(s,op,payload)}
 retry=null;if(op=="revoke_journal_share")shareLink="";if(op=="attest_external_reminder"){attestId="";attestRef="";attestConfirm=false};data=withContext(Dispatchers.IO){api.property(s,"bulk_list")};confirmed=false;settleConfirmed=false;avConfirmed=false;refundConfirmed=false;closeConfirm=false;renewConfirm=false;msg=t[32]
 }
 }catch(e:CancellationException){throw e}catch(_:Exception){msg=t[33]}finally{busy=false}}}
 val upload=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->if(uri!=null&&owner&&lease.isNotEmpty()&&!busy){busy=true;scope.launch(Dispatchers.Main.immediate){try{
 val selectedLease=lease;val pair=withContext(Dispatchers.IO){val mime=ctx.contentResolver.getType(uri)?:error("mime");require(mime in setOf("application/pdf","image/png","image/jpeg"));val bytes=requireNotNull(ctx.contentResolver.openInputStream(uri)).use{stream->val out=java.io.ByteArrayOutputStream();val buffer=ByteArray(8192);while(true){val n=stream.read(buffer);if(n<0)break;require(out.size()+n<=2097152);out.write(buffer,0,n)};out.toByteArray()};require(bytes.isNotEmpty());mime to Base64.encodeToString(bytes,Base64.NO_WRAP)}
 busy=false;run("contract_put",json("lease_id" to selectedLease,"mime" to pair.first,"content" to pair.second))
 }catch(e:CancellationException){busy=false;throw e}catch(_:Exception){busy=false;msg=t[33]}}}}
 val uploadExpense=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->if(uri!=null&&owner&&expenseTarget.isNotEmpty()&&!busy){busy=true;scope.launch(Dispatchers.Main.immediate){try{
 val selectedExpense=expenseTarget;val pair=withContext(Dispatchers.IO){val mime=ctx.contentResolver.getType(uri)?:error("mime");require(mime in setOf("application/pdf","image/png","image/jpeg"));val bytes=requireNotNull(ctx.contentResolver.openInputStream(uri)).use{stream->val out=java.io.ByteArrayOutputStream();val buffer=ByteArray(8192);while(true){val n=stream.read(buffer);if(n<0)break;require(out.size()+n<=2097152);out.write(buffer,0,n)};out.toByteArray()};require(bytes.isNotEmpty());mime to Base64.encodeToString(bytes,Base64.NO_WRAP)}
 busy=false;run("expense_proof_put",json("expense_id" to selectedExpense,"mime" to pair.first,"content" to pair.second))
 }catch(e:CancellationException){busy=false;throw e}catch(_:Exception){busy=false;msg=t[33]}}}}
 val uploadProof=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->if(uri!=null&&!owner&&proofTarget.isNotEmpty()&&!busy){busy=true;scope.launch(Dispatchers.Main.immediate){try{
 val selectedDeclaration=proofTarget;val pair=withContext(Dispatchers.IO){val mime=ctx.contentResolver.getType(uri)?:error("mime");require(mime in setOf("application/pdf","image/png","image/jpeg"));val bytes=requireNotNull(ctx.contentResolver.openInputStream(uri)).use{stream->val out=java.io.ByteArrayOutputStream();val buffer=ByteArray(8192);while(true){val n=stream.read(buffer);if(n<0)break;require(out.size()+n<=2097152);out.write(buffer,0,n)};out.toByteArray()};require(bytes.isNotEmpty());mime to Base64.encodeToString(bytes,Base64.NO_WRAP)}
 busy=false;run("proof_put",json("declaration_id" to selectedDeclaration,"mime" to pair.first,"content" to pair.second))
 }catch(e:CancellationException){busy=false;throw e}catch(_:Exception){busy=false;msg=t[33]}}}}
 fun csv(v:Any?):String{val text=v?.toString()?:"";val safe=if(v !is Number&&text.firstOrNull() in listOf('=','+','@','-'))"'"+text else text;return "\""+safe.replace("\"","\"\"")+"\""}
 var exportBytes by remember{mutableStateOf<ByteArray?>(null)}
 val save=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")){uri->val bytes=exportBytes;exportBytes=null;if(uri!=null&&bytes!=null&&!busy){busy=true;scope.launch(Dispatchers.Main.immediate){try{withContext(Dispatchers.IO){requireNotNull(ctx.contentResolver.openOutputStream(uri)).use{it.write(bytes)}};msg=t[32]}catch(e:CancellationException){throw e}catch(_:Exception){msg=t[33]}finally{busy=false}}}}
 @Composable fun choices(label:String,items:List<JSONObject>,selected:String,set:(String)->Unit,display:(JSONObject)->String,tag:String=label){Text(label,style=MaterialTheme.typography.titleMedium);items.forEach{r->val id=r.getString("id");LivingChoice(display(r),selected==id,!busy,{set(id)},Modifier.fillMaxWidth().testTag("advanced-choice-"+tag+"-"+id))}}
 @Composable fun field(label:String,tag:String,v:String,set:(String)->Unit){OutlinedTextField(v,set,label={Text(label)},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag(tag))}
 @Composable fun check(label:String){Row{Checkbox(confirmed,{confirmed=it},enabled=!busy,modifier=Modifier.testTag("advanced-confirm"));Text(label)}}
 @Composable fun channels(){Text(t[11]);listOf("cash","mtn_momo","orange_money").forEach{x->Row{RadioButton(channel==x,{channel=x},enabled=!busy);Text(x)}}}
 val leases=rows("leases");val dues=rows("dues").filter{it.getLong("balance")>0}
 fun leaseName(r:JSONObject)=r.getString("unit")+" — "+r.getString("starts_on")
 fun dueName(r:JSONObject)=r.getString("due_on")+" — "+r.getLong("balance")+" FCFA"
 LaunchedEffect(autoLoad,draft,s){
  if(autoLoad&&data==null&&!busy)run("bulk_list",mutate=false)
 }
 val primaryDeclaration=!owner && autoLoad && tab==1
 @Composable fun refreshAction(){
  if(autoLoad&&data==null&&busy){
   LinearProgressIndicator(Modifier.fillMaxWidth().testTag("rent-declaration-loading"))
  }else if(data==null)Button(enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("advanced-refresh"),onClick={run("bulk_list")}){Text(t[1])}
  else if(primaryDeclaration)TextButton(enabled=!busy,modifier=Modifier.heightIn(min=48.dp).testTag("advanced-refresh"),onClick={run("bulk_list")}){Text(t[1])}
  else OutlinedButton(enabled=!busy,modifier=Modifier.testTag("advanced-refresh"),onClick={run("bulk_list")}){Text(t[1])}
 }
 if(!autoLoad)LivingSectionTitle(t[0])
 if(!primaryDeclaration || data==null)refreshAction()
 if(data!=null){
  fun label(i:Int)=when(i){6->avCopy[0];7->cal[0];8->reqCopy[0];else->t[2+i]}
  fun open(i:Int){
   tab=i;msg=""
   if(i<=5){lease="";due="";expense="";amount="";reference="";note="";confirmed=false;pendingDocument=null;preparedReminder=null}
  }
  @Composable fun destinations(){
  BoxWithConstraints(Modifier.fillMaxWidth().testTag("living-finance-advanced-destinations")){
   val columns=if(maxWidth>=300.dp&&androidx.compose.ui.platform.LocalDensity.current.fontScale<=1.3f)2 else 1
   Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
    availableTabs.chunked(columns).forEach{group->
     Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
      group.forEach{i->LivingChoice(label(i),tab==i,!busy,{open(i)},Modifier.weight(1f).testTag("advanced-tab-"+i))}
      repeat(columns-group.size){Spacer(Modifier.weight(1f))}
     }
    }
   }
  }
  }
  if(!primaryDeclaration)destinations()
 when(tab){
 0->{if(owner){choices(t[8],leases,lease,{lease=it},::leaseName);Button(enabled=!busy&&lease.isNotEmpty(),onClick={upload.launch(arrayOf("application/pdf","image/png","image/jpeg"))}){Text(t[14])}}
 val contracts=rows("contracts")
 if(contracts.isEmpty())Text(when(locale){
  "en"->"No private contracts."
  "ff-CM"->"Alaa konnguɗi cuuɗiiɗi."
  else->"Aucun contrat privé."
 },style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
 contracts.forEach{r->
  val id=r.getString("id")
  val kind=when(r.getString("mime")){"application/pdf"->"PDF";"image/png"->"PNG";"image/jpeg"->"JPEG";else->t[2]}
  key(id){
   RentDeclarationSection(kind,Modifier.testTag("rental-contract-card-"+id)){
    Text(r.getString("created_at").take(10),style=MaterialTheme.typography.bodyMedium)
    if(r.optBoolean("revoked"))Text(ext[5],style=MaterialTheme.typography.labelLarge)
    if(!r.optBoolean("revoked")){Button(enabled=!busy,onClick={run("contract_get",json("contract_id" to r.getString("id")),false)}){Text(t[15])};if(owner)OutlinedButton(enabled=!busy,onClick={run("contract_revoke",json("contract_id" to r.getString("id")))}){Text(t[16])}}
   }
  }
 }
 pendingDocument?.let{r->Button(enabled=!busy,onClick={exportBytes=Base64.decode(r.getString("content"),Base64.DEFAULT);val ext=when(r.getString("mime")){"application/pdf"->"pdf";"image/png"->"png";else->"jpg"};save.launch("LOYABLE_Contrat_"+r.getString("id")+"."+ext);pendingDocument=null}){Text(t[15]+" — "+r.getString("mime"))}}
 }
 1->{
   if(!owner&&declarationStatus!=0){
    val labels=when(locale){
     "en"->listOf("Declaration recorded; payment not confirmed.","Declaration recorded; payment not confirmed. Refresh to see it in the list.","Could not verify submission. Retry using the same details.","The declaration was refused. Check your details and access.")
     "ar"->listOf("تم تسجيل التصريح دون تأكيد الدفع.","تم تسجيل التصريح دون تأكيد الدفع. حدّث القائمة لعرضه.","تعذّر التحقق من الإرسال. حاول مجددًا بالبيانات نفسها.","رُفض التصريح. تحقّق من بياناتك وصلاحياتك.")
     else->listOf("Déclaration enregistrée. Paiement non confirmé.","Déclaration enregistrée. Paiement non confirmé. Actualise pour la voir dans la liste.","Envoi non vérifié. Réessaie avec les mêmes informations.","Déclaration refusée. Vérifie les informations et ton accès.")
    }
    val failure=declarationStatus>=3
    Surface(Modifier.fillMaxWidth().testTag("rent-declaration-send-status").semantics{liveRegion=LiveRegionMode.Polite},
     shape=MaterialTheme.shapes.medium,color=if(failure)MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.secondaryContainer,
     contentColor=if(failure)MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.colorScheme.onSecondaryContainer){
     Column(Modifier.padding(horizontal=12.dp,vertical=8.dp)){
      Text(labels[declarationStatus-1],style=MaterialTheme.typography.bodyMedium)
      if(declarationStatus==2)TextButton(enabled=!busy,onClick={run("bulk_list",mutate=false)},modifier=Modifier.heightIn(min=48.dp).testTag("rent-declaration-refresh-after-send")){Text(t[1])}
     }
    }
   }
   if(!owner){
    if(dues.isEmpty()){
     Surface(Modifier.fillMaxWidth().testTag("rent-declaration-empty"),shape=MaterialTheme.shapes.large,
      color=MaterialTheme.colorScheme.secondaryContainer,contentColor=MaterialTheme.colorScheme.onSecondaryContainer){
      Column(Modifier.padding(horizontal=16.dp,vertical=12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
       Text(when(locale){
        "en"->"Nothing due"
        "ff-CM"->"Alaa njoɓdi heddiiɗi"
        else->"Rien à régler"
       },style=MaterialTheme.typography.titleLarge)
       if(rows("declarations").isNotEmpty())Text(when(locale){
        "en"->"Your declarations are listed below."
        "ff-CM"->"Aɗa waawi yiytude hollirde njoɓdi les ɗoo."
        else->"Retrouve tes déclarations ci-dessous."
       },style=MaterialTheme.typography.bodyMedium)
      }
     }
    }else{
     Surface(Modifier.fillMaxWidth().testTag("rent-declaration-form"),shape=MaterialTheme.shapes.large,
      color=MaterialTheme.colorScheme.surface, border=androidx.compose.foundation.BorderStroke(1.dp,MaterialTheme.colorScheme.outlineVariant)){
      Column(Modifier.padding(horizontal=14.dp,vertical=12.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
       var showDues by remember{mutableStateOf(false)}
       val chronologicalDues=dues.sortedBy{it.getString("due_on")}
       val selectedDue=chronologicalDues.firstOrNull{it.getString("id")==due} ?: chronologicalDues.singleOrNull()
       selectedDue?.let{instalment->
        val balanceLabel=when(locale){"en"->"Outstanding";"ar"->"المبلغ المتبقي";"ff-CM"->"Ko heddii";else->"Reste à régler"}
        Surface(Modifier.fillMaxWidth().testTag("rent-declaration-balance"),shape=MaterialTheme.shapes.medium,
         color=MaterialTheme.colorScheme.primaryContainer,contentColor=MaterialTheme.colorScheme.onPrimaryContainer){
         Column(Modifier.padding(horizontal=12.dp,vertical=8.dp)){
          Text(balanceLabel,style=MaterialTheme.typography.labelMedium)
          Text(loyableHomeMoney(instalment.getLong("balance"),locale),style=MaterialTheme.typography.titleLarge.copy(fontFeatureSettings="tnum"))
         }
        }
       }
       Box{
        OutlinedButton(onClick={showDues=true},enabled=!busy,
         modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("rent-declaration-due-picker")){
         Text(selectedDue?.let{t[9]+" : "+it.getString("due_on")} ?: t[9])
        }
        DropdownMenu(expanded=showDues,onDismissRequest={showDues=false},modifier=Modifier.heightIn(max=320.dp)){
         chronologicalDues.forEach{installment->
          val id=installment.getString("id")
          DropdownMenuItem(text={Text(dueName(installment))},enabled=!busy,
           onClick={due=id;showDues=false},modifier=Modifier.testTag("advanced-choice-"+t[9]+"-"+id))
         }
        }
       }
       val labels=when(locale){
        "en"->listOf("Cash","MTN MoMo","Orange Money")
        "ff-CM"->listOf("Ceede e junngo","MTN MoMo","Orange Money")
        else->listOf("Espèces","MTN MoMo","Orange Money")
       }
       val channels=listOf("cash","mtn_momo","orange_money")
       var showChannels by remember{mutableStateOf(false)}
       @Composable fun amountField(modifier:Modifier){
        OutlinedTextField(amount,{amount=it},label={Text(t[10])},singleLine=true,
         keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number),enabled=!busy,
         modifier=modifier.testTag("advanced-amount"))
       }
       @Composable fun channelField(modifier:Modifier,compact:Boolean){
        val label=labels[channels.indexOf(channel).coerceAtLeast(0)]
        Box(modifier){
         OutlinedButton(onClick={showChannels=true},enabled=!busy,contentPadding=PaddingValues(horizontal=12.dp,vertical=8.dp),
          modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("rent-declaration-channel")){
          Column(horizontalAlignment=androidx.compose.ui.Alignment.CenterHorizontally){
           if(compact)Text(t[11],style=MaterialTheme.typography.labelSmall)
           Text(if(compact)label else t[11]+" : "+label)
          }
         }
         DropdownMenu(expanded=showChannels,onDismissRequest={showChannels=false}){
          channels.forEachIndexed{i,value->
           DropdownMenuItem(text={Text(labels[i])},onClick={channel=value;showChannels=false},enabled=!busy)
          }
         }
        }
       }
       BoxWithConstraints(Modifier.fillMaxWidth()){
        if(maxWidth>=320.dp&&androidx.compose.ui.platform.LocalDensity.current.fontScale<=1.15f){
         Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp),
          verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){
          amountField(Modifier.weight(1f))
          channelField(Modifier.weight(1f),true)
         }
        }else Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
         amountField(Modifier.fillMaxWidth())
         channelField(Modifier.fillMaxWidth(),false)
        }
       }
       OutlinedTextField(reference,{reference=it},label={Text(t[12])},singleLine=true,
        enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("advanced-ref"))
       Button(modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("rent-declaration-submit"),
        enabled=!busy&&selectedDue!=null&&money(amount)&&reference.isNotBlank(),
        onClick={
         selectedDue?.getString("id")?.let{dueId->
          submitRentDeclaration(json("due_id" to dueId,"amount" to amount.toLong(),"channel" to channel,"reference" to reference.trim()))
         }
        }){Text(t[17])}
       if(locale=="fr"||locale=="en")Text(
        if(locale=="en")"A declaration is not a payment confirmation." else "Déclarer un paiement ne le confirme pas.",
        style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
      }
     }
    }
   }else{
    RentDeclarationSection(t[3],Modifier.testTag("rent-declaration-review")){field(t[20],"advanced-note",note){note=it};check(t[13])}
   }
   if(primaryDeclaration){
    var moreActions by remember{mutableStateOf(false)}
    TextButton(onClick={moreActions=!moreActions},modifier=Modifier.heightIn(min=48.dp)){
     Text(when(locale){"en"->"Other rent actions";"ff-CM"->"Golle njoɓdi goɗɗe";else->"Autres démarches"})
    }
    androidx.compose.animation.AnimatedVisibility(moreActions){
     Column{destinations();refreshAction()}
    }
   }
   val declarations=rows("declarations")
   if(primaryDeclaration&&declarations.isNotEmpty())LivingSectionTitle(when(locale){
    "en"->"Declaration history";"ar"->"سجل التصريحات";"ff-CM"->"Aslol hollirde njoɓdi";else->"Historique des déclarations"
   },compact=true)
   if(declarations.isEmpty() && (!primaryDeclaration || dues.isNotEmpty())) Text(when(locale){
    "en"->"No payment declarations."
    "ff-CM"->"Alaa hollirde njoɓdi."
    else->"Aucune déclaration de paiement."
   },style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
   declarations.forEach{r->
    val id=r.getString("id")
    val state=r.getString("state")
    val userStatus=when(state){
     "pending"->reqCopy[11]
     "confirmed"->when(locale){"en"->"Confirmed";"ff-CM"->"Tabbitaama";else->"Confirmée"}
     "rejected"->reqCopy[13]
     else->"•"
    }
    key(id){
     RentDeclarationSection(r.getString("reference"),Modifier.testTag("rent-declaration-card-"+id)){
      Text(r.getLong("amount").toString()+" FCFA",style=MaterialTheme.typography.titleLarge)
      Text(userStatus,modifier=Modifier.testTag("rent-declaration-status-"+id),
       color=if(state=="rejected")MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
       style=MaterialTheme.typography.labelLarge)
      if(!r.isNull("decision_note"))Text(proofCopy[3]+" : "+r.getString("decision_note"));if(!r.isNull("proof_id"))Button(enabled=!busy,onClick={run("proof_get",json("declaration_id" to r.getString("id"),"proof_id" to r.getString("proof_id")),false)}){Text(proofCopy[2])};if(!owner&&r.getString("state")=="pending"&&r.isNull("proof_id"))Button(enabled=!busy,onClick={proofTarget=r.getString("id");uploadProof.launch(arrayOf("application/pdf","image/png","image/jpeg"))}){Text(proofCopy[0])};if(owner&&r.getString("state")=="pending"){Button(enabled=!busy&&confirmed&&note.trim().length>=10,onClick={run("decide_declaration",json("declaration_id" to r.getString("id"),"decision" to "confirmed","confirmed" to true,"note" to note.trim()))}){Text(t[18])};OutlinedButton(enabled=!busy&&note.trim().length>=10,onClick={run("decide_declaration",json("declaration_id" to r.getString("id"),"decision" to "rejected","note" to note.trim()))}){Text(t[19])}}
     }
    }
   }
 }
 2->{choices(t[8],leases,lease,{lease=it;allocations=listOf("" to "","" to "")},::leaseName);channels();field(t[12],"advanced-ref",reference){reference=it};val eligible=dues.filter{it.getString("lease_id")==lease}
 allocations.forEachIndexed{i,p->choices(t[9]+" "+(i+1),eligible,p.first,{id->allocations=allocations.mapIndexed{j,x->if(j==i)id to x.second else x}},::dueName);field(t[10]+" "+(i+1),"advanced-allocation-"+i,p.second){v->allocations=allocations.mapIndexed{j,x->if(j==i)x.first to v else x}};if(allocations.size>2)OutlinedButton(enabled=!busy,onClick={allocations=allocations.filterIndexed{j,_->j!=i}}){Text(t[36])}}
 OutlinedButton(enabled=!busy&&allocations.size<24,onClick={allocations=allocations+("" to "")}){Text(t[35])};check(t[13]);val valid=allocations.all{p->p.first.isNotEmpty()&&money(p.second)&&(p.second.toLongOrNull()?:Long.MAX_VALUE)<=(eligible.find{it.getString("id")==p.first}?.getLong("balance")?:0L)}&&allocations.map{it.first}.distinct().size==allocations.size
 Button(enabled=!busy&&lease.isNotEmpty()&&reference.isNotBlank()&&confirmed&&valid,onClick={run("confirm_batch",json("lease_id" to lease,"channel" to channel,"reference" to reference.trim(),"confirmed" to true,"amount" to allocations.sumOf{it.second.toLong()},"allocations" to JSONArray(allocations.map{json("due_id" to it.first,"amount" to it.second.toLong())})))}){Text(t[21])}
 rows("batches").forEach{Text(it.getString("reference")+" — "+it.getLong("amount")+" FCFA")}
 }
 6->{if(owner){choices(avCopy[1],leases,avLease,{avLease=it},::leaseName,"advance-lease");field(avCopy[2],"advance-amount",avAmount){avAmount=it};channels();field(avCopy[3],"advance-ref",avRef){avRef=it};Row{Checkbox(avConfirmed,{avConfirmed=it},enabled=!busy,modifier=Modifier.testTag("advance-confirm"));Text(avCopy[4])};Button(enabled=!busy&&avLease.isNotEmpty()&&money(avAmount)&&avRef.isNotBlank()&&avConfirmed,onClick={run("receive_advance",json("lease_id" to avLease,"amount" to avAmount.toLong(),"channel" to channel,"reference" to avRef.trim(),"confirmed" to true))}){Text(avCopy[5])}}
 val advances=rows("advances");advances.forEach{r->Text(r.getString("reference")+" — "+r.getLong("amount")+" FCFA");Text(avCopy[10]+" : "+r.getLong("balance")+" FCFA");Text(refundCopy[5]+" : "+r.optLong("refunded")+" FCFA")}
 if(owner){val av=advances.find{it.getString("id")==avId};val eligible=dues.filter{it.getString("lease_id")==av?.getString("lease_id")};choices(avCopy[6],advances.filter{it.getLong("balance")>0},avId,{avId=it;avDue=""},{it.getString("reference")+" — "+it.getLong("balance")+" FCFA"},"advance");choices(avCopy[7],eligible,avDue,{avDue=it},::dueName,"advance-due");field(avCopy[8],"advance-allocate-amount",avAlloc){avAlloc=it};Button(enabled=!busy&&avId.isNotEmpty()&&avDue.isNotEmpty()&&money(avAlloc)&&(avAlloc.toLongOrNull()?:Long.MAX_VALUE)<=minOf(av?.getLong("balance")?:0L,eligible.find{it.getString("id")==avDue}?.getLong("balance")?:0L),onClick={run("allocate_advance",json("advance_id" to avId,"due_id" to avDue,"amount" to avAlloc.toLong()))}){Text(avCopy[9])};field(refundCopy[0],"advance-refund-amount",refundAmount){refundAmount=it};field(refundCopy[1],"advance-refund-ref",refundRef){refundRef=it};field(refundCopy[2],"advance-refund-note",refundNote){refundNote=it};Row{Checkbox(refundConfirmed,{refundConfirmed=it},enabled=!busy,modifier=Modifier.testTag("advance-refund-confirm"));Text(refundCopy[3])};Button(enabled=!busy&&avId.isNotEmpty()&&money(refundAmount)&&(refundAmount.toLongOrNull()?:Long.MAX_VALUE)<=(av?.getLong("balance")?:0L)&&refundRef.isNotBlank()&&refundNote.trim().length>=10&&refundConfirmed,modifier=Modifier.testTag("advance-refund-submit"),onClick={run("refund_advance",json("advance_id" to avId,"amount" to refundAmount.toLong(),"channel" to channel,"reference" to refundRef.trim(),"note" to refundNote.trim(),"confirmed" to true))}){Text(refundCopy[4])}}}
 8->{
  Text(reqCopy[14],style=MaterialTheme.typography.bodyMedium)
  val kinds=listOf("renewal","notice","termination")
  if(!owner){
   RentDeclarationSection(reqCopy[0],Modifier.testTag("lease-request-form")){
    choices(cal[4],leases.filter{it.isNull("closed_at")},reqLease,{reqLease=it},::leaseName,"request-lease")
    Text(reqCopy[1],style=MaterialTheme.typography.titleSmall)
    kinds.forEachIndexed{i,kind->
     LivingChoice(reqCopy[2+i],reqKind==kind,!busy,{reqKind=kind},Modifier.fillMaxWidth())
    }
    field(reqCopy[5],"request-date",reqDate){reqDate=it}
    field(reqCopy[6],"request-note",reqNote){reqNote=it}
    Button(enabled=!busy&&reqLease.isNotEmpty()&&reqDate.length==10&&reqNote.trim().length>=10,
     modifier=Modifier.fillMaxWidth().testTag("lease-request-submit"),
     onClick={run("submit_lease_request",json("lease_id" to reqLease,"kind" to reqKind,"proposed_on" to reqDate,"note" to reqNote.trim()))}){Text(reqCopy[7])}
   }
  }
  val requests=rows("lease_requests")
  if(owner&&requests.any{it.getString("state")=="pending"}){
   RentDeclarationSection(reqCopy[8],Modifier.testTag("lease-request-review")){
    field(reqCopy[8],"request-answer",reqAnswer){reqAnswer=it}
   }
  }
  if(requests.isEmpty())Text(when(locale){
   "en"->"No lease requests."
   "ff-CM"->"Alaa ɗaɓɓitanɗe konngol."
   else->"Aucune demande de bail."
  },style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
  requests.forEach{r->
   val id=r.getString("id")
   val state=r.getString("state")
   val kindLabel=kinds.indexOf(r.getString("kind")).takeIf{it>=0}?.let{reqCopy[2+it]}?:reqCopy[0]
   key(id){
    RentDeclarationSection(kindLabel,Modifier.testTag("lease-request-card-"+id)){
     Text(r.getString("proposed_on"),style=MaterialTheme.typography.titleMedium)
     Text(reqCopy[when(state){"approved"->12;"rejected"->13;else->11}],
      modifier=Modifier.testTag("lease-request-status-"+id),style=MaterialTheme.typography.labelLarge)
     Text(r.getString("note"))
     if(!r.isNull("decision_note"))Text(r.getString("decision_note"))
     if(owner&&state=="pending"){
      Button(enabled=!busy&&reqAnswer.trim().length>=10,
       modifier=Modifier.fillMaxWidth().testTag("request-approved-"+id),
       onClick={run("decide_lease_request",json("request_id" to id,"decision" to "approved","note" to reqAnswer.trim()))}){Text(reqCopy[9])}
      OutlinedButton(enabled=!busy&&reqAnswer.trim().length>=10,
       modifier=Modifier.fillMaxWidth().testTag("request-rejected-"+id),
       onClick={run("decide_lease_request",json("request_id" to id,"decision" to "rejected","note" to reqAnswer.trim()))}){Text(reqCopy[10])}
     }
    }
   }
  }
 }
 7->{
  RentDeclarationSection(cal[0],Modifier.testTag("lease-calendar-filters")){
   field(cal[1],"calendar-date",calDate){calDate=it}
   BoxWithConstraints(Modifier.fillMaxWidth()){
    val compact=maxWidth<256.dp||androidx.compose.ui.platform.LocalDensity.current.fontScale>1.3f
    if(compact){
     Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
      LivingChoice(cal[2],calView=="month",!busy,{calView="month"},Modifier.fillMaxWidth())
      LivingChoice(cal[3],calView=="day",!busy,{calView="day"},Modifier.fillMaxWidth())
     }
    }else{
     Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
      LivingChoice(cal[2],calView=="month",!busy,{calView="month"},Modifier.weight(1f))
      LivingChoice(cal[3],calView=="day",!busy,{calView="day"},Modifier.weight(1f))
     }
    }
   }
  }
 val events=mutableListOf<Triple<String,String,String>>()
 rows("renewal_reminders").forEach{r->events.add(Triple(r.getString("remind_on"),rm[11],leases.find{it.getString("id")==r.getString("lease_id")}?.getString("unit")?:""))}
 if(owner){Text(rm[12]);val today=java.time.LocalDate.now(java.time.ZoneId.of("Africa/Douala")).toString();rows("renewal_reminders").filter{it.getString("remind_on")<=today}.forEach{r->Text(r.getString("remind_on")+" — "+(leases.find{it.getString("id")==r.getString("lease_id")}?.getString("unit")?:""))}}
 leases.forEach{r->events.add(Triple(r.getString("starts_on"),cal[14],r.getString("unit")));events.add(Triple(r.getString("ends_on"),cal[15],r.getString("unit")))}
 rows("lease_notices").forEach{r->events.add(Triple(r.getString("notice_on"),cal[16],(leases.find{it.getString("id")==r.getString("lease_id")}?.getString("unit")?:"")+" — "+r.getString("note")+" — "+r.getString("proposed_end")))}
 rows("dues").forEach{r->events.add(Triple(r.getString("due_on"),t[9],(leases.find{it.getString("id")==r.getString("lease_id")}?.getString("unit")?:"")+" — "+r.getLong("balance")+" FCFA"))}
 val shown=events.filter{calDate.length==10&&(if(calView=="day")it.first==calDate else it.first.take(7)==calDate.take(7))}.sortedBy{it.first};if(shown.isEmpty())Text(cal[19],style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
  shown.forEach{event->
   RentDeclarationSection(event.second,Modifier.testTag("lease-calendar-event")){
    Text(event.first,style=MaterialTheme.typography.labelLarge)
    if(event.third.isNotBlank())Text(event.third,style=MaterialTheme.typography.bodyMedium)
   }
  }
 if(owner){choices(cal[4],leases,calLease,{calLease=it},::leaseName,"calendar-lease");val selected=leases.find{it.getString("id")==calLease};if(selected!=null&&!selected.isNull("closed_at"))Text(cal[17]);if(selected!=null&&!selected.isNull("renewed_to"))Text(cal[18]);field(rm[9],"calendar-renewal-reminder",renewReminder){renewReminder=it};Button(enabled=!busy&&selected!=null&&selected.isNull("closed_at")&&selected.isNull("renewed_to")&&renewReminder.length==10&&renewReminder>=selected.getString("starts_on")&&renewReminder<selected.getString("ends_on"),onClick={run("save_renewal_reminder",json("lease_id" to calLease,"remind_on" to renewReminder))}){Text(rm[10])};field(cal[5],"calendar-notice",noticeDate){noticeDate=it};field(cal[6],"calendar-proposed-end",proposedEnd){proposedEnd=it};field(cal[7],"calendar-note",calNote){calNote=it}
 Button(enabled=!busy&&selected!=null&&selected.isNull("closed_at")&&noticeDate.length==10&&proposedEnd.length==10&&calNote.trim().length>=10,onClick={run("record_lease_notice",json("lease_id" to calLease,"notice_on" to noticeDate,"proposed_end" to proposedEnd,"note" to calNote.trim()))}){Text(cal[8])}
 Row{Checkbox(closeConfirm,{closeConfirm=it},enabled=!busy,modifier=Modifier.testTag("calendar-close-confirm"));Text(cal[9])};Button(enabled=!busy&&selected!=null&&selected.isNull("closed_at")&&closeConfirm&&calNote.trim().length>=10,onClick={run("close_lease",json("lease_id" to calLease,"note" to calNote.trim(),"confirmed" to true))}){Text(cal[10])}
 field(cal[11],"calendar-new-end",newEnd){newEnd=it};Row{Checkbox(renewConfirm,{renewConfirm=it},enabled=!busy,modifier=Modifier.testTag("calendar-renew-confirm"));Text(cal[12])};Button(enabled=!busy&&selected!=null&&selected.isNull("renewed_to")&&renewConfirm&&newEnd.length==10&&newEnd>selected.getString("ends_on"),onClick={run("renew_lease",json("lease_id" to calLease,"ends_on" to newEnd,"confirmed" to true))}){Text(cal[13])}}}
 3->{if(owner){Text(mailCopy[0]);rows("mail_notifications").forEach{n->Text(n.getString("tenant")+" — "+n.getString("due_on")+" — "+mailCopy[if(n.getString("kind")=="receipt")6 else 7]+" — "+if(!n.isNull("sent_at"))mailCopy[1]+" "+n.getString("sent_at") else if(n.optBoolean("has_email"))mailCopy[2] else mailCopy[3])};Text(t[34]);choices(t[9],dues,due,{due=it},::dueName);Text(t[22]);(1..3).forEach{i->Row{RadioButton(level==i,{level=i},enabled=!busy);Text(i.toString())}};Text(rm[0]);listOf("courteous","neutral","firm").forEachIndexed{i,v->Row{RadioButton(tone==v,{tone=v},enabled=!busy);Text(rm[i+1])}};Button(enabled=!busy&&due.isNotEmpty(),onClick={run("draft_reminder",json("due_id" to due,"level" to level,"tone" to tone,"message_locale" to locale))}){Text(t[23])}};rows("reminders").forEach{r->Text(t[22]+" "+r.getInt("level")+" — "+r.getLong("balance")+" FCFA — "+r.getString("state"));Text(reminderMessage(r));if(owner&&r.getString("state")=="draft"){Button(enabled=!busy,onClick={run("decide_reminder",json("reminder_id" to r.getString("id"),"decision" to "approved"))}){Text(t[24])};OutlinedButton(enabled=!busy,onClick={run("decide_reminder",json("reminder_id" to r.getString("id"),"decision" to "dismissed"))}){Text(t[25])}};if(owner&&r.getString("state")=="approved"&&r.isNull("published_at"))Button(enabled=!busy,onClick={run("publish_rent_reminder",json("reminder_id" to r.getString("id")))}){Text(extra[0])};if(owner&&r.getString("state")=="approved"){Button(enabled=!busy,onClick={mailConfirmId=r.getString("id")}){Text(mailCopy[4])};if(mailConfirmId==r.getString("id")){Text(mailCopy[5]);Button(enabled=!busy,onClick={mailConfirmId="";run("queue_manual_reminder_email",json("reminder_id" to r.getString("id"),"confirmed" to true))}){Text(mailCopy[4])};OutlinedButton(onClick={mailConfirmId=""}){Text("×")}};Button(enabled=!busy,onClick={run("prepare_reminder_share",json("reminder_id" to r.getString("id")),false)}){Text(rm[4])};preparedReminder?.takeIf{it.getString("id")==r.getString("id")}?.let{v->Text(rm[7]);Text(reminderMessage(v));Button(enabled=!busy,onClick={val clipboard=ctx.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager;clipboard.setPrimaryClip(android.content.ClipData.newPlainText("LOYABLE",reminderMessage(v)))}){Text(rm[5])};val phone=if(v.isNull("whatsapp_phone"))"" else v.optString("whatsapp_phone");if(phone.matches(Regex("[1-9][0-9]{6,14}"))){Text(waCopy[0]+" : "+v.optString("recipient_name")+" — +"+phone);Button(enabled=!busy,onClick={try{val uri=android.net.Uri.parse("https://wa.me/").buildUpon().appendPath(phone).appendQueryParameter("text",reminderMessage(v)).build();ctx.startActivity(Intent(Intent.ACTION_VIEW,uri))}catch(_:Exception){msg=t[33]}}){Text(waCopy[2])}}else Text(waCopy[1])}};if(owner&&r.getString("state")=="approved"){Button(enabled=!busy,onClick={attestId=r.getString("id");attestRef="";attestStatus="sent_reported";attestConfirm=false}){Text(ext[7])};val history=rows("external_reminder_attestations").filter{it.getString("reminder_id")==r.getString("id")};history.forEach{e->Text(e.getString("created_at")+" — "+ext[if(e.getString("status")=="received_reported")9 else 8]+" — "+e.getString("reference")+" — "+ext[13])};if(attestId==r.getString("id")){Row{RadioButton(attestStatus=="sent_reported",{attestStatus="sent_reported"},enabled=!busy);Text(ext[8])};Row{RadioButton(attestStatus=="received_reported",{attestStatus="received_reported"},enabled=!busy&&history.any{it.getString("status")=="sent_reported"});Text(ext[9])};OutlinedTextField(attestRef,{attestRef=it.take(240)},label={Text(ext[10])},enabled=!busy);Row{Checkbox(attestConfirm,{attestConfirm=it},enabled=!busy);Text(ext[11])};Button(enabled=!busy&&attestConfirm&&attestRef.trim().length>=5,onClick={run("attest_external_reminder",json("reminder_id" to r.getString("id"),"status" to attestStatus,"reference" to attestRef.trim(),"confirmed" to true))}){Text(ext[12])}}};if(!r.isNull("published_at"))Text(extra[2]+if(!r.isNull("read_at"))" — "+extra[3] else "");if(!owner&&!r.isNull("published_at")&&r.isNull("read_at"))Button(enabled=!busy,onClick={run("read_rent_reminder",json("reminder_id" to r.getString("id")))}){Text(extra[1])}}}
 4->{if(owner){Text(expenseCopy[0]);rows("expenses").forEach{r->val id=r.getString("id");Text(r.getString("reference")+" — "+r.getLong("amount")+" FCFA");Button(enabled=!busy,onClick={expenseTarget=id;uploadExpense.launch(arrayOf("application/pdf","image/png","image/jpeg"))}){Text(expenseCopy[1])};rows("expense_proofs").filter{it.getString("expense_id")==id}.forEach{p->Button(enabled=!busy,onClick={run("expense_proof_get",json("expense_id" to id,"proof_id" to p.getString("id")),false)}){Text(expenseCopy[3])}}};pendingExpense?.let{r->Button(enabled=!busy,onClick={exportBytes=Base64.decode(r.getString("content"),Base64.DEFAULT);val ext=when(r.getString("mime")){"application/pdf"->"pdf";"image/png"->"png";else->"jpg"};save.launch("LOYABLE_Piece_Depense_"+r.getString("id")+"."+ext);pendingExpense=null}){Text(expenseCopy[3]+" — "+r.getString("mime"))}}
 choices(t[26],rows("expenses"),expense,{expense=it},{it.getString("reference")+" — "+it.getLong("amount")+" FCFA"},"expense");choices(t[8],leases,lease,{lease=it},::leaseName);field(t[10],"advanced-amount",amount){amount=it};field(t[20],"advanced-note",note){note=it};check(t[27]);Button(enabled=!busy&&expense.isNotEmpty()&&lease.isNotEmpty()&&money(amount)&&note.trim().length>=10&&confirmed,onClick={run("record_rebill",json("expense_id" to expense,"lease_id" to lease,"amount" to amount.toLong(),"note" to note.trim(),"authorized" to true))}){Text(t[28])}};rows("rebills").forEach{Text(it.getLong("amount").toString()+" FCFA — "+it.getString("note"));Text(extra[6]+" : "+it.getLong("balance")+" FCFA")};if(owner){Text(extra[4]);choices(extra[5],rows("rebills").filter{it.getLong("balance")>0},rebillId,{rebillId=it},{it.getString("note")+" — "+it.getLong("balance")+" FCFA"},"rebill");field(t[10],"advanced-settle-amount",settleAmount){settleAmount=it};channels();field(t[12],"advanced-settle-ref",settleRef){settleRef=it};Row{Checkbox(settleConfirmed,{settleConfirmed=it},enabled=!busy,modifier=Modifier.testTag("advanced-settle-confirm"));Text(extra[7])};Button(enabled=!busy&&rebillId.isNotEmpty()&&money(settleAmount)&&(settleAmount.toLongOrNull()?:Long.MAX_VALUE)<=(rows("rebills").find{it.getString("id")==rebillId}?.getLong("balance")?:0L)&&settleRef.isNotBlank()&&settleConfirmed,modifier=Modifier.testTag("advanced-settle-submit"),onClick={run("settle_rebill",json("rebill_id" to rebillId,"amount" to settleAmount.toLong(),"channel" to channel,"reference" to settleRef.trim(),"confirmed" to true))}){Text(extra[7])}}}
 5->{Text(ext[6]);rows("journal_shares").forEach{r->Text(r.getString("month")+" — "+r.getString("expires_at"));if(r.getBoolean("revoked"))Text(ext[5]) else Button(enabled=!busy,onClick={run("revoke_journal_share",json("share_id" to r.getString("id")))}){Text(ext[4])}};field(t[29],"advanced-month",month){month=it;journal=null;shareLink="";shareConfirm=false};Button(enabled=!busy&&month.matches(Regex("[0-9]{4}-(0[1-9]|1[0-2])")),onClick={run("accounting_journal",json("month" to month),false)}){Text(t[30])};journal?.let{j->Text(ext[1]);listOf(1,24,72).forEach{h->Row{RadioButton(shareHours==h,{shareHours=h},enabled=!busy);Text(h.toString())}};Row{Checkbox(shareConfirm,{shareConfirm=it},enabled=!busy);Text(ext[2])};Button(enabled=!busy&&shareConfirm,onClick={run("create_journal_share",json("month" to j.getString("month"),"hours" to shareHours,"confirmed" to true),false)}){Text(ext[0])};if(shareLink.isNotBlank()){Text(shareLink);Button(enabled=!busy,onClick={val clipboard=ctx.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager;clipboard.setPrimaryClip(android.content.ClipData.newPlainText("LOYABLE",shareLink))}){Text(ext[3])}};val arr=j.getJSONArray("rows");val entries=(0 until arr.length()).map{arr.getJSONObject(it)};Button(enabled=!busy,onClick={exportBytes=("date;site;source;category;reference;cash_delta;deposit_delta;mapping_version;debit_account;credit_account;entry_amount\n"+entries.joinToString("\n"){r->listOf("journal_date","site_id","source_id","category","reference","cash_delta","deposit_delta","mapping_version","debit_account","credit_account","entry_amount").joinToString(";"){csv(r.opt(it))}}).toByteArray(Charsets.UTF_8);save.launch("LOYABLE_Journal_"+j.getString("month")+".csv")}){Text(t[31])};entries.forEach{r->Text(r.getString("journal_date")+" — "+r.getString("reference")+" — "+r.getString("category")+" — "+r.getLong("cash_delta")+" FCFA — "+r.getString("debit_account")+" / "+r.getString("credit_account")+" — "+r.getLong("entry_amount")+" FCFA")}}}
 }
 }
 if(tab==1)pendingProof?.let{r->Button(enabled=!busy,onClick={exportBytes=Base64.decode(r.getString("content"),Base64.DEFAULT);val ext=when(r.getString("mime")){"application/pdf"->"pdf";"image/png"->"png";else->"jpg"};save.launch("LOYABLE_Justificatif_"+r.getString("id")+"."+ext);pendingProof=null}){Text(proofCopy[2]+" — "+r.getString("mime"))}}
 if(msg.isNotEmpty())Text(msg)
}

@Composable private fun RentDeclarationSection(title:String,modifier:Modifier=Modifier,content:@Composable ColumnScope.()->Unit){
 Surface(modifier.fillMaxWidth(),shape=MaterialTheme.shapes.large,color=MaterialTheme.colorScheme.surfaceVariant){
  Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
   Text(title,style=MaterialTheme.typography.titleMedium)
   content()
  }
 }
}

internal fun reminderMessage(r:JSONObject):String{val labels=when(r.optString("message_locale")){"en"->listOf("Hello, a friendly reminder about your rent.","Your rent payment remains outstanding.","Please settle your outstanding rent.","Due date","Outstanding balance","Please contact your landlord.","Draft formal notice — review before sending.");"ff-CM"->listOf("Jam, min tintinii maa njoɓdi suudu.","Njoɓdi suudu heddii.","Tiiɗno yoɓ njoɓdi heddiiɗi.","Ñalngu","Ko heddii","Jokkondir jom suudu.","Ɓatakuru tintinol — ƴeewto hade neldol.");else->listOf("Bonjour, petit rappel concernant votre loyer.","Votre échéance de loyer reste impayée.","Nous vous demandons de régulariser votre loyer.","Échéance","Solde à régulariser","Merci de contacter votre bailleur.","Projet de mise en demeure — à vérifier avant envoi.")};return (if(r.getInt("level")==3)labels[6]+"\n" else "")+labels[when(r.optString("tone")){"firm"->2;"neutral"->1;else->0}]+"\n"+labels[3]+" : "+r.getString("due_on")+"\n"+labels[4]+" : "+r.getLong("balance")+" FCFA.\n"+labels[5]}
