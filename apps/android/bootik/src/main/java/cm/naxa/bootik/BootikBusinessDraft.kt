package cm.naxa.bootik
import org.json.JSONObject

internal data class BusinessDraftPolicy(val id:String,val idKey:String,val resultKey:String)
internal object BootikBusinessDraft {
 private val uuid=Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
 fun policy(action:String,p:JSONObject):BusinessDraftPolicy? {
  if(action=="cash-action"){
   if(p.optString("kind")!="checkout"||!p.isNull("credit_due_date"))return null
   if(p.has("payments")){val parts=p.optJSONArray("payments")?:return null;for(i in 0 until parts.length())if(parts.optJSONObject(i)?.optString("method")!="cash")return null}
  }
  if(action=="return-action"&&p.optString("kind")!="receive")return null
  val pair=when(action){
   "purchase-create"->"order_id" to "order_id"
   "purchase-group-create"->"group_id" to "group_id"
   "purchase-receive","transfer-receive"->"receipt_id" to "receipt_id"
   "count-batch"->"batch_id" to "batch_id"
   "transfer-ship"->"transfer_id" to "transfer_id"
   "finance-account-create"->"request_id" to "account_id"
   "finance-post"->"request_id" to "entry_id"
   "objective-create","followup-action","return-action"->"request_id" to "event_id"
   "cash-action"->"request_id" to "checkout_id"
   else->return null
  }
  val id=p.optString(pair.first);return if(uuid.matches(id))BusinessDraftPolicy(id,pair.first,pair.second) else null
 }
 fun fingerprint(e:BootikScopedEvent):String{
  val d=JSONObject(e.payload);val p=d.getJSONObject("payload");val rule=policy(d.getString("_bootik_action"),p)?:error("INVALID_BUSINESS_DRAFT")
  require(rule.id==e.eventId);p.remove(rule.idKey)
  return d.getString("_bootik_action")+"|"+d.getString("scopeStamp")+"|"+p.toString()
 }
 fun receipt(event:BootikScopedEvent,session:BootikSession,site:String,j:JSONObject):String{
  val d=JSONObject(event.payload);val action=d.getString("_bootik_action");val rule=policy(action,d.getJSONObject("payload"))?:error("INVALID_BUSINESS_DRAFT")
  require(rule.id==event.eventId&&d.getString("scopeStamp")==session.scopeStamp&&j.getString("app_id")=="BOOTIK"&&j.getString("organization_id")==event.organizationId&&j.getString("member_id")==event.memberId&&j.getString("site_id")==site&&j.getString("action")==action&&j.getString("state")=="acknowledged")
  val result=j.getJSONObject("result");require(!result.has("approval_state")&&result.getString(rule.resultKey)==rule.id)
  return "acknowledged"
 }
}
