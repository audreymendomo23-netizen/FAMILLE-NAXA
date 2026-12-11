package cm.naxa.duo.offline

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URI
import javax.net.ssl.HttpsURLConnection

fun interface NativeTaskSessionToken { suspend fun accessToken(scope:OutboxScope):String? }
// Explicit opt-in wrapper for an existing authenticated workspace; no token storage or synthetic fallback.
class NativeTaskHttpsHost(private val delegate:NativeWorkspaceHost,origin:String,private val credentials:NativeTaskSessionToken,private val clock:()->Long=System::currentTimeMillis):NativeTaskActionsHost,NativeWorkspaceHost by delegate{
 private val base=URI(origin).also{require(it.scheme=="https"&&it.host!=null&&it.userInfo==null&&it.rawQuery==null&&it.rawFragment==null&&it.path in listOf("","/"))}
 private suspend fun request(scope:OutboxScope,body:JSONObject?,cursor:String?=null):JSONObject?{
  if(cursor!=null&&(body!=null||!ScopedOutboxPolicy.canonicalId(cursor)))return null
  val permission=when(scope.appId){"naxa-hotel"->"hotel.tasks.read";"campus237"->"campus.tasks.read";else->return null}
  val initial=session.value?:return null
  fun allowed()=session.value?.let{it==initial&&it.scope==scope&&it.expiresAt>clock()&&permission in it.permissions}==true
  if(!allowed())return null
  val token=credentials.accessToken(scope)?:return null
  if(!allowed()||!Regex("^[A-Za-z0-9._-]{20,8192}$").matches(token))return null
  val payload=body?.toString()?.toByteArray(Charsets.UTF_8)
  if(payload!=null&&payload.size>512)return null
  return withContext(Dispatchers.IO){
   if(!allowed())return@withContext null
   val conn=base.resolve("/api/duo/task-actions"+(cursor?.let{"?limit=50&cursor="+it}?:"")).toURL().openConnection() as HttpsURLConnection
   try{
    conn.instanceFollowRedirects=false;conn.connectTimeout=10000;conn.readTimeout=15000;conn.useCaches=false
    conn.requestMethod=if(payload==null)"GET" else "POST"
    conn.setRequestProperty("Origin",base.scheme+"://"+base.rawAuthority)
    conn.setRequestProperty("Authorization","Bearer "+token)
    conn.setRequestProperty("X-Duo-Native","1")
    conn.setRequestProperty("X-Duo-Organization",scope.organizationId)
    conn.setRequestProperty("X-Duo-Site",scope.siteId)
    conn.setRequestProperty("X-Duo-Actor",scope.memberId)
    conn.setRequestProperty("X-Duo-Device",scope.deviceId)
    if(payload!=null){conn.doOutput=true;conn.setFixedLengthStreamingMode(payload.size);conn.setRequestProperty("Content-Type","application/json");conn.outputStream.use{it.write(payload)}}
    if(conn.responseCode!=200||!allowed()||conn.contentType?.substringBefore(';')!="application/json")return@withContext null
    val bytes=java.io.ByteArrayOutputStream()
    conn.inputStream.use{input->val buf=ByteArray(8192);while(true){val n=input.read(buf);if(n<0)break;if(bytes.size()+n>4000000)return@withContext null;bytes.write(buf,0,n)}}
    val result=JSONObject(bytes.toString("UTF-8"))
    if(!allowed()||result.optString("appId")!=scope.appId||result.optString("organizationId")!=scope.organizationId||result.optString("siteId")!=scope.siteId||result.optString("actorId")!=scope.memberId||result.optString("deviceId")!=scope.deviceId)return@withContext null
    result
   }finally{conn.disconnect()}
  }
 }
 override suspend fun taskActions(scope:OutboxScope):NativeTaskCatalogue?=taskActionsPage(scope,null)
 override suspend fun taskActionsPage(scope:OutboxScope,cursor:String?):NativeTaskCatalogue?{
  val b=request(scope,null,cursor)?:return null
  val rows=b.getJSONArray("rows");if(rows.length()>200)return null
  return NativeTaskCatalogue(scope,(0 until rows.length()).map{i->val t=rows.getJSONObject(i);val options=t.getJSONArray("options");require(options.length()<=200);NativeTaskRow(t.getString("id"),t.getString("kind"),t.getString("state"),t.getLong("version"),t.getLong("dueAt"),(0 until options.length()).map{j->val o=options.getJSONObject(j);NativeTaskOption(o.getString("action"),if(o.has("referenceId"))o.getString("referenceId") else null)})},if(b.has("nextCursor")&&!b.isNull("nextCursor"))b.getString("nextCursor") else null)
 }
 override suspend fun executeTask(scope:OutboxScope,command:NativeTaskCommand):NativeTaskReceipt?{
  val payload=JSONObject().put("taskId",command.taskId).put("eventId",command.eventId).put("expectedVersion",command.expectedVersion).put("action",command.action)
  command.referenceId?.let{payload.put("referenceId",it)}
  val b=request(scope,payload)?:return null
  return NativeTaskReceipt(scope,b.getString("taskId"),b.getString("eventId"),b.getString("state"),b.getLong("version"),b.getString("status"))
 }
}
