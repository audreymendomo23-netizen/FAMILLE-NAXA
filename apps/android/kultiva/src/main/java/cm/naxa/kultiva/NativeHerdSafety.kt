package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class HerdHealthHold(val id:String,val farmId:String,val herdId:String,val date:String,val notBefore:String,val type:String,val reason:String,val reference:String,val releaseDate:String?=null,val releaseReference:String?=null)
@Serializable data class HerdProductRecord(val id:String,val farmId:String,val herdId:String,val date:String,val type:String,val unit:String,val quantity:Long,val reference:String,val heldAtRecord:Boolean)
object NativeHerdSafety{
 fun blocked(s:FarmState,farmId:String,herdId:String,date:String)=s.healthHolds.any{it.farmId==farmId&&it.herdId==herdId&&(it.releaseDate==null||date<it.releaseDate)}
 private fun label(x:String)=x.trim().length in 1..120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_HEALTH_RECORD")
  if(c.expectedVersion!=0||!Agriculture.date(c.date)||!label(c.reference))return no()
  val h=s.nativeHerds.find{it.farmId==c.farmId&&it.id==c.plotId}
  val next=when(c.kind){
   "health.hold"->{if(h==null||c.date<h.start||s.healthHolds.any{it.id==c.entityId}||c.type !in setOf("quarantine","withdrawal")||!Agriculture.date(c.crop)||c.crop<c.date||!label(c.name))return no()
    s.copy(healthHolds=s.healthHolds+HerdHealthHold(c.entityId,c.farmId,h.id,c.date,c.crop,c.type,c.name.trim(),c.reference.trim()))}
   "health.release"->{val hold=s.healthHolds.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    if(hold.releaseDate!=null||c.date<hold.notBefore||c.type!="confirmed")return no()
    s.copy(healthHolds=s.healthHolds.map{if(it.id==hold.id)it.copy(releaseDate=c.date,releaseReference=c.reference.trim())else it})}
   "health.product"->{if(h==null||h.count==0L||c.date<h.start||s.animalProducts.any{it.id==c.entityId}||c.type !in setOf("eggs","milk")||c.studioValue !in 1..9007199254740991L)return no()
    s.copy(animalProducts=s.animalProducts+HerdProductRecord(c.entityId,c.farmId,h.id,c.date,c.type,if(c.type=="eggs")"piece" else "ml",c.studioValue,c.reference.trim(),blocked(s,c.farmId,h.id,c.date)))}
   else->return no()
  }
  return FarmResult(next.copy(outbox=next.outbox+c))
 }
}
