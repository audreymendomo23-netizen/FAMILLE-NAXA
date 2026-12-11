package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
import java.net.URL
import javax.net.ssl.HttpsURLConnection
@Serializable data class NativeLandCriteria(val city:String,val maxRent:Long?,val offset:Int,val consent:Boolean)
@Serializable data class NativeLandResult(val id:String,val title:String,val city:String,val rent:Long,val revision:Int,val property_type:String)
@Serializable data class NativeLandPage(val rows:List<NativeLandResult>,val has_more:Boolean,val next_offset:Int?,val source:String,val status:String,val agriculturalSuitabilityVerified:Boolean)
object NativeLandSearch{
 private val codec=Json{ignoreUnknownKeys=false;encodeDefaults=true}
 private val uuid=Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
 fun criteria(city:String,budget:String,offset:Int,consent:Boolean):NativeLandCriteria?{
  val rent=budget.trim().takeIf{it.isNotEmpty()}?.toLongOrNull()
  if(!consent||city.trim().length !in 1..120||offset !in 0..999980||offset%20!=0||budget.isNotBlank()&&(rent==null||rent !in 1..1000000000L))return null
  return NativeLandCriteria(city.trim(),rent,offset,true)
 }
 fun parse(raw:String,offset:Int):NativeLandPage?=runCatching{
  if(raw.length>524288)return null
  val p=codec.decodeFromString<NativeLandPage>(raw)
  p.takeIf{it.source=="loyable"&&it.status=="public_search"&&!it.agriculturalSuitabilityVerified&&it.rows.size<=20&&it.rows.map{r->r.id}.distinct().size==it.rows.size&&(if(it.has_more)it.next_offset==offset+20 else it.next_offset==null)&&it.rows.all{r->uuid.matches(r.id)&&r.title.trim().length in 1..240&&r.city.trim().length in 1..120&&r.rent in 0..1000000000L&&r.revision>=1&&r.property_type=="terrain"}}
 }.getOrNull()
 fun search(criteria:NativeLandCriteria,endpoint:String=BuildConfig.LAND_SEARCH_URL):NativeLandPage?=runCatching{
  if(!Regex("https://[A-Za-z0-9.-]+/land-search").matches(endpoint)||this.criteria(criteria.city,criteria.maxRent?.toString()?:"",criteria.offset,criteria.consent)!=criteria)return null
  val conn=URL(endpoint).openConnection() as HttpsURLConnection
  try{
   conn.instanceFollowRedirects=false;conn.connectTimeout=10000;conn.readTimeout=10000;conn.useCaches=false;conn.requestMethod="POST";conn.doOutput=true;conn.setRequestProperty("Content-Type","application/json");conn.outputStream.use{it.write(codec.encodeToString(criteria).toByteArray(Charsets.UTF_8))}
   if(conn.responseCode!=200||conn.contentType?.contains("application/json")!=true)return null
   val raw=conn.inputStream.use{input->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(8192);while(true){val n=input.read(buf);if(n<0)break;if(out.size()+n>524288)return null;out.write(buf,0,n)};out.toString("UTF-8")}
   parse(raw,criteria.offset)
  }finally{conn.disconnect()}
 }.getOrNull()
}
