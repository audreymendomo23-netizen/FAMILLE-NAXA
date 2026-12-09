package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import java.math.BigInteger

@Serializable data class LocalLedgerEntry(val id:String,val farmId:String,val date:String,val reference:String,val debit:String,val credit:String,val amountXaf:Long,val reversalOf:String?=null,val sourceOrderId:String?=null,val sourcePart:Int?=null,val sourceAllocationId:String?=null)
@Serializable data class LocalLedgerClosure(val id:String,val farmId:String,val date:String,val reference:String)
data class LocalDeliverySource(val orderId:String,val part:Int,val reference:String,val amountXaf:Long,val recognized:Boolean)
data class LocalDistributionSource(val allocationId:String,val date:String,val reference:String,val amountXaf:Long,val recognized:Boolean)
object NativeLedger {
 fun distributionSources(s:FarmState,farmId:String):List<LocalDistributionSource>{
  val result=mutableListOf<LocalDistributionSource>()
  fun calculate(p:NativePurchase,receiptId:String?,amount:Long,quantity:Long){
   if(amount<=0||quantity<=0)return
   val total=BigInteger.valueOf(amount);val qty=BigInteger.valueOf(quantity);var prior=BigInteger.ZERO
   for(a in s.nativeAllocations.filter{it.farmId==farmId&&it.purchaseId==p.id&&it.receiptId==receiptId}){
    val next=prior+BigInteger.valueOf(a.quantityG)
    if(a.quantityG<=0||next>qty)break
    val cost=(next*total/qty-prior*total/qty).longValueExact();prior=next
    result.add(LocalDistributionSource(a.id,a.date,a.reference,cost,s.ledgerEntries.any{it.farmId==farmId&&it.sourceAllocationId==a.id}))
   }
  }
  for(p in s.nativePurchases.filter{it.farmId==farmId}){
   val receipts=NativeProcurement.receipts(s,p)
   if(receipts.isEmpty()&&p.received)calculate(p,null,p.amountXaf?:0,p.quantityG)
   else receipts.forEach{r->calculate(p,r.id,r.amountXaf,r.quantityG)}
  }
  return result
 }
 fun deliverySources(s:FarmState,farmId:String):List<LocalDeliverySource> =
  s.orders.filter{it.farmId==farmId&&Commerce.deliveredXaf(it)>0}.flatMap{o->
   val parts=if(o.deliveryParts.isNotEmpty())o.deliveryParts else listOf(NativeDeliveryPart(Commerce.deliveredG(o),Commerce.deliveredXaf(o),o.deliveryReference?:""))
   parts.mapIndexedNotNull{i,p->if(p.amountXaf in 1..9007199254740991L&&label(p.reference))LocalDeliverySource(o.id,i,p.reference,p.amountXaf,s.ledgerEntries.any{it.farmId==farmId&&it.sourceOrderId==o.id&&it.sourcePart==i})else null}
  }
 private val account=Regex("[A-Z0-9][A-Z0-9_-]{0,19}")
 private fun label(x:String)=x.trim().length in 1..120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_LEDGER_OPERATION")
  if(c.expectedVersion!=0||s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference))return no()
  val own=s.ledgerEntries.filter{it.farmId==c.farmId};val closed=s.ledgerClosures.filter{it.farmId==c.farmId}
  if(own.any{it.reference.equals(c.reference.trim(),ignoreCase=true)}||closed.any{it.reference.equals(c.reference.trim(),ignoreCase=true)||c.date<=it.date})return no()
  val next=when(c.kind){
   "ledger.close"->{if(s.ledgerClosures.any{it.id==c.entityId}||own.none{it.date<=c.date})return no()
    s.copy(ledgerClosures=s.ledgerClosures+LocalLedgerClosure(c.entityId,c.farmId,c.date,c.reference.trim()))}
   "ledger.post","ledger.reverse","ledger.delivery","ledger.distribution"->{
    if(s.ledgerEntries.any{it.id==c.entityId})return no()
    val entry=if(c.kind=="ledger.post"){
     if(!account.matches(c.name)||!account.matches(c.type)||c.name==c.type||c.studioValue !in 1..9007199254740991L)return no()
     LocalLedgerEntry(c.entityId,c.farmId,c.date,c.reference.trim(),c.name,c.type,c.studioValue)
    }else if(c.kind=="ledger.delivery"){
     val part=deliverySources(s,c.farmId).find{it.orderId==c.plotId&&it.part.toLong()==c.studioSecond}?:return no()
     if(part.recognized||!account.matches(c.name)||!account.matches(c.type)||c.name==c.type)return no()
     LocalLedgerEntry(c.entityId,c.farmId,c.date,c.reference.trim(),c.name,c.type,part.amountXaf,sourceOrderId=part.orderId,sourcePart=part.part)
    }else if(c.kind=="ledger.distribution"){
     val source=distributionSources(s,c.farmId).find{it.allocationId==c.plotId}?:return no()
     if(source.recognized||source.amountXaf<=0||c.date<source.date||!account.matches(c.name)||!account.matches(c.type)||c.name==c.type)return no()
     LocalLedgerEntry(c.entityId,c.farmId,c.date,c.reference.trim(),c.name,c.type,source.amountXaf,sourceAllocationId=source.allocationId)
    }else{
     val original=own.find{it.id==c.plotId}?:return no()
     if(original.reversalOf!=null||own.any{it.reversalOf==original.id}||c.date<original.date)return no()
     LocalLedgerEntry(c.entityId,c.farmId,c.date,c.reference.trim(),original.credit,original.debit,original.amountXaf,original.id)
    }
    s.copy(ledgerEntries=s.ledgerEntries+entry)
   }
   else->return no()
  }
  return FarmResult(next.copy(outbox=next.outbox+c))
 }
 fun balances(s:FarmState,farmId:String):Map<String,String>{
  val result=sortedMapOf<String,BigInteger>()
  for(e in s.ledgerEntries.filter{it.farmId==farmId}){val n=BigInteger.valueOf(e.amountXaf);result[e.debit]=(result[e.debit]?:BigInteger.ZERO)+n;result[e.credit]=(result[e.credit]?:BigInteger.ZERO)-n}
  return result.mapValues{it.value.toString()}
 }
}
