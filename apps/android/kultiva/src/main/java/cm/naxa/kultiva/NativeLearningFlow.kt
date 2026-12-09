package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeCoachLink(val id:String,val coachId:String,val farmId:String,val cycleId:String,val date:String,val reference:String)
@Serializable data class NativeStudyPlan(val id:String,val farmId:String,val topic:String,val learner:String,val due:String,val reference:String,val completedDate:String?=null,val completionReference:String?=null,val version:Int=1)
@Serializable data class NativePlanAttempt(val id:String,val farmId:String,val planId:String,val date:String,val answer:Int,val correct:Boolean,val reference:String)
data class NativeCoachProgress(val projectId:String,val cycleId:String,val stage:Int,val observations:Int,val careCases:Int,val harvestG:String,val deliveredXaf:String,val directXaf:String,val indirectXaf:String,val indicativeDifferenceXaf:String,val automaticAdvance:Boolean=false)
object NativeLearningFlow{
 fun coachProgress(s:FarmState,farmId:String,coachId:String):NativeCoachProgress?{
  val link=s.nativeCoachLinks.find{it.farmId==farmId&&it.coachId==coachId}?:return null
  val coach=s.nativeCoaches.find{it.id==coachId}?:return null
  val value=NativeCycleCosts.summary(s,farmId,link.cycleId)?:return null
  return NativeCoachProgress(coachId,link.cycleId,coach.stage,s.events.count{it.farmId==farmId&&it.cycleId==link.cycleId&&it.type=="observation"},s.nativeCare.count{it.farmId==farmId&&it.cycleId==link.cycleId},value.harvestG,value.deliveredXaf,value.directXaf,value.indirectXaf,value.indicativeDifferenceXaf)
 }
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
   "learningflow.assess"->{
    val p=s.nativeStudyPlans.find{it.id==c.plotId&&it.farmId==c.farmId&&it.completedDate==null}?:return no()
    val result=NativeAcademy.grade(p.topic,c.studioValue)?:return no()
    if(c.expectedVersion!=p.version||p.version==Int.MAX_VALUE||s.nativePlanAttempts.any{it.id==c.entityId||it.farmId==c.farmId&&it.planId==p.id&&it.date>c.date})return no()
    s.copy(nativePlanAttempts=s.nativePlanAttempts+NativePlanAttempt(c.entityId,c.farmId,p.id,c.date,c.studioValue.toInt(),result,c.reference.trim()),nativeStudyPlans=s.nativeStudyPlans.map{if(it.id==p.id)it.copy(version=p.version+1)else it})}
   "learningflow.assessedComplete"->{
    val p=s.nativeStudyPlans.find{it.id==c.entityId&&it.farmId==c.farmId&&it.completedDate==null}?:return no()
    val last=s.nativePlanAttempts.lastOrNull{it.farmId==c.farmId&&it.planId==p.id}?:return no()
    if(p.version!=c.expectedVersion||p.version==Int.MAX_VALUE||!last.correct||c.date<last.date)return no()
    s.copy(nativeStudyPlans=s.nativeStudyPlans.map{if(it.id==p.id)it.copy(completedDate=c.date,completionReference=c.reference.trim(),version=p.version+1)else it})}
   "learningflow.complete"->{val p=s.nativeStudyPlans.find{it.id==c.entityId&&it.farmId==c.farmId&&it.completedDate==null}?:return no()
    if(p.version!=c.expectedVersion||p.version==Int.MAX_VALUE||s.nativePlanAttempts.any{it.farmId==c.farmId&&it.planId==p.id})return no()
    s.copy(nativeStudyPlans=s.nativeStudyPlans.map{if(it.id==p.id)it.copy(completedDate=c.date,completionReference=c.reference.trim(),version=p.version+1)else it})}
   else->return no()
  }
  return FarmResult(next.copy(outbox=s.outbox+c))
 }
}
