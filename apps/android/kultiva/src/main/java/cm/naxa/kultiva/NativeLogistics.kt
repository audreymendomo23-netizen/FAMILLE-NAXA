package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeTransportStep(val date:String,val status:String,val reference:String)
@Serializable data class NativeTransport(val id:String,val farmId:String,val orderId:String,val carrierAlias:String,val plannedDate:String,val capacityG:Long,val reference:String,val status:String="planned",val version:Int=1,val history:List<NativeTransportStep> = emptyList())
object NativeLogistics {
 private fun label(v:String)=v.trim().isNotEmpty()&&v.trim().length<=120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_NATIVE_TRANSPORT")
  if(s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference))return no()
  val next=when(c.kind){
   "logistics.create"->{
    val o=s.orders.find{it.id==c.plotId&&it.farmId==c.farmId&&it.state in setOf("reserved","partial")}?:return no()
    if(NativeRecall.held(s,c.farmId,o.lotId))return no()
    if(c.expectedVersion!=0||s.nativeTransports.any{it.id==c.entityId}||!label(c.name)||c.studioValue !in (o.quantityG-Commerce.deliveredG(o))..9007199254740991L||c.studioValue<=0)return no()
    s.copy(nativeTransports=s.nativeTransports+NativeTransport(c.entityId,c.farmId,o.id,c.name.trim(),c.date,c.studioValue,c.reference.trim()))
   }
   "logistics.step"->{
    val x=s.nativeTransports.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    val o=s.orders.find{it.id==x.orderId&&it.farmId==c.farmId}?:return no()
    val allowed=when(x.status){"planned"->setOf("dispatched","cancelled");"dispatched"->setOf("received","returned");else->emptySet()}
    if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.type !in allowed||c.date<x.plannedDate||x.history.any{it.date>c.date})return no()
    if(c.type=="dispatched"&&(NativeRecall.held(s,c.farmId,o.lotId)||o.state !in setOf("reserved","partial")||x.capacityG<o.quantityG-Commerce.deliveredG(o)||s.nativeTransports.any{it.id!=x.id&&it.farmId==c.farmId&&it.orderId==o.id&&it.status=="dispatched"}))return no()
    if(c.type=="received"&&(o.state!="delivered"||NativeRecall.held(s,c.farmId,o.lotId)))return no()
    s.copy(nativeTransports=s.nativeTransports.map{if(it.id==x.id&&it.farmId==x.farmId)it.copy(status=c.type,version=x.version+1,history=it.history+NativeTransportStep(c.date,c.type,c.reference.trim()))else it})
   }
   else->return no()
  }
  return FarmResult(next.copy(outbox=next.outbox+c))
 }
}
