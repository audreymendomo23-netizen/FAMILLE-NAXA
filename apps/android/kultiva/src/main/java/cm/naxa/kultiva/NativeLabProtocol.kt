package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeLabMeasure(val id:String,val arm:String,val sample:String,val date:String,val value:Long,val reference:String)
@Serializable data class NativeLabProtocol(val id:String,val farmId:String,val cycleId:String,val title:String,val metric:String,val unit:String,val date:String,val reference:String,val status:String="draft",val version:Int=1,val statusDate:String?=null,val measures:List<NativeLabMeasure> = emptyList())
object NativeLabProtocolFlow{
 private fun label(x:String)=x.trim().length in 1..120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_LAB_PROTOCOL")
  if(!Agriculture.date(c.date)||!label(c.reference))return no()
  val next=when(c.kind){
   "labprotocol.create"->{
    val cycle=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId&&it.end==null}?:return no()
    if(c.expectedVersion!=0||c.date<cycle.start||!label(c.name)||!label(c.crop)||c.unit !in setOf("g","ml","piece")||s.nativeProtocols.any{it.id==c.entityId})return no()
    s.nativeProtocols+NativeLabProtocol(c.entityId,c.farmId,cycle.id,c.name.trim(),c.crop.trim(),c.unit!!,c.date,c.reference.trim())}
   "labprotocol.start","labprotocol.pause","labprotocol.resume","labprotocol.measure","labprotocol.close"->{
    val p=s.nativeProtocols.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    if(p.version!=c.expectedVersion||p.version==Int.MAX_VALUE||c.date<p.date||p.statusDate?.let{c.date<it}==true||p.measures.any{it.date>c.date})return no()
    val updated=when(c.kind){
     "labprotocol.start"->{if(p.status!="draft")return no();p.copy(status="running",statusDate=c.date)}
     "labprotocol.pause"->{if(p.status!="running")return no();p.copy(status="paused",statusDate=c.date)}
     "labprotocol.resume"->{if(p.status!="paused")return no();p.copy(status="running",statusDate=c.date)}
     "labprotocol.measure"->{
      if(p.status!="running"||c.type !in setOf("control","variant")||!label(c.name)||c.studioValue !in 0..9007199254740991L||p.measures.any{it.id==c.id||it.arm==c.type&&it.sample.equals(c.name.trim(),ignoreCase=true)})return no()
      p.copy(measures=p.measures+NativeLabMeasure(c.id,c.type,c.name.trim(),c.date,c.studioValue,c.reference.trim()))}
     else->{if(p.status!="running"||listOf("control","variant").any{a->p.measures.count{it.arm==a}<2})return no();p.copy(status="closed",statusDate=c.date)}
    }
    s.nativeProtocols.map{if(it.id==p.id&&it.farmId==c.farmId)updated.copy(version=p.version+1)else it}}
   else->return no()
  }
  return FarmResult(s.copy(nativeProtocols=next,outbox=s.outbox+c))
 }
}
