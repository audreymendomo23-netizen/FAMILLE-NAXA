package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeJobRecord(val id:String,val farmId:String,val title:String,val location:String,val slots:Long,val start:String,val end:String,val reference:String,val closed:Boolean=false,val version:Int=1)
@Serializable data class NativeApplicationRecord(val id:String,val farmId:String,val jobId:String,val alias:String,val date:String,val reference:String,val status:String="draft_local",val version:Int=1,val reviewDate:String?=null,val reviewReference:String?=null,val appealDate:String?=null,val appealReference:String?=null,val priorDecisionReference:String?=null)
object NativeEmployment{
 private fun label(x:String)=x.trim().length in 1..120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_LOCAL_EMPLOYMENT")
  if(s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference))return no()
  val next=when(c.kind){
   "employment.job"->{if(c.expectedVersion!=0||!label(c.name)||!label(c.buyerAlias)||!Agriculture.date(c.crop)||c.crop<c.date||c.studioValue !in 1..10000||s.nativeJobs.any{it.id==c.entityId})return no()
    s.copy(nativeJobs=s.nativeJobs+NativeJobRecord(c.entityId,c.farmId,c.name.trim(),c.buyerAlias.trim(),c.studioValue,c.date,c.crop,c.reference.trim()))}
   "employment.apply"->{val j=s.nativeJobs.find{it.id==c.plotId&&it.farmId==c.farmId&&!it.closed}?:return no()
    if(c.expectedVersion!=0||c.date>j.end||c.structure!="consented"||!label(c.name)||s.nativeApplications.any{it.id==c.entityId||it.farmId==c.farmId&&it.jobId==j.id&&it.alias.equals(c.name.trim(),ignoreCase=true)})return no()
    s.copy(nativeApplications=s.nativeApplications+NativeApplicationRecord(c.entityId,c.farmId,j.id,c.name.trim(),c.date,c.reference.trim()))}
   "employment.review"->{val x=s.nativeApplications.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="draft_local"}?:return no()
    val j=s.nativeJobs.find{it.id==x.jobId&&it.farmId==c.farmId&&!it.closed}?:return no()
    if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.date<x.date||x.appealDate?.let{c.date<it}==true||c.date>j.end||c.type !in setOf("shortlisted","declined")||c.type=="shortlisted"&&s.nativeApplications.count{it.farmId==c.farmId&&it.jobId==j.id&&it.status=="shortlisted"}.toLong()>=j.slots)return no()
    s.copy(nativeApplications=s.nativeApplications.map{if(it.id==x.id)it.copy(status=c.type,version=x.version+1,reviewDate=c.date,reviewReference=c.reference.trim())else it})}
   "employment.appeal"->{val x=s.nativeApplications.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="declined"&&it.appealDate==null}?:return no()
    val j=s.nativeJobs.find{it.id==x.jobId&&it.farmId==c.farmId&&!it.closed}?:return no()
    if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.structure!="consented"||c.date<x.date||x.reviewDate?.let{c.date<it}==true||c.date>j.end)return no()
    s.copy(nativeApplications=s.nativeApplications.map{if(it.id==x.id)it.copy(status="draft_local",version=x.version+1,appealDate=c.date,appealReference=c.reference.trim(),priorDecisionReference=x.reviewReference)else it})}
   "employment.close"->{val j=s.nativeJobs.find{it.id==c.entityId&&it.farmId==c.farmId&&!it.closed}?:return no()
    if(j.version!=c.expectedVersion||j.version==Int.MAX_VALUE||c.date<j.start||s.nativeApplications.any{it.farmId==c.farmId&&it.jobId==j.id&&(it.status=="draft_local"||it.date>c.date||it.reviewDate?.let{d->d>c.date}==true||it.appealDate?.let{d->d>c.date}==true)})return no()
    s.copy(nativeJobs=s.nativeJobs.map{if(it.id==j.id)it.copy(closed=true,version=j.version+1)else it})}
   else->return no()
  }
  return FarmResult(next.copy(outbox=s.outbox+c))
 }
}
