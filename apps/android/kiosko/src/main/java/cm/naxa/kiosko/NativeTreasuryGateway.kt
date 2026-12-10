package cm.naxa.kiosko

import java.net.URL
import javax.net.ssl.HttpsURLConnection
import org.json.JSONObject
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

// Trusted central session provider must be supplied by the host; no token is persisted.
class NativeTreasuryGateway(origin:String,private val publishableKey:String,private val token:suspend ()->String){
 private val endpoint:URL
 init{
  val u=URL(origin)
  require(u.protocol=="https"&&u.userInfo==null&&u.host.isNotBlank()&&u.query==null&&u.ref==null&&(u.path==""||u.path=="/"))
  require(Regex("^sb_publishable_[A-Za-z0-9_-]+$").matches(publishableKey))
  endpoint=URL(u,"/rest/v1/rpc/kiosko_gateway")
 }
 private suspend fun call(op:String,args:JSONObject,actor:String?):JSONObject{
  require(op in setOf("workspace_context","read_treasury","post_manual","close_with_reason","workspace_records","service_reminder_center","mark_service_contacted","support_snapshot","support_agent_context","support_agent_queue","support_transition","support_send_message","support_messages_snapshot","support_attachment","security_camera_snapshot","support_timeline","close_support_ticket","advisor_snapshot","service_financial_summary","billing_snapshot","billing_history","billing_claim_snapshot","declare_billing_claim","acknowledge_billing_match")||op in NativeBusinessWritePolicy.fields)
  val access=token();require(access.length>=20&&access.none{it.isWhitespace()})
  val body=JSONObject().put("p_operation",op).put("p_args",args).put("p_actor",actor?:JSONObject.NULL).toString().toByteArray(Charsets.UTF_8)
  return withContext(Dispatchers.IO){
   val c=endpoint.openConnection() as HttpsURLConnection
   try{
    c.requestMethod="POST";c.instanceFollowRedirects=false;c.useCaches=false;c.connectTimeout=15000;c.readTimeout=15000;c.doOutput=true
    c.setRequestProperty("apikey",publishableKey);c.setRequestProperty("Authorization","Bearer "+access);c.setRequestProperty("Content-Type","application/json")
    c.outputStream.use{it.write(body)}
    check(c.responseCode in 200..299){"GATEWAY_DENIED"}
    val raw=c.inputStream.bufferedReader().use{it.readText()};check(raw.length<=1000000){"INVALID_RECEIPT"};JSONObject(raw)
   }finally{c.disconnect()}
  }
 }
 suspend fun context():JSONObject=call("workspace_context",JSONObject(),null).also{check(it.getString("app_code")=="kiosko")}
 private fun args(s:TreasuryScope)=JSONObject().put("p_org",s.orgId).put("p_app",s.appId).put("p_site",s.siteId)
 private fun exact(j:JSONObject,k:String):Long{
  val n=j.get(k);check(n is Int||n is Long){"INVALID_NUMBER"};return (n as Number).toLong().also{check(it in 0L..9007199254740991L)}
 }
 private fun nullableExact(j:JSONObject,k:String):Long?{
  check(j.has(k));if(j.isNull(k))return null
  val n=j.get(k);check(n is Int||n is Long);return (n as Number).toLong().also{check(it in -9007199254740991L..9007199254740991L)}
 }
 suspend fun read(s:TreasuryScope):NativeTreasurySnapshot{
  check(TreasuryContract.valid(s,TreasuryCommand(s.userId,"open",null,0,0)))
  val j=call("read_treasury",args(s),s.userId)
  check(j.getString("org_id")==s.orgId&&j.getString("app_id")==s.appId&&j.getString("site_id")==s.siteId)
  check(j.get("shift_open") is Boolean)
  return NativeTreasurySnapshot(exact(j,"cash"),exact(j,"om"),exact(j,"mtn"),exact(j,"version"),j.getBoolean("shift_open"),j.optBoolean("declarative_enabled",false))
 }
 suspend fun records(s:TreasuryScope,section:String,limit:Int=100):NativeBusinessRecords{
  require(section in NativeBusinessPolicy.fields&&limit in 1..100&&TreasuryContract.valid(s,TreasuryCommand(s.userId,"open",null,0,0)))
  val j=call("workspace_records",args(s).put("p_section",section).put("p_limit",limit),s.userId)
  val rows=j.getJSONArray("rows")
  check(NativeBusinessPolicy.accepts(s,j.getString("org_id"),j.getString("app_id"),j.getString("site_id"),section,j.getString("section"),limit,rows.length()))
  check(j.get("truncated") is Boolean)
  val fields=NativeBusinessPolicy.fields.getValue(section)
  return NativeBusinessRecords((0 until rows.length()).map{i->val row=rows.getJSONObject(i);fields.associateWith{k->val v=row.get(k);check(v==JSONObject.NULL||v is String||v is Int||v is Long||v is Boolean);if(v==JSONObject.NULL)"—" else if(v is Boolean)if(v)"Oui" else "Non" else v.toString()}},j.getBoolean("truncated"))
 }
 private fun billingArgs(s:NativeBillingScope):JSONObject{require(NativeBillingPolicy.validScope(s));return JSONObject().put("p_org",s.orgId).put("p_app",s.appId)}
 private fun scopedBilling(s:NativeBillingScope,j:JSONObject):JSONObject{check(j.getString("org_id")==s.orgId&&j.getString("app_id")==s.appId);return j}
 suspend fun billingAllowed(s:NativeBillingScope):Boolean{val j=scopedBilling(s,call("billing_snapshot",billingArgs(s),s.userId));check(j.getString("source")=="famille_core"&&j.get("workspace_allowed") is Boolean);return j.getBoolean("workspace_allowed")}
 suspend fun billingHistory(s:NativeBillingScope):List<NativeBillingIntent>{
  val j=scopedBilling(s,call("billing_history",billingArgs(s),s.userId));check(j.getString("source")=="famille_core"&&j.get("submission_available")==false);val rows=j.getJSONArray("rows");check(rows.length()<=100)
  return (0 until rows.length()).map{i->val r=rows.getJSONObject(i);val id=r.getString("id");val amount=r.get("amount_xaf");val status=r.getString("status");val verified=r.get("verified");check(NativeBillingPolicy.validId(id)&&amount is String&&NativeBillingPolicy.validMoney(amount)&&verified is Boolean&&(!verified||status=="matched"));NativeBillingIntent(id,amount,status,verified)}
 }
 suspend fun billingClaims(s:NativeBillingScope):List<NativeBillingClaim>{
  val j=scopedBilling(s,call("billing_claim_snapshot",billingArgs(s),s.userId));check(j.get("activation_available")==false);val rows=j.getJSONArray("rows");check(rows.length()<=100)
  return (0 until rows.length()).map{i->val r=rows.getJSONObject(i);val id=r.getString("event_id");val intent=r.getString("intent_id");val provider=r.getString("provider");val reference=r.getString("reference");val amount=r.get("amount_xaf");val status=r.getString("status");check(NativeBillingPolicy.validId(id)&&NativeBillingPolicy.validId(intent)&&provider in listOf("OM","MTN")&&NativeBillingPolicy.validReference(reference)&&amount is String&&NativeBillingPolicy.validMoney(amount)&&status in listOf("pending_manual_review","canonical_match")&&r.has("acknowledged_at"));if(!r.isNull("acknowledged_at"))java.time.OffsetDateTime.parse(r.getString("acknowledged_at"));NativeBillingClaim(id,intent,provider,reference,amount,status,!r.isNull("acknowledged_at"))}
 }
 suspend fun submitBillingClaim(s:NativeBillingScope,c:NativeBillingCommand):Boolean{
  check(NativeBillingPolicy.prepare(s,c.intentId,c.provider,c.reference,c.amount)==c)
  val j=scopedBilling(s,call("declare_billing_claim",billingArgs(s).put("p_id",c.id).put("p_intent",c.intentId).put("p_provider",c.provider).put("p_reference",c.reference).put("p_amount",c.amount),s.userId))
  val r=j.keys().asSequence().associateWith{if(j.isNull(it))null else j.get(it)};check(NativeBillingPolicy.accepts(s,c,r));return j.getBoolean("amount_matches")
 }
 suspend fun acknowledgeBillingClaim(s:NativeBillingScope,id:String){
  require(NativeBillingPolicy.validId(id));val j=scopedBilling(s,call("acknowledge_billing_match",billingArgs(s).put("p_id",id).put("p_claim",id),s.userId));val r=j.keys().asSequence().associateWith{if(j.isNull(it))null else j.get(it)};check(NativeBillingPolicy.acceptsAcknowledgement(s,id,r))
 }
 suspend fun advisory(s:TreasuryScope):List<String>{
  val j=call("advisor_snapshot",args(s),s.userId)
  check(j.getString("org_id")==s.orgId&&j.getString("app_id")==s.appId&&j.getString("site_id")==s.siteId&&j.getString("actor")==s.userId&&j.getString("basis")=="declared_unverified"&&j.getString("mode")=="deterministic_read_only"&&listOf("payment_authority","balance_authority","rights_authority","external_model").all{j.get(it)==false})
  val from=java.time.LocalDate.parse(j.getString("period_from"));val to=java.time.LocalDate.parse(j.getString("period_to"));check(!from.isAfter(to))
  val arr=j.getJSONArray("signals");val codes=(0 until arr.length()).map{arr.getString(it)}
  return NativeAdvisoryPolicy.explain(codes)
 }
 private fun supportScope(s:TreasuryScope,j:JSONObject){check(j.getString("org_id")==s.orgId&&j.getString("app_id")==s.appId&&j.getString("site_id")==s.siteId&&j.getString("actor")==s.userId&&j.get("finance_access")==false)}
 private fun supportRow(j:JSONObject):NativeSupportRow{check(!j.has("attachment_text"));java.time.OffsetDateTime.parse(j.getString("created_at"));val n=j.get("attachment_bytes");check(n is Int);return NativeSupportRow(j.getString("event_id"),j.getString("sender"),j.getString("body"),j.getString("attachment_name"),n).also{check(NativeSupportMessagePolicy.validRow(it))}}
 suspend fun supportMessages(s:TreasuryScope,ticket:String):NativeSupportThread{
  require(NativeBillingPolicy.validId(ticket));val j=call("support_messages_snapshot",args(s).put("p_ticket",ticket),s.userId);supportScope(s,j);check(j.getString("ticket_id")==ticket&&j.get("truncated") is Boolean)
  val party=j.getString("party");val rows=j.getJSONArray("rows");check(party in listOf("customer","agent")&&rows.length()<=50)
  val list=(0 until rows.length()).map{supportRow(rows.getJSONObject(it))};check(list.map{it.event}.distinct().size==list.size);return NativeSupportThread(party,j.getBoolean("truncated"),list)
 }
 suspend fun sendSupportMessage(s:TreasuryScope,c:NativeSupportMessage){
  require(NativeSupportMessagePolicy.valid(c));val j=call("support_send_message",args(s).put("p_ticket",c.ticket).put("p_id",c.event).put("p_body",c.body).put("p_filename",c.name).put("p_attachment",c.attachment),s.userId);supportScope(s,j);val row=supportRow(j);check(j.getString("ticket_id")==c.ticket&&row.event==c.event&&row.body==c.body&&row.name==c.name&&row.bytes==NativeSupportMessagePolicy.size(c.attachment))
 }
 suspend fun supportAttachment(s:TreasuryScope,ticket:String,event:String):NativeSupportAttachment{
  require(NativeBillingPolicy.validId(ticket)&&NativeBillingPolicy.validId(event));val j=call("support_attachment",args(s).put("p_ticket",ticket).put("p_id",event),s.userId);supportScope(s,j);check(j.getString("ticket_id")==ticket&&j.getString("event_id")==event&&j.getString("mime")=="text/plain");return NativeSupportAttachment(j.getString("name"),j.getString("content")).also{check(NativeSupportMessagePolicy.validName(it.name)&&NativeSupportMessagePolicy.validText(it.content,4096))}
 }
 suspend fun supportAgentSites(app:String,actor:String):List<NativeSupportSite>{
  val j=call("support_agent_context",JSONObject(),actor);check(j.getString("app_id")==app&&j.getString("actor")==actor&&j.get("finance_access")==false);val rows=j.getJSONArray("sites");check(rows.length()<=500)
  return (0 until rows.length()).map{i->val r=rows.getJSONObject(i);val s=TreasuryScope(r.getString("org_id"),app,r.getString("site_id"),actor);check(TreasuryContract.valid(s,TreasuryCommand(actor,"open",null,0,0)));NativeSupportSite(s,r.getString("name").also{check(it.isNotBlank())})}.also{check(it.map{x->x.scope.orgId+":"+x.scope.siteId}.distinct().size==it.size)}
 }
 suspend fun supportAgentQueue(s:TreasuryScope):List<NativeSupportTicket>{
  val j=call("support_agent_queue",args(s),s.userId);supportScope(s,j);val rows=j.getJSONArray("rows");check(rows.length()<=100)
  return (0 until rows.length()).map{i->val r=rows.getJSONObject(i);val t=NativeSupportTicket(r.getString("id"),r.getString("subject"),r.getString("description"),r.getString("status"));check(NativeBillingPolicy.validId(t.id)&&t.status in listOf("open","in_progress","waiting_user","resolved"));t}
 }
 suspend fun supportDecision(s:TreasuryScope,c:NativeSupportDecision){
  require(NativeBillingPolicy.validId(c.event)&&NativeBillingPolicy.validId(c.ticket)&&NativeSupportPolicy.permitted(c.from,c.to)&&c.reason.trim().length in 3..500)
  val j=call("support_transition",args(s).put("p_id",c.event).put("p_ticket",c.ticket).put("p_from",c.from).put("p_to",c.to).put("p_reason",c.reason.trim()),s.userId);supportScope(s,j);check(j.getString("event_id")==c.event&&j.getString("ticket_id")==c.ticket&&j.getString("previous_status")==c.from&&j.getString("status")==c.to&&j.getString("reason")==c.reason.trim());java.time.OffsetDateTime.parse(j.getString("created_at"))
 }
 suspend fun cameraHealth(s:TreasuryScope):Pair<Boolean,List<String>>{
  val j=call("security_camera_snapshot",args(s),s.userId);supportScope(s,j);check(j.get("transport_available")==false&&j.get("audio_enabled")==false&&j.get("alerts_generated")==false&&j.get("configuration_verified") is Boolean);val linked=j.getBoolean("configuration_verified");val a=j.getJSONArray("rows");check(a.length()<=100&&(linked||a.length()==0));val seen=mutableSetOf<String>()
  return linked to (0 until a.length()).map{i->val r=a.getJSONObject(i);val id=r.getString("device_id");val health=r.getString("health");check(NativeBillingPolicy.validId(id)&&seen.add(id)&&r.get("compatible")==true&&health in listOf("online","offline","fault","unknown"));java.time.OffsetDateTime.parse(r.getString("observed_at"));"Caméra "+id.takeLast(8)+" · "+mapOf("online" to "En ligne","offline" to "Hors ligne","fault" to "Défaut signalé","unknown" to "État inconnu").getValue(health)}
 }
 suspend fun supportTimeline(s:TreasuryScope,ticket:String):List<String>{
  require(NativeBillingPolicy.validId(ticket));val j=call("support_timeline",args(s).put("p_ticket",ticket),s.userId)
  check(j.getString("org_id")==s.orgId&&j.getString("app_id")==s.appId&&j.getString("site_id")==s.siteId&&j.getString("actor")==s.userId&&j.getString("ticket_id")==ticket)
  val rows=j.getJSONArray("rows");check(rows.length()<=100)
  return (0 until rows.length()).map{i->val x=rows.getJSONObject(i);val from=x.getString("previous_status");val to=x.getString("status");check(NativeSupportPolicy.permitted(from,to)&&NativeBillingPolicy.validId(x.getString("event_id")));val reason=x.getString("reason");check(reason.length in 3..500);NativeSupportPolicy.label(from)+" → "+NativeSupportPolicy.label(to)+" : "+reason}
 }
 suspend fun closeSupport(s:TreasuryScope,ticket:String){
  require(NativeBillingPolicy.validId(ticket));val j=call("close_support_ticket",args(s).put("p_id",ticket),s.userId)
  check(j.getString("org_id")==s.orgId&&j.getString("app_id")==s.appId&&j.getString("site_id")==s.siteId&&j.getString("actor")==s.userId&&j.getString("event_id")==ticket&&j.getString("status")=="closed");java.time.OffsetDateTime.parse(j.getString("updated_at"))
 }
 suspend fun supportTickets(s:TreasuryScope,activeOnly:Boolean=true):List<Map<String,String>>{
  val j=call("support_snapshot",args(s),s.userId);check(j.getString("org_id")==s.orgId&&j.getString("app_id")==s.appId&&j.getString("site_id")==s.siteId)
  val rows=j.getJSONArray("rows");check(rows.length()<=100)
  return (0 until rows.length()).map{i->val r=rows.getJSONObject(i);val id=r.getString("id");val subject=r.getString("subject");val status=r.getString("status");check(java.util.UUID.fromString(id).toString()==id.lowercase()&&status in listOf("open","in_progress","waiting_user","resolved","closed"));mapOf("event_id" to id,"name" to subject,"status" to status)}.filter{!activeOnly||it["status"] in listOf("open","in_progress","waiting_user")}
 }
 suspend fun serviceFinancialSummary(s:TreasuryScope):NativeServiceFinancialSummary{
  val j=call("service_financial_summary",args(s),s.userId);check(j.getString("org_id")==s.orgId&&j.getString("app_id")==s.appId&&j.getString("site_id")==s.siteId&&j.has("profit_xaf")&&j.isNull("profit_xaf")&&j.get("provider_settlement_verified")==false)
  fun money(k:String):String{val v=j.get(k);check(v is String&&v.matches(Regex("^[0-9]+$")));return v}
  return NativeServiceFinancialSummary(money("estimated_xaf"),money("declared_actual_xaf"),exact(j,"missing_actual_count"),exact(j,"pending_review_count"))
 }
 suspend fun reminders(s:TreasuryScope):List<NativeServiceReminder>{
  val j=call("service_reminder_center",args(s),s.userId);check(j.getString("org_id")==s.orgId&&j.getString("app_id")==s.appId&&j.getString("site_id")==s.siteId&&j.getString("actor")==s.userId&&j.getString("delivery")=="in_app_on_refresh");val rows=j.getJSONArray("rows");check(rows.length()<=100)
  return (0 until rows.length()).map{i->val r=rows.getJSONObject(i);NativeServiceReminder(r.getString("event_id"),r.getString("customer_name"),r.getString("service_name"),r.getString("due_on"),r.getInt("days_remaining"),!r.isNull("contacted_at"))}
 }
 suspend fun markContacted(s:TreasuryScope,id:String){val j=call("mark_service_contacted",args(s).put("p_id",id),s.userId);check(j.getString("org_id")==s.orgId&&j.getString("app_id")==s.appId&&j.getString("site_id")==s.siteId&&j.getString("actor")==s.userId&&j.getString("event_id")==id&&!j.isNull("contacted_at"))}
 suspend fun writeBusiness(s:TreasuryScope,c:BusinessWrite){
  check(TreasuryContract.valid(s,TreasuryCommand(s.userId,"open",null,0,0)))
  val checked=NativeBusinessWritePolicy.prepare(c.op,c.id,c.fields.mapValues{it.value.toString()});check(checked==c)
  val p=args(s).put("p_id",c.id);c.fields.forEach{(k,v)->p.put(k,v)}
  val j=call(c.op,p,s.userId);val r=j.keys().asSequence().associateWith{if(j.isNull(it))null else j.get(it)}
  check(NativeBusinessWritePolicy.accepts(s,c,r)){"RECEIPT_MISMATCH"}
 }
 suspend fun post(s:TreasuryScope,c:TreasuryCommand):TreasuryReceipt{
  check(TreasuryContract.valid(s,c))
  val p=args(s).put("p_event",c.eventId).put("p_amount",c.amount).put("p_version",c.version)
  val op=if(c.varianceReason!=null){p.put("p_reason",c.varianceReason);"close_with_reason"}else{p.put("p_kind",c.kind).put("p_network",c.network?:JSONObject.NULL);"post_manual"}
  val j=call(op,p,s.userId)
  check(j.has("network")&&j.get("shift_open") is Boolean)
  val r=TreasuryReceipt(j.getString("org_id"),j.getString("app_id"),j.getString("site_id"),j.getString("actor"),j.getString("event_id"),j.getString("kind"),if(j.isNull("network"))null else j.getString("network"),exact(j,"amount"),exact(j,"expected_version"),exact(j,"result_version"),j.getString("status"),exact(j,"cash_after"),exact(j,"om_after"),exact(j,"mtn_after"),j.getBoolean("shift_open"),nullableExact(j,"counted"),nullableExact(j,"variance"),if(j.isNull("variance_reason"))null else j.getString("variance_reason"))
  check(TreasuryContract.accepts(s,c,r)){"RECEIPT_MISMATCH"};return r
 }
}
data class NativeTreasurySnapshot(val cash:Long,val om:Long,val mtn:Long,val version:Long,val open:Boolean,val declarativeEnabled:Boolean=false)

data class NativeServiceReminder(val id:String,val customer:String,val service:String,val due:String,val days:Int,val contacted:Boolean)

data class NativeServiceFinancialSummary(val estimated:String,val actual:String,val missing:Long,val pending:Long)
