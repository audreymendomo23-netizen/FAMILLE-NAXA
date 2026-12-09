package cm.naxa.kiosko

import java.security.MessageDigest
import java.util.Locale

data class NativeBillingScope(val orgId:String,val appId:String,val userId:String)
data class NativeBillingIntent(val id:String,val amount:String,val status:String,val verified:Boolean)
data class NativeBillingClaim(val id:String,val intentId:String,val provider:String,val reference:String,val amount:String,val status:String,val acknowledged:Boolean)
data class NativeBillingCommand(val id:String,val intentId:String,val provider:String,val reference:String,val amount:Long)
object NativeBillingPolicy{
 private val uuid=Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
 fun validId(s:String)=uuid.matches(s)
 fun validScope(s:NativeBillingScope)=listOf(s.orgId,s.appId,s.userId).all(::validId)
 fun validReference(r:String)=r.matches(Regex("^[A-Z0-9][A-Z0-9_-]{9,63}$"))&&!r.matches(Regex("^[0-9]+$"))
 fun validMoney(r:String)=r.matches(Regex("^[0-9]+$"))
 fun prepare(s:NativeBillingScope,intent:String,provider:String,reference:String,amount:Long):NativeBillingCommand{
  val ref=reference.trim().uppercase(Locale.ROOT)
  require(validScope(s)&&validId(intent)&&provider in listOf("OM","MTN")&&validReference(ref)&&amount in 1L..9007199254740991L)
  // Same canonical ASCII JSON array as the Web contract. Fields are restricted to UUIDs and safe reference alphabet.
  val payload=listOf("kiosko-billing-claim-v1",s.orgId,s.appId,s.userId,intent,provider,ref).joinToString(",","[",","){ "\""+it+"\"" }+amount.toString()+"]"
  val bytes=MessageDigest.getInstance("SHA-256").digest(payload.toByteArray(Charsets.UTF_8)).copyOf(16)
  bytes[6]=((bytes[6].toInt() and 15) or 128).toByte();bytes[8]=((bytes[8].toInt() and 63) or 128).toByte()
  val h=bytes.joinToString(""){String.format(Locale.ROOT,"%02x",it.toInt() and 255)}
  val event=listOf(h.substring(0,8),h.substring(8,12),h.substring(12,16),h.substring(16,20),h.substring(20)).joinToString("-")
  return NativeBillingCommand(event,intent,provider,ref,amount)
 }
 fun accepts(s:NativeBillingScope,c:NativeBillingCommand,r:Map<String,Any?>):Boolean{
  val n=r["amount"]
  return r["org_id"]==s.orgId&&r["app_id"]==s.appId&&r["actor"]==s.userId&&r["event_id"]==c.id&&r["intent_id"]==c.intentId&&r["provider"]==c.provider&&r["reference"]==c.reference&&(n is Int||n is Long)&&(n as Number).toLong()==c.amount&&r["status"]=="pending_manual_review"&&r["amount_matches"] is Boolean&&r["subscription_activated"]==false
 }
 fun acceptsAcknowledgement(s:NativeBillingScope,claim:String,r:Map<String,Any?>)=r["org_id"]==s.orgId&&r["app_id"]==s.appId&&r["actor"]==s.userId&&r["event_id"]==claim&&r["claim_id"]==claim&&validId(r["intent_id"].toString())&&r["status"]=="canonical_match_acknowledged"&&r["subscription_activated"]==false&&r["central_payment_mutated"]==false
}
