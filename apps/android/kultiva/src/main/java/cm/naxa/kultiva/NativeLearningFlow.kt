package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeCoachLink(val id:String,val coachId:String,val farmId:String,val cycleId:String,val date:String,val reference:String)
@Serializable data class NativeStudyPlan(val id:String,val farmId:String,val topic:String,val learner:String,val due:String,val reference:String,val completedDate:String?=null,val completionReference:String?=null,val version:Int=1)
object NativeLearningFlow{
 private fun label(x:String)=x.trim().length in 1..120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_LEARNING_FLOW")
  if(s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference))return no()
  val next=when(c.kind){
   "learningflow.coachLink"->{val coach=s.nativeCoaches.find{it.id==c.plotId}?:return no()
    val cycle=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId}?:return no()
    if(c.expectedVersion!=0||coach.stage<7||c.date<cycle.start||s.nativeCoachLinks.any{it.id==c.entityId||it.coachId==coach.id})return no()
    s.copy(nativeCoachLinks=s.nativeCoachLinks+NativeCoachLink(c.entityId,coach.id,c.farmId,cycle.id,c.date,c.reference.trim()))}
   "learningflow.plan"->{if(c.expectedVersion!=0||!label(c.name)||NativeAcademy.questions.none{it.topic==c.type}||s.nativeStudyPlans.any{it.id==c.entityId})return no()
    s.copy(nativeStudyPlans=s.nativeStudyPlans+NativeStudyPlan(c.entityId,c.farmId,c.type,c.name.trim(),c.date,c.reference.trim()))}
   "learningflow.complete"->{val p=s.nativeStudyPlans.find{it.id==c.entityId&&it.farmId==c.farmId&&it.completedDate==null}?:return no()
    if(p.version!=c.expectedVersion||p.version==Int.MAX_VALUE)return no()
    s.copy(nativeStudyPlans=s.nativeStudyPlans.map{if(it.id==p.id)it.copy(completedDate=c.date,completionReference=c.reference.trim(),version=p.version+1)else it})}
   else->return no()
  }
  return FarmResult(next.copy(outbox=s.outbox+c))
 }
}
