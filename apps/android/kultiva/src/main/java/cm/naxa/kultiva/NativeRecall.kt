package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeRecallRecord(val id:String,val farmId:String,val lotId:String,val date:String,val reference:String,val reason:String)
object NativeRecall{
 fun formalHeld(s:FarmState,farmId:String,lotId:String)=s.nativeRecalls.any{it.farmId==farmId&&it.lotId==lotId}
 fun held(s:FarmState,farmId:String,lotId:String)=formalHeld(s,farmId,lotId)||NativeFactory.conservationHeld(s,farmId,lotId)
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  val h=s.events.find{it.id==c.lotId&&it.farmId==c.farmId&&it.type=="harvest"&&it.unit=="g"}
  if(c.kind!="recall.hold"||c.expectedVersion!=0||h==null||s.nativeRecalls.any{it.id==c.entityId}||formalHeld(s,c.farmId,c.lotId)||!Agriculture.date(c.date)||c.date<h.date||c.reference.trim().length !in 1..120||c.name.trim().length !in 1..120)return FarmResult(null,"INVALID_RECALL")
  return FarmResult(s.copy(nativeRecalls=s.nativeRecalls+NativeRecallRecord(c.entityId,c.farmId,c.lotId,c.date,c.reference.trim(),c.name.trim()),outbox=s.outbox+c))
 }
}
