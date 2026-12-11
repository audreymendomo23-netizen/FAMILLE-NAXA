package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import java.time.LocalDate
@Serializable data class NativeSurveillanceEvent(val id:String,val farmId:String,val caseId:String,val date:String,val reference:String,val action:String,val region:String?=null,val beforeId:String?=null,val afterId:String?=null,val beforeSeverity:Int?=null,val afterSeverity:Int?=null,val beforeEvidence:String?=null,val afterEvidence:String?=null,val observationId:String?=null,val reason:String?=null,val planId:String?=null,val evidenceReference:String?=null,val priorCaseId:String?=null)
object NativeSurveillance{
 val regions=listOf("Adamaoua","Centre","Est","Extrême-Nord","Littoral","Nord","Nord-Ouest","Ouest","Sud","Sud-Ouest")
 private fun label(v:String)=v.trim().length in 1..120
 fun rows(s:FarmState,farmId:String,caseId:String)=s.nativeSurveillance.filter{it.farmId==farmId&&it.caseId==caseId}
 fun focus(rows:List<NativeSurveillanceEvent>)=rows.lastOrNull{it.action in setOf("focus","revoke")}
 fun regional(s:FarmState,asOf:String):List<String>{
  if(!Agriculture.date(asOf))return emptyList()
  val cutoff=LocalDate.parse(asOf).minusDays(30).toString();val groups=mutableMapOf<String,MutableSet<String>>()
  for(c in s.nativeCare.filter{c->s.nativeCareClosures.none{it.farmId==c.farmId&&it.caseId==c.id}}){
   val event=focus(rows(s,c.farmId,c.id).filter{it.date<=asOf})?:continue
   val region=event.region?:continue
   if(event.action=="focus"&&event.date>=cutoff&&region in regions)groups.getOrPut(region){mutableSetOf()}.add(c.farmId)
  }
  return regions.filter{(groups[it]?.size?:0)>=3}
 }
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_SURVEILLANCE")
  val x=s.nativeCare.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
  val rows=rows(s,c.farmId,x.id)
  if(c.expectedVersion!=rows.size||s.nativeSurveillance.any{it.id==c.entityId}||!Agriculture.date(c.date)||c.date<x.date||rows.any{it.date>c.date}||!label(c.reference)||rows.any{it.reference.equals(c.reference.trim(),ignoreCase=true)}||c.structure!="confirmed")return no()
  if(s.nativeCareClosures.any{it.farmId==c.farmId&&it.caseId==x.id}&&c.type!="revoke")return no()
  val observations=s.nativeCareFollowups.filter{it.farmId==c.farmId&&it.caseId==x.id&&it.date<=c.date}
  val base=NativeSurveillanceEvent(c.entityId,c.farmId,x.id,c.date,c.reference.trim(),c.type)
  val event=when(c.type){
   "focus"->{if(c.name !in regions||c.careSpread!="consented"||focus(rows)?.action=="focus")return no();base.copy(region=c.name)}
   "revoke"->{if(focus(rows)?.action!="focus")return no();base}
   "comparison"->{
    val before=observations.find{it.id==c.lotId}?:return no();val after=observations.find{it.id==c.offerId}?:return no()
    if(after.date<=before.date||!label(c.name)||!label(c.buyerAlias)||c.name.trim().equals(c.buyerAlias.trim(),ignoreCase=true)||rows.any{it.action=="comparison"&&it.beforeId==before.id&&it.afterId==after.id})return no()
    base.copy(beforeId=before.id,afterId=after.id,beforeSeverity=before.severity,afterSeverity=after.severity,beforeEvidence=c.name.trim(),afterEvidence=c.buyerAlias.trim())
   }
   "escalation"->{val e=observations.find{it.id==c.lotId}?:return no();if(!label(c.name)||c.careSpread!="consented"||rows.any{it.action=="escalation"&&it.observationId==e.id})return no();base.copy(observationId=e.id,reason=c.name.trim())}
   "intervention"->{
    val plan=s.nativeHealthLinks.find{it.id==c.lotId&&it.kind=="prevention"&&it.farmId==c.farmId&&it.caseId==x.id}?:return no()
    val done=s.nativeHealthLinks.find{it.kind=="preventionDone"&&it.targetId==plan.id&&it.farmId==c.farmId&&it.date<=c.date}?:return no()
    val e=observations.find{it.id==c.offerId&&it.date>=done.date}?:return no()
    if(!label(c.name)||rows.any{it.action=="intervention"&&it.planId==plan.id})return no();base.copy(planId=plan.id,observationId=e.id,evidenceReference=c.name.trim())
   }
   "recurrence"->{val prior=s.nativeCare.find{it.id==c.lotId&&it.farmId==c.farmId&&it.cycleId==x.cycleId&&it.date<x.date}?:return no();if(s.nativeCareClosures.none{it.farmId==c.farmId&&it.caseId==prior.id&&it.date<=x.date}||!label(c.name)||rows.any{it.action=="recurrence"&&it.priorCaseId==prior.id})return no();base.copy(priorCaseId=prior.id,reason=c.name.trim())}
   else->return no()
  }
  return FarmResult(s.copy(nativeSurveillance=s.nativeSurveillance+event,outbox=s.outbox+c))
 }
}
