package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

// Publish the local and server sides of one review in a single Compose state write.
private data class OfflineReviewSnapshot(val rows:List<JSONObject> = emptyList(),val blocked:List<OfflineEvent> = emptyList())

@Composable internal fun ZippleNativeOfflineReview(api:ZippleBusiness,session:Session,site:String,en:Boolean){
 val tr:(String,String)->String={f,e->if(en)e else f};val context=LocalContext.current;val scope=rememberCoroutineScope();val dao=remember(context){OfflineQueueDb.get(context).events()}
 var review by remember(session.member,site){mutableStateOf(OfflineReviewSnapshot())}
 val rows=review.rows;val blocked=review.blocked
 var reasons by remember(session.member,site){mutableStateOf<Map<String,String>>(emptyMap())};var busy by remember(session.member,site){mutableStateOf(false)};var msg by remember(session.member,site){mutableStateOf("")}
 var filter by remember(session.member,site){mutableStateOf("pending")};var action by remember(session.member,site){mutableStateOf("all")}
 suspend fun load(){
  val local=dao.blockedEvents(session.organization,session.member,site)
  val remote=(api.call(session,site,"erp_review_snapshot") as JSONObject).rows("events")
  require(session.permits(site))
  review=OfflineReviewSnapshot(remote,local)
 }
 suspend fun execute(block:suspend()->Unit){try{block()}catch(c:CancellationException){throw c}catch(_:Exception){msg=tr("Vérification non confirmée.","Review not confirmed.")}finally{busy=false}}
 fun run(block:suspend()->Unit){if(busy||!session.permits(site))return;busy=true;msg="";scope.launch{execute(block)}}
 // The initial read belongs to this effect; no nested independently launched job.
 LaunchedEffect(session.token,site){if(!busy&&session.permits(site)){busy=true;msg="";execute{load()}}}
 Text(tr("Revue des opérations hors connexion","Offline operation review"))
 Text(tr("Une opération refusée reste dans l’historique. Vérifiez les données avant de recréer une opération.","Rejected operations remain in history. Verify data before creating a replacement."))
 OutlinedButton(enabled=!busy,onClick={run{load()}}){Text(tr("Actualiser les conflits","Refresh conflicts"))}
 Text(blocked.size.toString()+" "+tr("conflits locaux","local conflicts")+" · "+rows.count{it.isNull("reviewed_at")}+" "+tr("revues serveur en attente","pending server reviews"))
 Text(tr("État de revue","Review status"));listOf("pending" to tr("À traiter","Pending"),"reviewed" to tr("Traitées","Reviewed"),"all" to tr("Toutes","All")).forEach{(k,label)->OutlinedButton(onClick={filter=k},enabled=filter!=k){Text(label)}}
 Text(tr("Type d’opération","Operation type"));listOf("all" to tr("Tous","All"),"produce" to tr("Production","Production"),"count_lot" to tr("Comptage de stock","Stock count"),"lot_receive" to tr("Réception de lot","Batch receipt"),"expense_record" to tr("Dépense","Expense")).forEach{(k,label)->OutlinedButton(onClick={action=k},enabled=action!=k){Text(label)}}
 val visible=rows.filter{r->(filter=="all"||(if(filter=="reviewed")!r.isNull("reviewed_at") else r.isNull("reviewed_at")||blocked.any{it.eventId==r.optString("event_id")}))&&(action=="all"||r.optString("action")==action)}
 if(visible.isEmpty())Text(tr("Aucune opération correspondante.","No matching operation."))
 visible.forEach{row->val id=row.getString("event_id");val reviewed=!row.isNull("reviewed_at");val event=blocked.find{it.eventId==id};val why=reasons[id].orEmpty()
  key(id){Text(when(row.optString("action")){"count_lot"->tr("Comptage de stock","Stock count");"produce"->tr("Production","Production");"lot_receive"->tr("Réception de lot","Batch receipt");else->tr("Dépense","Expense")}+" · "+row.optString("created_at"))
  val code=row.optJSONObject("outcome")?.optString("code").orEmpty();if(code.isNotBlank())Text(when(code){"STALE_INVENTORY_COUNT"->tr("Stock modifié depuis le comptage","Stock changed since count");"STALE_RECIPE_VERSION"->tr("Recette modifiée","Recipe changed");"INGREDIENT_SHORTAGE"->tr("Stock insuffisant","Insufficient stock");"LEDGER_PERIOD_CLOSED"->tr("Période clôturée","Closed period");else->tr("Opération à vérifier","Operation requires review")})
  val p=row.optJSONObject("payload");if(p!=null)Text(p.keys().asSequence().filter{!it.endsWith("_id")}.map{p.optString(it)}.joinToString(" · "))
  if(reviewed)Text(tr("Revue enregistrée","Review recorded")+" : "+row.optString("review_reason"))else OutlinedTextField(why,{v->reasons=reasons+(id to v.take(500))},modifier=Modifier.testTag("zipple-review-reason-"+id),label={Text(tr("Motif de l’abandon","Discard reason"))})
  if(!reviewed||event!=null)Button(modifier=Modifier.testTag("zipple-review-discard-"+id),enabled=!busy&&(reviewed||why.trim().length>=5),onClick={run{
   val receipt=api.call(session,site,"erp_review_discard",JSONObject().put("event_id",id).put("reason",if(reviewed)row.getString("review_reason")else why.trim())) as JSONObject
   require(receipt.getString("app_id")=="ZIPPLE"&&receipt.getString("event_id")==id&&receipt.getString("organization_id")==session.organization&&receipt.getString("site_id")==site&&receipt.getString("member_id")==session.member&&receipt.getString("state")=="reviewed")
   require(ZippleSyncSession.current===session&&session.permits(site));if(event!=null){require(receipt.getString("original_state")==event.state);require(dao.applyReview(id,session.organization,session.member,site,event.state)==1)}
   load();ZippleSyncSession.schedule(context);msg=tr("Revue confirmée.","Review confirmed.")
  }}){Text(tr("Abandonner après vérification","Discard after review"))}}
 }
 if(blocked.any{e->rows.none{it.optString("event_id")==e.eventId}})Text(tr("Conflit local non rapproché : actualisez.","Unmatched local conflict: refresh."))
 if(msg.isNotBlank())Text(msg)
}
