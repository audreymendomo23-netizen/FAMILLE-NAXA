package cm.naxa.kultiva
import androidx.room.withTransaction
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
@Serializable data class NativeReceiptEntry(val command:CanonicalNativeCommand,val receipt:CanonicalNativeReceipt)
@Serializable data class NativeReceiptCheckpoint(val scope:FinanceScope,val actorId:String,val generation:Long=0,val receipts:List<NativeReceiptEntry> = emptyList())
object NativeReceiptLedger {
 private val id=Regex("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
 fun valid(s:NativeReceiptCheckpoint)=listOf(s.scope.siteId,s.scope.organizationId,s.actorId).all{id.matches(it)}&&s.generation in 0..1000&&s.receipts.size.toLong()==s.generation
 fun append(s:NativeReceiptCheckpoint,c:CanonicalNativeCommand,r:CanonicalNativeReceipt):NativeReceiptCheckpoint? {
  if(!valid(s)||!id.matches(c.id)||c.farmId!=s.scope.siteId||r.eventId!=c.id||r.siteId!=s.scope.siteId||r.organizationId!=s.scope.organizationId||r.revision !in 1..1000||r.state!="acknowledged"||r.paymentVerified||r.externalDeliveryVerified)return null
  val entry=NativeReceiptEntry(c,r);val prior=s.receipts.find{it.receipt.eventId==r.eventId};if(prior!=null)return if(prior==entry)s else null
  if(s.receipts.size>=1000||s.receipts.any{it.receipt.revision==r.revision})return null
  return s.copy(generation=s.generation+1,receipts=s.receipts+entry)
 }
}
// Separate key in the existing Room table; no change to the business snapshot or schema.
// Actor label is supplied by a future authenticated session; cached receipts do not prove current rights.
class NativeReceiptRepository(private val db:KultivaRoom,private val scope:FinanceScope,private val actorId:String){
 private val seed=NativeReceiptCheckpoint(scope,actorId)
 init{require(NativeReceiptLedger.valid(seed))}
 private val key="canonical-receipts:"+scope.organizationId+":"+scope.siteId+":"+actorId
 private val dao=db.snapshots()
 suspend fun load():NativeReceiptCheckpoint? = dao.get(key)?.let{row->Json.decodeFromString<NativeReceiptCheckpoint>(row.body).also{require(it.scope==scope&&it.actorId==actorId&&it.generation==row.revision&&NativeReceiptLedger.valid(it))}}
 suspend fun save(expected:Long,next:NativeReceiptCheckpoint):Boolean=db.withTransaction {
  if(expected<0||next.generation!=expected+1||next.scope!=scope||next.actorId!=actorId||!NativeReceiptLedger.valid(next))return@withTransaction false
  val row=dao.get(key);val current=row?.let{Json.decodeFromString<NativeReceiptCheckpoint>(it.body)}?:seed
  if(current.generation!=expected||current.scope!=scope||current.actorId!=actorId||!NativeReceiptLedger.valid(current)||next.receipts.dropLast(1)!=current.receipts)return@withTransaction false
  val last=next.receipts.last();if(NativeReceiptLedger.append(current,last.command,last.receipt)!=next)return@withTransaction false
  val body=Json.encodeToString(next)
  if(row==null){dao.insert(FarmSnapshotRow(key,next.generation,body));true}else dao.replace(key,expected,next.generation,body)==1
 }
}
