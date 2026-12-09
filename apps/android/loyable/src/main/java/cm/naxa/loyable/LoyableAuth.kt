package cm.naxa.loyable
// Reprise du contrat NAXA SERVICES: action/app_code, compte interne, appareil et rotation.
import android.content.Context
import org.json.JSONObject
import java.net.URL
import java.util.UUID
import javax.net.ssl.HttpsURLConnection
internal data class NativeSite(val id:String,val name:String)
internal data class NativeRecovery(val id:String,val login:String,val name:String)
internal data class NativeCredential(val login:String,val password:String)
internal data class NativeSession(val member:String,val org:String,val role:String,val expiresAt:Long,val access:String,val refresh:String?,val device:String,val mustChange:Boolean,val legalAccepted:Boolean,val discoveryCompleted:Boolean=false,val tourCompleted:Boolean=false,val sites:List<NativeSite> = emptyList())
internal object NativeScope {
 fun valid(app:String,member:String,org:String,role:String,expiry:Long,now:Long)=app=="LOYABLE"&&member.isNotBlank()&&org.isNotBlank()&&role in setOf("owner","manager","concierge","associate","tenant","publisher","support")&&expiry>now
}
/** Local fail-closed preflight; server authorization remains authoritative. */
internal fun nativeBusinessSessionValid(s:NativeSession,now:Long=System.currentTimeMillis()):Boolean =
 !s.mustChange&&s.expiresAt>now&&(s.role=="owner"||s.discoveryCompleted&&s.tourCompleted)
internal fun validRefresh(token:String)=token.isNotEmpty()&&token.length<=3000&&!token.any{it.isWhitespace()}
internal class AuthFailure(val status:Int):IllegalStateException("request_failed")
// NAXA AuthRepository restore principle: transient failures do not erase encrypted credentials.
internal object SessionRestorePolicy { fun retryable(e:Exception)= e is java.io.IOException || (e is AuthFailure && (e.status==429 || e.status in 500..599)) }
internal class LoyableAuth(private val context:Context,private val endpoint:String=BuildConfig.LOYABLE_AUTH_URL,private val publicKey:String=BuildConfig.LOYABLE_PUBLIC_KEY,private val connectionFactory:(URL)->HttpsURLConnection={it.openConnection() as HttpsURLConnection}){
 private val prefs=context.getSharedPreferences("loyable_installation",Context.MODE_PRIVATE)
 private val installation=prefs.getString("id",null)?:UUID.randomUUID().toString().also{check(prefs.edit().putString("id",it).commit())}
 private fun device()=JSONObject().put("installation_id",installation).put("platform","android").put("label",android.os.Build.MODEL)
 fun beginActivation(identifier:String,code:String):JSONObject{
  val id=canonicalActivationLogin(identifier)
  require(id!=null&&code.matches(Regex("[0-9]{6}")))
  return request("activation_begin",JSONObject().put("identifier",id).put("code",code))
 }
 fun completeActivation(ticket:String,identifier:String,password:String,confirmation:String):JSONObject{
  val id=canonicalActivationLogin(identifier)
  require(ticket.matches(Regex("[a-f0-9]{64}"))&&id!=null&&validActivationPassword(password)&&password==confirmation)
  return request("activation_complete",JSONObject().put("ticket",ticket).put("fields",JSONObject().put("identifier",id).put("password",password).put("confirmation",confirmation)))
 }
 fun login(identifier:String,password:String,remember:Boolean):NativeSession{
  require(canonicalActivationLogin(identifier)!=null&&password.isNotBlank())
  return parse(request("login",JSONObject().put("identifier",canonicalActivationLogin(identifier)).put("password",password).put("remember_device",remember)))
 }
 fun refresh(token:String):NativeSession{require(validRefresh(token));return parse(request("refresh",JSONObject().put("refresh_token",token).put("remember_device",true)))}
 fun recovery(identifier:String,note:String){require(identifier.isNotBlank());check(request("request_recovery",JSONObject().put("identifier",identifier.trim().uppercase()).put("request_note",note.take(500))).optBoolean("accepted"))}
 fun changePassword(session:NativeSession,current:String,next:String,remember:Boolean):NativeSession{
  require(current.isNotBlank()&&next.length in 10..256)
  return parse(request("change_password",JSONObject().put("current_password",current).put("new_password",next).put("refresh_token",session.refresh).put("remember_device",remember),session.access))
 }
 fun legalDocuments(token:String,locale:String):org.json.JSONArray=request("get_legal_documents",JSONObject().put("locale",locale),token).getJSONArray("documents")
 fun acceptLegal(token:String,kind:String,version:String,locale:String){check(request("accept_legal_document",JSONObject().put("kind",kind).put("version",version).put("locale",locale).put("accepted",true),token).optBoolean("accepted"))}
 fun onboard(token:String,step:String){val r=request("complete_onboarding_step",JSONObject().put("step",step),token);check(r.optBoolean("completed")&&r.optString("step")==step)}
 fun verifyPinReset(token:String,password:String){require(password.isNotBlank()&&password.length<=256);check(request("verify_pin_reset",JSONObject().put("current_password",password),token).optBoolean("verified"))}
 fun provisionMember(s:NativeSession,name:String,role:String,sites:List<String>):NativeCredential{
  require(s.role=="owner"&&nativeBusinessSessionValid(s)&&name.isNotBlank()&&name.length<=120&&role in setOf("manager","concierge","associate")&&sites.isNotEmpty()&&sites.distinct().size==sites.size&&sites.all{site->runCatching{UUID.fromString(site)}.isSuccess})
  val r=request("provision_member",JSONObject().put("organization_id",s.org).put("display_name",name).put("role_code",role).put("site_ids",org.json.JSONArray(sites)),s.access)
  val login=r.getString("login_id");val password=r.getString("temporary_password")
  require(login.matches(Regex("LY-[A-Z0-9]{4,12}"))&&password.length in 10..256&&r.optBoolean("require_password_change"))
  return NativeCredential(login,password)
 }
 fun recoveryRequests(s:NativeSession):List<NativeRecovery>{
  require(s.role in setOf("owner","support")&&nativeBusinessSessionValid(s))
  val rows=request("list_recovery_requests",JSONObject(),s.access).getJSONArray("requests")
  return (0 until rows.length()).map{val r=rows.getJSONObject(it);val login=r.getString("login_id");require(login.matches(Regex("LY-[A-Z0-9]{4,12}")));NativeRecovery(r.getString("id"),login,r.getString("display_name"))}
 }
 fun completeRecovery(s:NativeSession,target:NativeRecovery,note:String):NativeCredential{
  require(s.role in setOf("owner","support")&&nativeBusinessSessionValid(s)&&note.length in 10..500)
  val r=request("complete_recovery",JSONObject().put("request_id",target.id).put("identity_check_note",note),s.access)
  val password=r.getString("temporary_password");require(password.length in 10..256&&r.optBoolean("require_password_change"))
  return NativeCredential(target.login,password)
 }
 private fun billingAmount(plan:String,units:Int,cadence:String):Long{
  require(units>=0&&plan in setOf("legacy","access","premium")&&cadence in setOf("monthly","annual"))
  val n=units.toLong()
  val monthly=if(plan=="legacy")n*1000L else (minOf(n,5L)*500L+minOf(maxOf(n-5L,0L),15L)*400L+minOf(maxOf(n-20L,0L),30L)*300L+maxOf(n-50L,0L)*250L)*(if(plan=="premium")2L else 1L)
  return monthly*(if(cadence=="annual")10L else 1L)
 }
 fun billing(s:NativeSession,action:String,body:JSONObject=JSONObject()):JSONObject{
  require(s.role=="owner"&&nativeBusinessSessionValid(s)&&action in setOf("billing_status","billing_enable_free","billing_create_intent","billing_referral_code","billing_attach_referral","billing_declare_credit","billing_reminder_read"))
  val r=request(action,body,s.access)
  if(action=="billing_enable_free")require(r.optBoolean("activated"))
  if(action=="billing_status"&&r.optBoolean("configured")){
   val rooms=r.getInt("rooms");val plan=if(r.optString("catalogue_version")=="marginal-v1")r.getString("paid_plan") else "legacy";require(rooms>=0&&r.getLong("monthly_amount")==billingAmount(plan,rooms,"monthly"));if(r.optBoolean("free_active"))require(!r.optBoolean("active"))
   if(r.optString("catalogue_version")=="marginal-v1"){for(tier in listOf("access","premium")){val q=r.getJSONObject("plan_quotes").getJSONObject(tier);require(q.getLong("monthly")==billingAmount(tier,rooms,"monthly"));if(!q.isNull("annual"))require(q.getLong("annual")==billingAmount(tier,rooms,"annual"))}}
  }
  if(action=="billing_create_intent"){
   val i=r.getJSONObject("intent");val count=i.getInt("rooms");val cadence=i.getString("cadence")
   val plan=i.optString("plan","legacy");val version=if(plan=="legacy")"legacy-v1" else "marginal-v1"
   require(count>0&&plan in setOf("legacy","access","premium")&&i.optString("tariff_version",if(plan=="legacy")"legacy-v1" else "")==version&&(!body.has("plan")||body.getString("plan")==plan)&&i.getInt("unit_price")== (if(plan=="access")500 else 1000))
   require(cadence in setOf("monthly","annual")&&i.getLong("amount")==billingAmount(plan,count,cadence)&&i.getString("status") in setOf("pending","confirmed","cancelled","refunded"))
  }
  return r
 }
 fun receiptHistory(s:NativeSession,offset:Int):org.json.JSONArray{
  require(s.role in setOf("owner","tenant","manager")&&!s.mustChange&&(s.role=="owner"||s.discoveryCompleted&&s.tourCompleted)&&s.expiresAt>System.currentTimeMillis()&&offset in 0..1000000)
  val a=request("property_receipt_list",JSONObject().put("offset",offset),s.access).getJSONArray("documents");require(a.length()<=50);return a
 }
 fun receipt(s:NativeSession,lookup:String):JSONObject{
  require(s.role in setOf("owner","tenant","manager")&&!s.mustChange&&(s.role=="owner"||s.discoveryCompleted&&s.tourCompleted)&&s.expiresAt>System.currentTimeMillis())
  UUID.fromString(lookup)
  val r=request("property_receipt",JSONObject().put("lookup_id",lookup),s.access).getJSONObject("receipt")
  require(r.getString("lookup_id")==lookup&&r.getInt("template_version")==1);return r
 }
 fun property(s:NativeSession,operation:String,input:JSONObject=JSONObject()):JSONObject{
  require((s.role=="owner"||s.role=="manager"||(s.role=="concierge"&&operation in setOf("supervision_tasks","supervision_task_state"))||(s.role=="support"&&operation=="architecture_entitlement_set")||(s.role=="associate"&&operation in setOf("associate_view","associate_proof_get","associate_notification_read"))||(s.role=="tenant"&&operation in setOf("bulk_list","declare_rent","contract_get","read_rent_reminder","proof_put","proof_get","submit_lease_request","n5_dossiers","n5_maintenance_list","n5_maintenance_create","n5_maintenance_similar")))&&!s.mustChange&&(s.role=="owner"||s.discoveryCompleted&&s.tourCompleted)&&s.expiresAt>System.currentTimeMillis())
  val r=request("property_workspace",JSONObject().put("operation",operation).put("input",input),s.access)
  require(r.optBoolean("ok"));return r.getJSONObject("data")
 }
 /** Own profile only: operation and identity are derived from the authenticated role, never user input. */
 fun ownProfile(s:NativeSession,action:String,content:String?=null):JSONObject{
  require(s.role in setOf("owner","tenant")&&!s.mustChange&&(s.role=="owner"||s.discoveryCompleted&&s.tourCompleted)&&s.expiresAt>System.currentTimeMillis())
  require(action in setOf("get","put","delete"))
  require(if(action=="put")content!=null&&content.length in 4..349528&&content.matches(Regex("[A-Za-z0-9+/]+={0,2}")) else content==null)
  val input=JSONObject();if(content!=null)input.put("content",content)
  val r=request("property_workspace",JSONObject().put("operation",s.role+"_profile_"+action).put("input",input),s.access)
  require(r.optBoolean("ok"));return r.getJSONObject("data")
 }
 fun transverse(s:NativeSession,operation:String,input:JSONObject=JSONObject()):JSONObject{
  require(operation.startsWith("n6_")&&!s.mustChange&&(s.role=="owner"||s.discoveryCompleted&&s.tourCompleted)&&s.expiresAt>System.currentTimeMillis())
  val r=request("property_workspace",JSONObject().put("operation",operation).put("input",input),s.access)
  require(r.optBoolean("ok"));return r.getJSONObject("data")
 }
 fun b5PublicMarketplace(input:JSONObject):JSONObject{
  val r=request("n5_marketplace_public",JSONObject().put("input",input));require(r.optBoolean("ok"));return r.getJSONObject("data")
 }
 fun marketPublicDetail(id:String,event:String):JSONObject{UUID.fromString(id);UUID.fromString(event);val r=request("n5_marketplace_detail",JSONObject().put("input",JSONObject().put("listing_id",id).put("event_id",event)));require(r.optBoolean("ok"));return r.getJSONObject("data")}
 fun marketPublicPhoto(id:String,photo:String?=null):JSONObject{UUID.fromString(id);val input=JSONObject().put("listing_id",id);if(photo!=null){UUID.fromString(photo);input.put("photo_id",photo)};val r=request("n6_public_photo",JSONObject().put("input",input));require(r.optBoolean("ok"));return r.getJSONObject("data")}
 fun marketPublicProposal(input:JSONObject):JSONObject{val r=request("n6_market_proposal",JSONObject().put("input",input));require(r.optBoolean("ok"));return r.getJSONObject("data")}
 fun marketOwner(s:NativeSession,operation:String,input:JSONObject=JSONObject()):JSONObject{
 require(s.role=="owner"&&operation in setOf("n5_listing_list","n5_listing_configure","n5_listing_edit","n5_listing_stats","n6_market_proposals","n6_market_decide")&&!s.mustChange&&(s.role=="owner"||s.discoveryCompleted&&s.tourCompleted)&&s.expiresAt>System.currentTimeMillis());val r=request("property_workspace",JSONObject().put("operation",operation).put("input",input),s.access);require(r.optBoolean("ok"));return r.getJSONObject("data")
 }
 fun b5Page(s:NativeSession,operation:String,input:JSONObject):JSONObject{
  require(b5PageAllowed(s.role,operation)&&!s.mustChange&&(s.role=="owner"||s.discoveryCompleted&&s.tourCompleted)&&s.expiresAt>System.currentTimeMillis())
  val r=request("property_workspace",JSONObject().put("operation",operation).put("input",input),s.access)
  require(r.optBoolean("ok"));return r.getJSONObject("data")
 }
 fun syncReminderRead(s:NativeSession,event:ReminderReadEvent):JSONObject{
  require(s.role=="owner"&&!s.mustChange&&(s.role=="owner"||s.discoveryCompleted&&s.tourCompleted)&&s.expiresAt>System.currentTimeMillis()&&event.org==s.org&&event.member==s.member&&event.device==s.device)
  return request("sync_reminder_read",JSONObject().put("event_id",event.eventId).put("deadline",event.deadline),s.access)
 }
 fun operatorSetup(s:NativeSession):JSONObject{
  requireOperator(s)
  val r=request("operator_mfa_setup",JSONObject(),s.access);val factors=r.getJSONArray("factors");require(factors.length()>0)
  for(i in 0 until factors.length())UUID.fromString(factors.getJSONObject(i).getString("id"))
  if(r.getBoolean("enrollment_required"))require(r.getString("secret").matches(Regex("[A-Z2-7]+=*",RegexOption.IGNORE_CASE)))
  return r
 }
 fun operatorVerify(s:NativeSession,factor:String,code:String):NativeSession{
  requireOperator(s);UUID.fromString(factor);require(code.matches(Regex("[0-9]{6}")))
  val next=parse(request("operator_mfa_verify",JSONObject().put("factor_id",factor).put("code",code),s.access))
  require(next.role=="support"&&next.member==s.member&&next.org==s.org&&next.device==s.device&&!next.mustChange)
  return next
 }
 fun provisionOwner(s:NativeSession,org:String,name:String,note:String):NativeCredential{
  requireOperator(s);require(org.trim().length in 1..160&&name.trim().length in 1..120&&note.trim().length in 10..500)
  val r=request("provision_owner",JSONObject().put("organization_name",org.trim()).put("display_name",name.trim()).put("identity_check_note",note.trim()),s.access)
  val login=r.getString("login_id");val pw=r.getString("temporary_password");require(login.matches(Regex("LY-[A-Z0-9]{4,12}"))&&pw.length in 10..256&&r.getBoolean("require_password_change"))
  return NativeCredential(login,pw)
 }
 fun referralReview(s:NativeSession,identifier:String):JSONObject{
  requireOperator(s);require(identifier.matches(Regex("LY-[A-Z0-9]{4,12}")))
  val r=request("billing_referral_review",JSONObject().put("identifier",identifier),s.access)
  require(r.getString("state") in setOf("none","pending","review","qualified","invalidated"));r.getJSONArray("reward_reviews")
  return r
 }
 fun stickerFunding(s:NativeSession,identifier:String,mode:String,note:String){
  requireOperator(s);require(identifier.matches(Regex("LY-[A-Z0-9]{4,12}"))&&mode in setOf("owner","naxa")&&note.trim().length in 10..500)
  check(request("sticker_funding_set",JSONObject().put("identifier",identifier).put("funding_mode",mode).put("verification_note",note),s.access).getBoolean("saved"))
 }
 private fun requireOperator(s:NativeSession){require(s.role=="support"&&!s.mustChange&&(s.role=="owner"||s.discoveryCompleted&&s.tourCompleted)&&s.expiresAt>System.currentTimeMillis())}
 fun tenantAction(s:NativeSession,action:String,body:JSONObject=JSONObject()):JSONObject{
  val allowed=if(s.role=="owner")setOf("tenant_create","tenant_invite","tenant_list","tenant_membership_end","landlord_qr_status","landlord_qr_generate","landlord_qr_rotate","landlord_qr_revoke")else if(s.role=="tenant")setOf("tenant_memberships","tenant_membership_accept","tenant_membership_decline","tenant_membership_end")else emptySet()
  require(nativeBusinessSessionValid(s)&&action in allowed)
  val r=request(action,body,s.access)
  if(action=="tenant_create")require(r.getString("login_id").matches(Regex("LY-[A-Z0-9]{4,12}"))&&r.getString("temporary_password").length in 10..256&&r.getBoolean("require_password_change"))
  if(action=="tenant_invite")check(r.getBoolean("invited"))
  if(action.startsWith("landlord_qr_")){
   if(!r.isNull("code"))UUID.fromString(r.getString("code"))
   val mode=r.getString("funding_mode");require(mode in setOf("owner","naxa","unconfirmed"))
   require(if(mode=="owner")!r.isNull("sticker_name")&&r.getString("sticker_name").isNotBlank()&&r.getString("sticker_name").length<=160 else r.isNull("sticker_name"))
  }
  if(action.startsWith("tenant_membership_"))check(r.getBoolean("changed"))
  return r
 }
 fun logout(token:String){request("logout",JSONObject(),token)}
 private fun parse(j:JSONObject):NativeSession{
  val a=j.getJSONObject("account");val member=a.getString("member_id");val org=a.getString("organization_id");val role=a.getString("role_code")
  val ttl=j.getLong("expires_in");require(ttl in 1..86400)
  val now=System.currentTimeMillis();val expiry=now+ttl*1000
  require(NativeScope.valid(j.getString("app_code").uppercase(),member,org,role,expiry,now))
  val sites=a.getJSONArray("active_site_ids");val ids=(0 until sites.length()).map{sites.getString(it)}
  require(ids.all{it.isNotBlank()}&&ids.distinct().size==ids.size)
  val access=j.getString("access_token");val refresh=j.getString("refresh_token");val device=j.getString("device_id")
  require(access.length>=20&&validRefresh(refresh)&&device.isNotBlank())
  val legal=a.optJSONArray("accepted_legal_documents");val versions=(0 until (legal?.length()?:0)).map{legal!!.getString(it)}
  val named=a.optJSONArray("active_sites")
  val allowed=(0 until (named?.length()?:0)).map{val x=named!!.getJSONObject(it);NativeSite(x.getString("id"),x.getString("name"))}.filter{it.id in ids&&it.name.isNotBlank()}.distinctBy{it.id}
  return NativeSession(member,org,role,expiry,access,refresh,device,j.getBoolean("require_password_change"),"terms:2026-11-v1" in versions&&"privacy:2026-11-v1" in versions,a.optBoolean("discovery_completed"),a.optBoolean("tour_completed"),allowed)
 }
 private fun request(action:String,body:JSONObject,token:String?=null):JSONObject{
  require(endpoint.startsWith("https://")&&publicKey.isNotBlank())
  val url=URL(endpoint);require(url.protocol=="https"&&url.userInfo==null&&url.query==null&&url.ref==null)
  val c=connectionFactory(url)
  try{c.instanceFollowRedirects=false;c.requestMethod="POST";c.connectTimeout=10000;c.readTimeout=10000;c.doOutput=true;c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Cache-Control","no-store");c.setRequestProperty("apikey",publicKey);c.setRequestProperty("Authorization","Bearer "+(token?:publicKey))
   val bytes=body.put("action",action).put("app_code","loyable").put("device",device()).toString().toByteArray(Charsets.UTF_8);c.setFixedLengthStreamingMode(bytes.size);c.outputStream.use{it.write(bytes)}
   if(c.responseCode !in 200..299)throw AuthFailure(c.responseCode)
   return if(c.responseCode==204)JSONObject() else JSONObject(c.inputStream.bufferedReader().use{it.readText()}.ifBlank{"{}"})
  }finally{c.disconnect()}
 }
}
