package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import java.math.BigInteger
@Serializable data class NativeCostAllocation(val id:String,val farmId:String,val entryId:String,val cycleId:String,val amountXaf:Long,val date:String,val reference:String,val distinctDeclared:Boolean=true)
data class NativeCostSource(val id:String,val date:String,val reference:String,val remainingXaf:Long)
data class NativeCycleCostSummary(val harvestG:String,val deliveredXaf:String,val directXaf:String,val indirectXaf:String,val indicativeDifferenceXaf:String,val excludedAllocations:Int)
object NativeCycleCosts{
 private fun label(x:String)=x.trim().length in 1..120
 private fun sum(rows:List<Long>)=rows.fold(BigInteger.ZERO){a,b->a+BigInteger.valueOf(b)}
 fun sources(s:FarmState,farmId:String):List<NativeCostSource> = s.ledgerEntries.filter{e->
  e.farmId==farmId&&e.amountXaf>0&&e.reversalOf==null&&e.sourceOrderId==null&&e.sourceAllocationId==null&&
  s.ledgerEntries.none{it.farmId==farmId&&it.reversalOf==e.id}&&s.outbox.any{it.kind=="ledger.post"&&it.farmId==farmId&&it.entityId==e.id}
 }.map{e->NativeCostSource(e.id,e.date,e.reference,e.amountXaf-s.nativeCostAllocations.filter{it.farmId==farmId&&it.entryId==e.id}.sumOf{it.amountXaf}-s.nativeProductiveCosts.filter{it.farmId==farmId&&it.entryId==e.id}.sumOf{it.amountXaf})}
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_COST_ALLOCATION")
  val source=sources(s,c.farmId).find{it.id==c.plotId}?:return no()
  val cy=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId}?:return no()
  if(c.kind!="costallocation.assign"||c.expectedVersion!=0||c.structure!="distinct_declared"||!Agriculture.date(c.date)||c.date<source.date||c.date<cy.start||c.studioValue !in 1..source.remainingXaf||!label(c.reference)||s.nativeCostAllocations.any{it.id==c.entityId||it.farmId==c.farmId&&it.reference.equals(c.reference.trim(),ignoreCase=true)})return no()
  return FarmResult(s.copy(nativeCostAllocations=s.nativeCostAllocations+NativeCostAllocation(c.entityId,c.farmId,source.id,cy.id,c.studioValue,c.date,c.reference.trim()),outbox=s.outbox+c))
 }
 fun summary(s:FarmState,farmId:String,cycleId:String):NativeCycleCostSummary?{
  if(s.cycles.none{it.farmId==farmId&&it.id==cycleId})return null
  val events=s.events.filter{it.farmId==farmId&&it.cycleId==cycleId}
  val harvest=events.filter{it.type=="harvest"&&it.unit=="g"};val lots=harvest.map{it.id}.toSet()
  val delivered=sum(s.orders.filter{it.farmId==farmId&&it.lotId in lots}.map{Commerce.deliveredXaf(it)})
  val direct=sum(events.filter{it.type=="expense"&&it.unit=="XAF"}.mapNotNull{it.quantity})
  val rows=s.nativeCostAllocations.filter{it.farmId==farmId&&it.cycleId==cycleId};val valid=sources(s,farmId).map{it.id}.toSet()
  val indirect=sum(rows.filter{it.entryId in valid}.map{it.amountXaf})
  return NativeCycleCostSummary(sum(harvest.mapNotNull{it.quantity}).toString(),delivered.toString(),direct.toString(),indirect.toString(),(delivered-direct-indirect).toString(),rows.count{it.entryId !in valid})
 }
}
