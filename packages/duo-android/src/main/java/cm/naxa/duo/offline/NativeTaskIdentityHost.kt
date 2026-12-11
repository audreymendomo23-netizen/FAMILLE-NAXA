package cm.naxa.duo.offline

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URI
import javax.net.ssl.HttpsURLConnection

// Selected scope is not trusted until the server verifies the existing family bearer session.
data class NativeTaskIdentitySelection(val appId:String,val organizationId:String,val siteId:String)
fun interface NativeFamilyCredentialSource { suspend fun accessToken(selection:NativeTaskIdentitySelection):String? }
class NativeTaskIdentityHost(
 private val selection:NativeTaskIdentitySelection, origin:String, private val credentials:NativeFamilyCredentialSource,
 private val clock:()->Long=System::currentTimeMillis
):NativeWorkspaceHost{
 private val base=URI(origin).also{require(it.scheme=="https"&&it.host!=null&&it.userInfo==null&&it.rawQuery==null&&it.rawFragment==null&&it.path in listOf("","/"))}
 private val state=MutableStateFlow<NativeWorkspaceSession?>(null)
 override val session:StateFlow<NativeWorkspaceSession?> = state
 private var generation=0L
 private val permission=when(selection.appId){"naxa-hotel"->"hotel.tasks.read";"campus237"->"campus.tasks.read";else->error("APP")}
 init{require(ScopedOutboxPolicy.canonicalId(selection.organizationId)&&ScopedOutboxPolicy.canonicalId(selection.siteId))}
 @Synchronized fun revoke(){generation++;state.value=null}
 override suspend fun refresh(){
  val gen=synchronized(this){generation++;state.value=null;generation}
  val token=credentials.accessToken(selection)?:return
  if(!Regex("^[A-Za-z0-9._-]{20,8192}$").matches(token))return
  val verified=withContext(Dispatchers.IO){
   val conn=base.resolve("/api/duo/native-task-session").toURL().openConnection() as HttpsURLConnection
   try{
    conn.instanceFollowRedirects=false;conn.connectTimeout=10000;conn.readTimeout=15000;conn.useCaches=false
    conn.setRequestProperty("Origin",base.scheme+"://"+base.rawAuthority)
    conn.setRequestProperty("Authorization","Bearer "+token)
    conn.setRequestProperty("X-Duo-Native","1")
    conn.setRequestProperty("X-Duo-Organization",selection.organizationId)
    conn.setRequestProperty("X-Duo-Site",selection.siteId)
    if(conn.responseCode!=200||conn.contentType?.substringBefore(';')!="application/json")return@withContext null
    val out=java.io.ByteArrayOutputStream()
    conn.inputStream.use{input->val buf=ByteArray(4096);while(true){val n=input.read(buf);if(n<0)break;if(out.size()+n>16384)return@withContext null;out.write(buf,0,n)}}
    val b=JSONObject(out.toString("UTF-8"));val actor=b.getString("actorId");val device=b.getString("deviceId");val expires=b.getLong("expiresAt")
    val perms=b.getJSONArray("permissions")
    if(b.getString("appId")!=selection.appId||b.getString("organizationId")!=selection.organizationId||b.getString("siteId")!=selection.siteId||!ScopedOutboxPolicy.canonicalId(actor)||!ScopedOutboxPolicy.canonicalId(device)||expires<=clock()||perms.length()!=1||perms.getString(0)!=permission)return@withContext null
    NativeWorkspaceSession(OutboxScope(selection.appId,selection.organizationId,selection.siteId,actor,device),setOf(permission),expires)
   }finally{conn.disconnect()}
  }
  synchronized(this){if(generation==gen)state.value=verified}
 }
 suspend fun token(scope:OutboxScope):String?{
  val before=state.value?:return null
  if(before.scope!=scope||before.expiresAt<=clock())return null
  val token=credentials.accessToken(selection)
  return token?.takeIf{state.value==before&&before.expiresAt>clock()}
 }
 override suspend fun references(scope:OutboxScope)=emptyList<CommandV2>()
 override suspend fun send(command:CommandV2):CommandV2Receipt?=null
}
fun createNativeTaskIdentityWorkspace(selection:NativeTaskIdentitySelection,origin:String,credentials:NativeFamilyCredentialSource):NativeTaskActionsHost{
 val identity=NativeTaskIdentityHost(selection,origin,credentials)
 return NativeTaskHttpsHost(identity,origin,NativeTaskSessionToken(identity::token))
}
