package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.*
import java.net.HttpURLConnection
import java.net.URI
import java.math.BigInteger
@Serializable data class FinanceScope(val siteId:String,val organizationId:String)
@Serializable data class FinanceCommand(val kind:String,val date:String,val reference:String,val nature:String?=null,val amountXaf:Long?=null)
@Serializable data class FinanceWireEvent(val eventId:String,val entryId:String,val expectedVersion:Int,val command:JsonObject)
@Serializable data class FinanceWireReceipt(val eventId:String,val siteId:String,val organizationId:String,val entryId:String,val version:Int,val sequence:String,val state:String,val posted:Boolean,val verifiedPayment:Boolean)
@Serializable data class FinanceWireCommand(val expectedVersion:Int,val payload:JsonObject)
@Serializable data class FinanceWireRow(val receipt:FinanceWireReceipt,val command:FinanceWireCommand)
@Serializable data class FinanceWirePage(val siteId:String,val organizationId:String,val events:List<FinanceWireRow>,val next:String,val hasMore:Boolean)
@Serializable data class FinanceReplicaEntry(val id:String,val date:String,val nature:String,val amountXaf:Long,val reference:String,val locked:Boolean=false,val version:Int=1,val lockReference:String?=null,val lockDate:String?=null)
@Serializable data class FinanceReplica(val scope:FinanceScope,val cursor:String="0",val entries:List<FinanceReplicaEntry> = emptyList())
object NativeFinanceSync {
 private val id=Regex("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
 private val sequence=Regex("0|[1-9][0-9]{0,18}")
 private val kinds=setOf("income","expense","budget","receivable","payable")
 private fun valid(s:FinanceScope)=id.matches(s.siteId)&&id.matches(s.organizationId)
 private fun cursor(s:String)=if(sequence.matches(s))s.toLongOrNull() else null
 private fun label(s:String?)=s!=null&&s.trim().length in 1..120
 private fun receipt(r:FinanceWireReceipt,s:FinanceScope)=r.siteId==s.siteId&&r.organizationId==s.organizationId&&id.matches(r.entryId)&&id.matches(r.eventId)&&(cursor(r.sequence)?:0)>0&&r.version>=1&&r.state=="acknowledged"&&!r.posted&&!r.verifiedPayment
 fun events(s:FarmState,scope:FinanceScope):List<FinanceWireEvent>?{
  if(!valid(scope))return null
  val out=mutableListOf<FinanceWireEvent>();val known=mutableSetOf<String>()
  for(c in s.outbox.filter{it.farmId==scope.siteId&&it.kind in setOf("sector.finance.record","sector.finance.lock")}){
   if(!id.matches(c.id)||!id.matches(c.entityId)||!Agriculture.date(c.date)||!label(c.reference))return null
   val p=when(c.kind){
    "sector.finance.record"->{if(!known.add(c.entityId)||c.expectedVersion!=0||c.type !in kinds||c.studioValue !in 1..9007199254740991L)return null;buildJsonObject{put("kind","record");put("date",c.date);put("nature",c.type);put("amountXaf",c.studioValue);put("reference",c.reference.trim())}}
    else->{if(c.entityId !in known||c.expectedVersion!=1)return null;buildJsonObject{put("kind","lock");put("date",c.date);put("reference",c.reference.trim())}}
   }
   out.add(FinanceWireEvent(c.id,c.entityId,c.expectedVersion,p))
  }
  return out
 }
 fun project(state:FinanceReplica,page:FinanceWirePage):FinanceReplica? {
  if(!valid(state.scope)||page.siteId!=state.scope.siteId||page.organizationId!=state.scope.organizationId||page.events.size>100||page.hasMore&&page.events.size!=100)return null
  var last=cursor(state.cursor)?:return null
  val entries=state.entries.toMutableList();val seen=mutableSetOf<String>()
  for(row in page.events){
   val r=row.receipt;val c=row.command;val p=c.payload
   if(!receipt(r,state.scope)||!seen.add(r.eventId)||r.version-1!=c.expectedVersion)return null
   val seq=cursor(r.sequence)?:return null;if(seq<=last)return null
   fun str(key:String)=p[key]?.let{it as? JsonPrimitive}?.takeIf{it.isString}?.contentOrNull
   val date=str("date")?:return null;val ref=str("reference")?:return null
   if(!Agriculture.date(date)||!label(ref))return null
   val i=entries.indexOfFirst{it.id==r.entryId}
   when(str("kind")){
    "record"->{val amount=(p["amountXaf"] as? JsonPrimitive)?.takeUnless{it.isString}?.longOrNull?:return null;val nature=str("nature")?:return null
     if(i>=0||r.version!=1||p.size!=5||nature !in kinds||amount !in 1..9007199254740991L||entries.any{it.reference.equals(ref.trim(),ignoreCase=true)})return null
     entries.add(FinanceReplicaEntry(r.entryId,date,nature,amount,ref.trim()))}
    "lock"->{if(i<0||p.size!=3||entries[i].locked||entries[i].version!=c.expectedVersion||date<entries[i].date)return null
     entries[i]=entries[i].copy(locked=true,version=r.version,lockReference=ref.trim(),lockDate=date)}
    else->return null
   };last=seq
  }
  if(cursor(page.next)!=last)return null
  return state.copy(cursor=page.next,entries=entries)
 }
 fun totals(state:FinanceReplica)=kinds.associateWith{k->state.entries.filter{it.nature==k}.fold(BigInteger.ZERO){n,e->n+BigInteger.valueOf(e.amountXaf)}.toString()}
 private fun request(base:String,token:String,path:String,payload:JsonObject):String{
  val uri=URI(base);require(uri.scheme=="http"&&uri.host=="127.0.0.1"&&uri.port>0&&uri.rawPath.isNullOrEmpty()&&uri.rawUserInfo==null&&uri.rawQuery==null&&uri.rawFragment==null&&token.isNotBlank())
  val c=URI(base+path).toURL().openConnection() as HttpURLConnection
  try{c.instanceFollowRedirects=false;c.connectTimeout=5000;c.readTimeout=10000;c.requestMethod="POST";c.doOutput=true;c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Authorization","Bearer "+token)
   c.outputStream.use{it.write(payload.toString().toByteArray(Charsets.UTF_8))};require(c.responseCode==200)
   return c.inputStream.use{input->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(1024);while(true){val n=input.read(buf);if(n<0)break;require(out.size()+n<=524288);out.write(buf,0,n)};out.toString("UTF-8")}
  }finally{c.disconnect()}
 }
 fun push(base:String,token:String,scope:FinanceScope,event:FinanceWireEvent):FinanceWireReceipt{
  require(valid(scope)&&id.matches(event.eventId)&&id.matches(event.entryId)&&event.expectedVersion>=0)
  val p=buildJsonObject{put("siteId",scope.siteId);put("eventId",event.eventId);put("entryId",event.entryId);put("expectedVersion",event.expectedVersion);put("command",event.command)}
  val r=Json.decodeFromString<FinanceWireReceipt>(request(base,token,"/v1/finance/push",p))
  require(receipt(r,scope)&&r.eventId==event.eventId&&r.entryId==event.entryId&&r.version-1==event.expectedVersion);return r
 }
 fun pull(base:String,token:String,state:FinanceReplica):FinanceReplica{
  require(valid(state.scope)&&cursor(state.cursor)!=null)
  val p=buildJsonObject{put("siteId",state.scope.siteId);put("after",state.cursor)}
  val page=Json.decodeFromString<FinanceWirePage>(request(base,token,"/v1/finance/pull",p))
  return requireNotNull(project(state,page))
 }
}
