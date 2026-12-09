package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.*
import java.net.URI
import java.net.HttpURLConnection
@Serializable data class CanonicalNativeCommand(val id:String,val entityId:String,val farmId:String,val kind:String,val expectedVersion:Int,val payload:JsonObject)
@Serializable data class CanonicalNativeReceipt(val siteId:String,val organizationId:String,val eventId:String,val revision:Int,val state:String,val paymentVerified:Boolean,val externalDeliveryVerified:Boolean)
@Serializable data class CanonicalNativeRead(val siteId:String,val organizationId:String,val revision:Int,val snapshot:JsonObject)
data class CanonicalNativePreflight(val commands:List<CanonicalNativeCommand>,val unsupported:List<String>){val ready get()=unsupported.isEmpty()}
object NativeCanonical {
 private val uuid=Regex("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
 private fun valid(s:FinanceScope)=uuid.matches(s.siteId)&&uuid.matches(s.organizationId)
 fun preflight(s:FarmState,siteId:String):CanonicalNativePreflight?{
  if(!uuid.matches(siteId))return null
  val commands=mutableListOf<CanonicalNativeCommand>();val unsupported=mutableListOf<String>()
  for(c in s.outbox.filter{it.farmId==siteId}){
   if(c.kind=="farm.create")continue
   val wire=convert(c);if(wire==null)unsupported.add(c.id)else commands.add(wire)
  }
  return CanonicalNativePreflight(commands,unsupported)
 }
 fun convert(c:FarmCommand):CanonicalNativeCommand?{
  if(!listOf(c.id,c.entityId,c.farmId).all{uuid.matches(it)}||c.expectedVersion<0)return null
  var kind=c.kind
  val p=when(c.kind){
   "plot.create"->buildJsonObject{put("name",c.name);put("areaM2",c.areaM2)}
   "cycle.create"->buildJsonObject{put("plotId",c.plotId);put("crop",c.crop);put("start",c.date)}
   "cycle.close"->buildJsonObject{put("end",c.date)}
   "event.record"->buildJsonObject{put("cycleId",c.cycleId);put("date",c.date);put("note",c.name);put("type",c.type);if(c.type!="observation"){put("quantity",c.quantity?:-1);put("unit",c.unit?:"")}}
   "offer.create"->buildJsonObject{put("lotId",c.lotId);put("title",c.name);put("quantityG",c.quantity?:-1);put("priceXafPerKg",c.priceXafPerKg)}
   "offer.cancel","order.cancel"->buildJsonObject{}
   "offer.close","order.deliver","order.cancelRemainder"->buildJsonObject{put("reference",c.reference)}
   "order.reserve"->buildJsonObject{put("offerId",c.offerId);put("buyerAlias",c.buyerAlias);put("quantityG",c.quantity?:-1)}
   "order.partial"->buildJsonObject{put("quantityG",c.quantity?:-1);put("reference",c.reference)}
   "sector.herd.create"->{kind="herd.create";buildJsonObject{put("name",c.name);put("species",c.crop);put("count",c.studioValue);put("date",c.date)}}
   "sector.herd.event","sector.fish.event"->{kind=c.kind.removePrefix("sector.");buildJsonObject{put("date",c.date);put("type",c.type);put("quantity",c.studioValue);put("note",c.reference)}}
   "sector.pond.create"->{kind="pond.create";buildJsonObject{put("name",c.name);put("areaM2",c.areaM2)}}
   "sector.fish.create"->{kind="fish.create";buildJsonObject{put("pondId",c.plotId);put("species",c.crop);put("count",c.studioValue);put("date",c.date)}}
   "sector.fish.close"->{kind="fish.close";buildJsonObject{put("date",c.date)}}
   "org.group.create"->{kind="group.create";buildJsonObject{put("name",c.name);put("capacity",c.studioValue)}}
   "org.member.add"->{kind="member.add";buildJsonObject{put("groupId",c.plotId);put("alias",c.name);put("reference",c.reference)}}
   "org.member.suspend","org.member.restore"->{kind=c.kind.removePrefix("org.");buildJsonObject{put("date",c.date);put("reference",c.reference)}}
   "org.pledge.create"->{kind="pledge.create";buildJsonObject{put("memberId",c.plotId);put("amountXaf",c.studioValue);put("purpose",c.name);put("due",c.date)}}
   "org.pledge.cancel"->{if(!Agriculture.date(c.date))return null;kind="pledge.cancel";buildJsonObject{put("date",c.date);put("reference",c.reference)}}
   "factory.batch.create"->{kind="batch.create";buildJsonObject{put("lotId",c.lotId);put("product",c.name);put("date",c.date);put("inputG",c.studioValue);put("outputG",c.studioSecond);put("reference",c.reference)}}
   "factory.batch.hold"->{kind="batch.hold";buildJsonObject{put("date",c.date);put("reference",c.reference)}}
   else->return null
  }
  return CanonicalNativeCommand(c.id,c.entityId,c.farmId,kind,c.expectedVersion,p)
 }
 private fun request(base:String,token:String,path:String,p:JsonObject):String{
  val u=URI(base);require(u.scheme=="http"&&u.host=="127.0.0.1"&&u.port>0&&u.rawPath.isNullOrEmpty()&&u.rawUserInfo==null&&u.rawQuery==null&&u.rawFragment==null&&token.isNotBlank())
  val c=URI(base+path).toURL().openConnection() as HttpURLConnection
  try{c.instanceFollowRedirects=false;c.connectTimeout=5000;c.readTimeout=15000;c.requestMethod="POST";c.doOutput=true;c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Authorization","Bearer "+token)
   c.outputStream.use{it.write(p.toString().toByteArray(Charsets.UTF_8))};require(c.responseCode==200)
   return c.inputStream.use{input->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(1024);while(true){val n=input.read(buf);if(n<0)break;require(out.size()+n<=4_000_000);out.write(buf,0,n)};out.toString("UTF-8")}
  }finally{c.disconnect()}
 }
 fun push(base:String,token:String,s:FinanceScope,revision:Int,c:CanonicalNativeCommand):CanonicalNativeReceipt{
  require(valid(s)&&revision in 0..1000&&c.farmId==s.siteId&&uuid.matches(c.id))
  val p=buildJsonObject{put("siteId",s.siteId);put("revision",revision);put("command",Json.encodeToJsonElement(CanonicalNativeCommand.serializer(),c))}
  val r=Json.decodeFromString<CanonicalNativeReceipt>(request(base,token,"/v1/canonical/push",p))
  require(r.siteId==s.siteId&&r.organizationId==s.organizationId&&r.eventId==c.id&&r.revision in 1..minOf(1000,revision+1)&&r.state=="acknowledged"&&!r.paymentVerified&&!r.externalDeliveryVerified);return r
 }
 fun recoverReceipt(base:String,token:String,s:FinanceScope,eventId:String):CanonicalNativeReceipt{
  require(valid(s)&&uuid.matches(eventId))
  val p=buildJsonObject{put("siteId",s.siteId);put("eventId",eventId)}
  val r=Json.decodeFromString<CanonicalNativeReceipt>(request(base,token,"/v1/canonical/receipt",p))
  require(r.siteId==s.siteId&&r.organizationId==s.organizationId&&r.eventId==eventId&&r.revision in 1..1000&&r.state=="acknowledged"&&!r.paymentVerified&&!r.externalDeliveryVerified);return r
 }
 fun session(base:String,token:String,s:FinanceScope):NativeSiteSession{
  require(valid(s));val r=Json.decodeFromString<NativeSiteSession>(request(base,token,"/v1/session",buildJsonObject{put("siteId",s.siteId)}))
  require(r.siteId==s.siteId&&r.organizationId==s.organizationId&&uuid.matches(r.actorId)&&r.role in setOf("administrator","field","finance","logistics","viewer")&&r.roleVersion>0&&r.active);return r
 }
 fun fieldView(base:String,token:String,s:FinanceScope):NativeFieldView{
  require(valid(s));val r=Json.decodeFromString<NativeFieldView>(request(base,token,"/v1/canonical/field",buildJsonObject{put("siteId",s.siteId)}))
  require(r.siteId==s.siteId&&r.organizationId==s.organizationId&&r.revision in 0..1000)
  require(listOf(r.herds,r.animalEvents,r.ponds,r.fishCycles,r.fishEvents).all{rows->rows.all{(it as? JsonObject)?.get("farmId")?.jsonPrimitive?.content==s.siteId}})
  return r
 }
 // Read-only candidate snapshot, never merge into Room. Native full replay parity is not established.
 fun read(base:String,token:String,s:FinanceScope):CanonicalNativeRead{
  require(valid(s));val r=Json.decodeFromString<CanonicalNativeRead>(request(base,token,"/v1/canonical/read",buildJsonObject{put("siteId",s.siteId)}))
  val farms=requireNotNull(r.snapshot["farms"] as? JsonArray);val events=requireNotNull(r.snapshot["outbox"] as? JsonArray)
  require(r.siteId==s.siteId&&r.organizationId==s.organizationId&&r.revision in 0..1000&&r.snapshot["schema"]?.jsonPrimitive?.intOrNull==1&&farms.size==1&&farms[0].jsonObject["id"]?.jsonPrimitive?.content==s.siteId&&events.size==r.revision)
  return r
 }
}
