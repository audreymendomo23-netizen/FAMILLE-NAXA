package cm.naxa.bootik

import java.net.URL
import javax.net.ssl.HttpsURLConnection
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

data class BootikSite(val id:String,val name:String)
data class BootikSession(val token:String,val member:String,val organization:String,val role:String,val sites:List<BootikSite>,val expiresAt:Long,val refreshToken:String?=null,val requirePasswordChange:Boolean=false,val serverNow:Long=0,val offlineUntil:Long=expiresAt,val observedWall:Long=0,val observedElapsed:Long=0,val scopeStamp:String="legacy",val functionCode:String?=null) {
 private fun lease(now:Long,offline:Boolean):Boolean{if(serverNow==0L)return expiresAt>now;val elapsed=android.os.SystemClock.elapsedRealtime()-observedElapsed;return elapsed>=0&&now+5000>=observedWall+elapsed&&serverNow+elapsed<minOf(expiresAt,if(offline)offlineUntil else expiresAt)}
 // Configuration may stay alive until its lease expires, but may never access ERP or offline.
 fun sessionStillValid(now:Long=System.currentTimeMillis())=lease(now,false)
 fun permits(site:String,now:Long=System.currentTimeMillis())=!requirePasswordChange&&lease(now,false)&&sites.any{it.id==site}
 fun permitsOffline(site:String,now:Long=System.currentTimeMillis())=!requirePasswordChange&&lease(now,true)&&sites.any{it.id==site}
}
fun validBootikPassword(value:String):Boolean = value.codePointCount(0,value.length) in 8..64 && value.toByteArray(Charsets.UTF_8).size<=72 && value.any{!it.toString().matches(Regex("[\\u0009-\\u000D\\u0020\\u00A0\\u1680\\u2000-\\u200A\\u2028\\u2029\\u202F\\u205F\\u3000\\uFEFF]"))}
fun canonicalBootikSetupIdentifier(value:String):String? {val v=java.text.Normalizer.normalize(value.trim(),java.text.Normalizer.Form.NFKC).uppercase(java.util.Locale.ROOT);return v.takeIf{it.length in 5..49&&it.matches(Regex("BK-[A-Z0-9]+(?:-[A-Z0-9]+)*"))}}
object BootikAccess {
 fun valid(app:String,member:String,org:String,role:String,sites:List<String>,expiry:Long,now:Long)=
 app=="BOOTIK" && member.isNotBlank() && org.isNotBlank() && role in setOf("promoteur","manager","staff") && sites.isNotEmpty() && sites.all{it.isNotBlank()} && sites.distinct().size==sites.size && expiry>now
}
class BootikApi internal constructor(private val endpoint:String,private val installationId:String=java.util.UUID.randomUUID().toString(),private val offlineDao:BootikScopedDao?=null,private val networkAvailable:()->Boolean={true},private val fixtureRequest:(suspend (String,JSONObject,String?)->JSONObject)?) {
 constructor(endpoint:String,installationId:String=java.util.UUID.randomUUID().toString(),offlineDao:BootikScopedDao?=null,networkAvailable:()->Boolean={true}):this(endpoint,installationId,offlineDao,networkAvailable,null)
 private suspend fun request(action:String,body:JSONObject,token:String?=null):JSONObject=withContext(Dispatchers.IO){
  require(endpoint.startsWith("https://")){"API BOOTIK non configurée"}
  val url=URL(endpoint.trimEnd('/')+"/"+action)
  require(url.protocol=="https" && url.userInfo==null && url.query==null && url.ref==null)
  body.put("app_id","BOOTIK")
  fixtureRequest?.let{return@withContext it(action,body,token)}
  val conn=url.openConnection() as HttpsURLConnection
  try {
   conn.instanceFollowRedirects=false;conn.requestMethod="POST";conn.connectTimeout=10000;conn.readTimeout=10000;conn.doOutput=true
   conn.setRequestProperty("Content-Type","application/json");conn.setRequestProperty("Cache-Control","no-store")
   token?.let{conn.setRequestProperty("Authorization","Bearer "+it)}
   conn.outputStream.use{it.write(body.toString().toByteArray(Charsets.UTF_8))}
   if(action=="change-password"&&conn.responseCode==409)error("Identifiant indisponible")
   check(conn.responseCode in 200..299){"Requête refusée"}
   if(conn.responseCode==204) JSONObject() else JSONObject(conn.inputStream.bufferedReader().use{it.readText()})
  } finally {conn.disconnect()}
 }
 suspend fun login(identifier:String,password:String,remember:Boolean=false):BootikSession {
  require(identifier.isNotBlank()&&password.isNotBlank())
  return parse(request("login",JSONObject().put("identifier",identifier.trim()).put("password",password).put("remember_device",remember).put("installation_id",installationId).put("platform","android")))
 }
 suspend fun refresh(token:String):BootikSession {require(token.length>=20);return parse(request("refresh",JSONObject().put("refresh_token",token).put("installation_id",installationId)))}
 private fun parse(j:JSONObject):BootikSession {
  val sites=j.getJSONArray("sites");val list=(0 until sites.length()).map{val s=sites.getJSONObject(it);BootikSite(s.getString("id"),s.getString("name"))}
  val member=j.getString("member_id");val org=j.getString("organization_id");val role=j.getString("role");val expires=j.getLong("expires_at");val token=j.getString("access_token")
  require(BootikAccess.valid(j.getString("app_id"),member,org,role,list.map{it.id},expires,System.currentTimeMillis())&&token.length>=20)
  val serverNow=j.getLong("server_now");val offlineUntil=j.getLong("offline_until");val stamp=j.getString("scope_stamp");require(serverNow<expires&&offlineUntil in serverNow..expires&&stamp.matches(Regex("[0-9a-f]{32}")))
  require(!j.optBoolean("require_password_change",false)||j.isNull("refresh_token"))
  return BootikSession(token,member,org,role,list,expires,j.optString("refresh_token").takeIf{it.length>=20},j.optBoolean("require_password_change",false),serverNow,offlineUntil,System.currentTimeMillis(),android.os.SystemClock.elapsedRealtime(),stamp,j.optString("function_code").takeIf{role!="promoteur"&&BootikAccountCatalog.nativeFunctions.any{f->f.first==it}})
 }
 suspend fun onboarding(session:BootikSession)=request("onboarding-state",JSONObject(),session.token)
 suspend fun onboardingStep(session:BootikSession,payload:JSONObject)=request("onboarding-step",payload,session.token)
 suspend fun changePassword(session:BootikSession,current:String,next:String){require(validBootikPassword(next)&&current.isNotBlank()&&current!=next);request("change-password",JSONObject().put("current_password",current).put("new_password",next),session.token)}
 suspend fun completeSetup(session:BootikSession,identifier:String,password:String,confirmation:String){require(session.requirePasswordChange&&canonicalBootikSetupIdentifier(identifier)!=null&&validBootikPassword(password)&&password==confirmation);request("change-password",JSONObject().put("identifier",identifier).put("password",password).put("confirmation",confirmation),session.token)}
 suspend fun recovery(identifier:String){require(identifier.isNotBlank());request("recovery",JSONObject().put("identifier",identifier.trim()))}
 suspend fun logout(session:BootikSession){request("logout",JSONObject().put("refresh_token",session.refreshToken),session.token)}
 suspend fun forget(token:String){request("logout",JSONObject().put("refresh_token",token))}
 suspend fun operation(session:BootikSession,site:String,action:String,payload:JSONObject):JSONObject{
  require(session.permits(site)&&action in setOf("entitlement","trial","sale","support","support-cancel","catalog","payment-intent","payment-current","payment-status","payment-debit","team","activities","master-create","partners","dashboard","site-summary","stock-forecast","network-links","network-invitation","network-trade","network-delivery-document","count-batch","transfer-ship","transfer-receive","transfers","stock-template","stock-import-preview","stock-import-apply","stock-setup","stock-health","purchases","purchase-create","purchase-receive","purchase-pay","cash-state","cash-action","security-state","security-audit","admin-action","recovery-list","recovery-complete","member-request","member-requests","resource-state","resource-admin","approval-state","approval-admin","approval-own-state","approval-execute","notification-list","notification-read","notification-preference","business-overview","followup-list","followup-action","purchase-group-create","purchase-group-list","finance-state","finance-account-create","finance-post","objective-state","objective-create","charge-state","charge-action","attendance-state","attendance-record","crm-profiles","crm-profile-save","credit-state","credit-action","cash-receipts","crm-purchases","return-state","return-action","loyalty-state","loyalty-action","staff-state","staff-action","wheel-state","wheel-draft","support-state","support-message"))
  val cacheable=action in setOf("activities","cash-state","catalog","purchases","purchase-group-list","transfers","stock-health","stock-template","finance-state","objective-state","return-state","followup-list")
  val cacheMember=session.member+"@"+session.scopeStamp
  val cacheKey=site+"|read:"+action+":"+payload.toString()
  val dao=offlineDao
  if(!networkAvailable()&&dao!=null){
   require(session.permitsOffline(site)&&session.scopeStamp.matches(Regex("[0-9a-f]{32}"))){"Bail hors connexion expiré"}
   val policy=BootikBusinessDraft.policy(action,payload)
   if(policy!=null){
    val draft=JSONObject().put("_bootik_action",action).put("payload",JSONObject(payload.toString())).put("scopeStamp",session.scopeStamp)
    dao.enqueueBusiness(BootikScopedEvent(policy.id,session.organization,session.member,site,System.currentTimeMillis(),draft.toString()))
    error("OFFLINE_DRAFT_SAVED")
   }
   if(cacheable)dao.catalog(session.organization,cacheMember,cacheKey)?.let{return JSONObject(it.itemsJson)}
   error("Connexion nécessaire")
  }
  if(dao!=null&&action=="cash-action"&&BootikBusinessDraft.policy(action,payload)!=null){
   return BootikCashRecovery.submit(dao,session,site,payload){sale->
    request("operation",JSONObject().put("site_id",site).put("action",action).put("payload",sale),session.token)
   }
  }
  if(dao!=null&&session.scopeStamp.matches(Regex("[0-9a-f]{32}"))){
   val policy=BootikBusinessDraft.policy(action,payload)
   if(policy!=null){val draft=JSONObject().put("_bootik_action",action).put("payload",JSONObject(payload.toString())).put("scopeStamp",session.scopeStamp)
    if(dao.pendingBusiness(BootikScopedEvent(policy.id,session.organization,session.member,site,0,draft.toString())))error("OFFLINE_DRAFT_SAVED")
   }
  }
  val response=request("operation",JSONObject().put("site_id",site).put("action",action).put("payload",payload),session.token)
  require(response.getString("app_id")=="BOOTIK"&&response.getString("organization_id")==session.organization&&response.getString("member_id")==session.member&&response.getString("site_id")==site&&response.getString("action")==action&&response.getString("state")=="acknowledged")
  val result=response.getJSONObject("result")
  if(cacheable&&dao!=null&&session.permitsOffline(site)&&session.scopeStamp.matches(Regex("[0-9a-f]{32}")))try{dao.cache(BootikCatalogCache(session.organization,cacheMember,cacheKey,result.toString(),System.currentTimeMillis()))}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(_:Exception){}
  return result
 }

 // No offline replay: the server owns delivered quantities and retry semantics.
 suspend fun networkDeliveryDocument(session:BootikSession,site:String,activity:String,action:String,fields:JSONObject=JSONObject()):JSONObject{
  require(action in setOf("route-options","route-create","route-add","route-view","proof-register","document-issue","order-documents","logistics-issue","logistics-sign","logistics-verify","logistics-paper-upload","logistics-paper-read","logistics-discrepancy-report","document-profile-read","document-profile-save"))
  require(action!="document-issue"||!fields.has("fiscal")||fields.opt("fiscal")==false){"Émission fiscale indisponible"}
  require(!fields.has("fiscal")||fields.opt("fiscal")==false){"Émission fiscale indisponible"}
  return operation(session,site,"network-delivery-document",JSONObject(fields.toString()).put("activity_id",activity).put("kind",action))
 }

 suspend fun fetchCatalog(session:BootikSession,site:String):org.json.JSONArray{
  val all=org.json.JSONArray();val seen=HashSet<String>();var cursor:String?=null
  repeat(200){
   val result=operation(session,site,"catalog",JSONObject().apply{cursor?.let{put("cursor",it)}})
   val rows=result.getJSONArray("items");require(rows.length()<=500)
   for(i in 0 until rows.length()){val item=rows.getJSONObject(i);require(seen.add(item.getString("balance_id")));all.put(item)}
   if(result.has("next_cursor")&&result.isNull("next_cursor"))return all
   val next=result.getString("next_cursor");require(rows.length()>0&&next==rows.getJSONObject(rows.length()-1).getString("balance_id")&&next!=cursor);cursor=next
  };error("Catalogue trop volumineux")
 }
 suspend fun syncSale(session:BootikSession,site:String,event:BootikScopedEvent):String{
  require(session.permits(site)&&event.organizationId==session.organization&&event.memberId==session.member&&event.siteId==site&&event.state=="queued")
  val payload=JSONObject(event.payload)
  if(payload.has("_bootik_action")){
   require(payload.getString("scopeStamp")==session.scopeStamp)
   val action=payload.getString("_bootik_action");val body=payload.getJSONObject("payload");val rule=BootikBusinessDraft.policy(action,body)?:error("INVALID_BUSINESS_DRAFT");require(rule.id==event.eventId)
   val response=request("operation",JSONObject().put("site_id",site).put("action",action).put("payload",body),session.token)
   return BootikBusinessDraft.receipt(event,session,site,response)
  }
  require(payload.getString("idempotency_key")==event.eventId)
  val stock=payload.has("stock_kind");val grouped=!stock&&payload.has("item_id");val action=if(stock)"sync-stock" else if(grouped)"sync-item-sale" else "sync-sale"
  if(stock)require(payload.getString("stock_kind") in setOf("receipt","loss","count")&&session.role!="staff")
  val j=request("operation",JSONObject().put("site_id",site).put("action",action).put("payload",payload),session.token)
  val state=j.getString("state")
  require(BootikReceiptPolicy.valid(j.getString("app_id"),j.getString("organization_id"),j.getString("member_id"),j.getString("site_id"),j.getString("event_id"),j.getString("action"),state,event,action))
  if(state=="acknowledged")require(j.getJSONObject("result").getString(if(stock)"stock_event_id" else if(grouped)"sale_group_id" else "sale_id").isNotBlank())
  return state
 }
}
