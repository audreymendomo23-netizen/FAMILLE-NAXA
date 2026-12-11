package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeCareFollowup(val id:String,val farmId:String,val caseId:String,val date:String,val severity:Int,val note:String)
@Serializable data class NativeCareClosure(val id:String,val farmId:String,val caseId:String,val date:String,val outcome:String,val reference:String,val verifiedCure:Boolean=false)
object NativeCareFlow{
 private fun label(v:String)=v.trim().length in 1..120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  if(c.kind=="careflow.surveillance")return NativeSurveillance.apply(s,c)
  fun no()=FarmResult(null,"INVALID_CARE_FOLLOWUP")
  val x=s.nativeCare.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
  val rows=s.nativeCareFollowups.filter{it.farmId==c.farmId&&it.caseId==x.id}
  if(c.expectedVersion!=0||!Agriculture.date(c.date)||c.date<x.date||rows.any{it.date>c.date}||!label(c.reference)||s.nativeCareClosures.any{it.farmId==c.farmId&&it.caseId==x.id})return no()
  val next=when(c.kind){
   "careflow.followup"->{if(c.studioValue !in 0..5||s.nativeCareFollowups.any{it.id==c.entityId})return no()
    s.copy(nativeCareFollowups=s.nativeCareFollowups+NativeCareFollowup(c.entityId,c.farmId,x.id,c.date,c.studioValue.toInt(),c.reference.trim()))}
   "careflow.close"->{if(rows.isEmpty()||c.type !in setOf("improved_declared","referred","stopped")||s.nativeCareClosures.any{it.id==c.entityId})return no()
    s.copy(nativeCareClosures=s.nativeCareClosures+NativeCareClosure(c.entityId,c.farmId,x.id,c.date,c.type,c.reference.trim()))}
   else->return no()
  }
  return FarmResult(next.copy(outbox=s.outbox+c))
 }
}
