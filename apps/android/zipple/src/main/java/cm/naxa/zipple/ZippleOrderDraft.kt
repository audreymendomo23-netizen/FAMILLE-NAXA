package cm.naxa.zipple

import org.json.JSONObject
import java.security.MessageDigest

internal data class ZippleOrderDraft(val cart:Map<String,Int>,val channel:String,val requestId:String,val savedAt:Long,val uncertain:Boolean=false)
internal object ZippleOrderDraftPolicy {
 const val TTL=24*60*60*1000L
 private fun validId(id:String)=id.matches(Regex("[A-Za-z0-9_-]{1,128}"))&&id !in setOf("__proto__","prototype","constructor")
 fun scope(org:String,member:String,site:String):String{
  require(listOf(org,member,site).all{it.isNotBlank()})
  val bytes=MessageDigest.getInstance("SHA-256").digest(listOf("ZIPPLE-order-v1",org,member,site).joinToString(""){it.length.toString()+":"+it}.toByteArray(Charsets.UTF_8))
  return bytes.joinToString(""){"%02x".format(it.toInt() and 255)}
 }
 fun encode(d:ZippleOrderDraft):String{
  require(d.channel in setOf("counter","takeaway","table")&&validId(d.requestId)&&d.savedAt>0&&d.cart.size<=500&&d.cart.all{validId(it.key)&&it.value in 1..1000})
  return JSONObject().put("version",1).put("cart",JSONObject(d.cart)).put("channel",d.channel).put("request_id",d.requestId).put("saved_at",d.savedAt).put("uncertain",d.uncertain).toString()
 }
 fun decode(raw:String,now:Long):ZippleOrderDraft?{
  require(raw.length<=128000)
  val j=JSONObject(raw)
  require(j.getInt("version")==1&&j.keys().asSequence().toSet()==setOf("version","cart","channel","request_id","saved_at","uncertain"))
  val values=j.getJSONObject("cart")
  val cart=values.keys().asSequence().associateWith{key->val n=values.get(key);require(n is Number&&n.toDouble()%1.0==0.0&&n.toDouble() in 1.0..1000.0);n.toInt()}
  val draft=ZippleOrderDraft(cart,j.getString("channel"),j.getString("request_id"),j.getLong("saved_at"),j.getBoolean("uncertain"))
  encode(draft)
  // An uncertain send must never disappear just because the normal draft TTL elapsed.
  if(!draft.uncertain&&(draft.savedAt>now||now-draft.savedAt>TTL))return null
  return draft
 }
}
