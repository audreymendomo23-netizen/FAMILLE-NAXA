package cm.naxa.kiosko

// Native counterpart of Web treasury-contract.mjs; no endpoint or credential.
data class TreasuryScope(val orgId:String,val appId:String,val siteId:String,val userId:String)
data class TreasuryCommand(val eventId:String,val kind:String,val network:String?,val amount:Long,val version:Long,val varianceReason:String?=null)
data class TreasuryReceipt(val orgId:String,val appId:String,val siteId:String,val actor:String,val eventId:String,val kind:String,val network:String?,val amount:Long,val expectedVersion:Long,val resultVersion:Long,val status:String,val cash:Long,val om:Long,val mtn:Long,val open:Boolean,val counted:Long?,val variance:Long?,val varianceReason:String?=null)
object TreasuryContract{
 val reasons=listOf("count_error","cash_missing","cash_surplus","unrecorded_operation","investigation_pending")
 private const val MAX=9007199254740991L
 private val uuid=Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
 fun valid(s:TreasuryScope,c:TreasuryCommand):Boolean{
  if(!listOf(s.orgId,s.appId,s.siteId,s.userId,c.eventId).all{uuid.matches(it)}||c.amount !in 0L..MAX||c.version !in 0L until MAX)return false
  if(c.varianceReason!=null&&(c.kind!="close"||c.varianceReason !in reasons))return false
  return when(c.kind){"open"->c.network==null&&c.amount==0L;"close"->c.network==null;"deposit","withdrawal","supply"->c.network in listOf("OM","MTN")&&c.amount>0;else->false}
 }
 fun accepts(s:TreasuryScope,c:TreasuryCommand,r:TreasuryReceipt):Boolean{
  if(!valid(s,c)||r.orgId!=s.orgId||r.appId!=s.appId||r.siteId!=s.siteId||r.actor!=s.userId||r.eventId!=c.eventId||r.kind!=c.kind||r.network!=c.network||r.amount!=c.amount||r.expectedVersion!=c.version||r.resultVersion!=c.version+1||r.status!="recorded_unverified"||listOf(r.cash,r.om,r.mtn).any{it !in 0L..MAX})return false
  if(r.varianceReason!=c.varianceReason||c.kind=="close"&&((r.variance==0L)!=(c.varianceReason==null)))return false
  return if(c.kind=="close")!r.open&&r.counted==c.amount&&r.variance==c.amount-r.cash else r.open&&r.counted==null&&r.variance==null
 }
}
