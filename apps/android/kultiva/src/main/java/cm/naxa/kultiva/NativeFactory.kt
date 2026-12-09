package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeBatch(val id:String,val farmId:String,val lotId:String,val product:String,val inputG:Long,val outputG:Long,val date:String,val reference:String,val quality:String="held",val version:Int=1,val reviewReference:String?=null,val reviewDate:String?=null)
@Serializable data class NativeCold(val id:String,val farmId:String,val batchId:String,val date:String,val temperatureDeciC:Long,val reference:String)
object NativeFactory{
 private fun label(x:String)=x.trim().isNotEmpty()&&x.trim().length<=120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_NATIVE_FACTORY")
  if(s.farms.none{it.id==c.farmId})return no()
  val next=when(c.kind){
   "factory.batch.create"->{
    val h=s.events.find{it.id==c.lotId&&it.farmId==c.farmId&&it.type=="harvest"&&it.unit=="g"}?:return no()
    val available=Commerce.availableLot(s,c.farmId,h.id)?:return no()
    if(c.expectedVersion!=0||s.nativeBatches.any{it.id==c.entityId}||!label(c.name)||!label(c.reference)||!Agriculture.date(c.date)||c.date<h.date||c.studioValue !in 1..available||c.studioSecond !in 1..c.studioValue)return no()
    s.copy(nativeBatches=s.nativeBatches+NativeBatch(c.entityId,c.farmId,h.id,c.name.trim(),c.studioValue,c.studioSecond,c.date,c.reference.trim()))
   }
   "factory.batch.review","factory.batch.hold"->{
    val x=s.nativeBatches.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    val quality=if(c.kind=="factory.batch.hold")"held" else c.type
    if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||!label(c.reference)||!Agriculture.date(c.date)||c.date<x.date||x.reviewDate?.let{c.date<it}==true)return no()
    if(c.kind=="factory.batch.review"&&quality=="released_declared"&&NativeRecall.held(s,c.farmId,x.lotId))return no()
    if(c.kind=="factory.batch.hold"&&x.quality!="released_declared"||c.kind=="factory.batch.review"&&(x.quality!="held"||quality !in setOf("released_declared","rejected")))return no()
    s.copy(nativeBatches=s.nativeBatches.map{if(it.id==x.id)it.copy(quality=quality,version=x.version+1,reviewReference=c.reference.trim(),reviewDate=c.date)else it})
   }
   "factory.cold.record"->{
    val x=s.nativeBatches.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
    if(c.expectedVersion!=0||s.nativeCold.any{it.id==c.entityId}||!label(c.reference)||!Agriculture.date(c.date)||c.date<x.date||c.studioValue !in -1000..1000)return no()
    s.copy(nativeCold=s.nativeCold+NativeCold(c.entityId,c.farmId,x.id,c.date,c.studioValue,c.reference.trim()))
   }
   else->return no()
  }
  return FarmResult(next.copy(outbox=next.outbox+c))
 }
}
