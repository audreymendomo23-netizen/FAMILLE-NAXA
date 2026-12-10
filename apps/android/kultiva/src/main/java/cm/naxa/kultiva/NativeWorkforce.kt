package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import java.math.BigInteger
@Serializable data class NativeStaffRecord(val id:String,val farmId:String,val alias:String,val role:String,val date:String,val reference:String,val active:Boolean=true,val version:Int=1,val statusDate:String?=null)
@Serializable data class NativeAttendanceRecord(val id:String,val farmId:String,val staffId:String,val date:String,val start:Long,val end:Long,val reference:String,val consent:Boolean=true,val verified:Boolean=false)
@Serializable data class NativeWorkAssignment(val id:String,val farmId:String,val staffId:String,val date:String,val start:Long,val end:Long,val activity:String,val risk:String,val precaution:String,val reference:String,val consent:Boolean=true,val safetyDeclared:Boolean=true,val verified:Boolean=false,val status:String="planned",val version:Int=1,val decisionDate:String?=null,val decisionReference:String?=null)
object NativeWorkforce {
 private fun label(v:String)=v.trim().length in 1..120
 fun minutes(s:FarmState,farmId:String)=s.nativeAttendance.filter{it.farmId==farmId}.fold(BigInteger.ZERO){n,x->n+BigInteger.valueOf(x.end-x.start)}.toString()
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_WORKFORCE")
  if(s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference))return no()
  val next=when(c.kind){
   "workforce.staff"->{
    if(c.expectedVersion!=0||c.structure!="consented"||!label(c.name)||c.type !in setOf("supervisor","field_worker","stock","finance","logistics","technician")||s.nativeStaff.any{it.id==c.entityId||it.farmId==c.farmId&&it.alias.equals(c.name.trim(),ignoreCase=true)})return no()
    s.copy(nativeStaff=s.nativeStaff+NativeStaffRecord(c.entityId,c.farmId,c.name.trim(),c.type,c.date,c.reference.trim()))}
   "workforce.suspend","workforce.restore"->{
    val x=s.nativeStaff.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    val active=c.kind=="workforce.restore"
    if(!active&&s.nativeWorkAssignments.any{it.farmId==c.farmId&&it.staffId==x.id&&it.status=="planned"})return no()
    if(x.active==active||x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.date<x.date||x.statusDate?.let{c.date<it}==true||s.nativeAttendance.any{it.farmId==c.farmId&&it.staffId==x.id&&it.date>c.date})return no()
    s.copy(nativeStaff=s.nativeStaff.map{if(it.id==x.id)it.copy(active=active,version=x.version+1,statusDate=c.date)else it})}
   "workforce.assign"->{
    val x=s.nativeStaff.find{it.id==c.plotId&&it.farmId==c.farmId&&it.active}?:return no()
    if(c.expectedVersion!=0||c.structure!="consented"||c.type!="safety_declared"||c.date<x.date||x.statusDate?.let{c.date<it}==true||c.studioValue<0||c.studioSecond>1440||c.studioSecond<=c.studioValue||!label(c.name)||!label(c.crop)||!label(c.buyerAlias)||s.nativeWorkAssignments.any{it.id==c.entityId||it.farmId==c.farmId&&it.staffId==x.id&&it.date==c.date&&it.status!="cancelled"&&it.start<c.studioSecond&&c.studioValue<it.end})return no()
    s.copy(nativeWorkAssignments=s.nativeWorkAssignments+NativeWorkAssignment(c.entityId,c.farmId,x.id,c.date,c.studioValue,c.studioSecond,c.name.trim(),c.crop.trim(),c.buyerAlias.trim(),c.reference.trim()))}
   "workforce.assignmentFinish"->{
    val x=s.nativeWorkAssignments.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="planned"}?:return no()
    if(c.expectedVersion!=x.version||c.structure!="confirmed"||c.date<x.date||c.type !in setOf("completed","cancelled"))return no()
    s.copy(nativeWorkAssignments=s.nativeWorkAssignments.map{if(it.id==x.id)it.copy(status=c.type,version=x.version+1,decisionDate=c.date,decisionReference=c.reference.trim())else it})}
   "workforce.attendance"->{
    val x=s.nativeStaff.find{it.id==c.plotId&&it.farmId==c.farmId&&it.active}?:return no()
    if(c.expectedVersion!=0||c.structure!="consented"||c.date<x.date||x.statusDate?.let{c.date<it}==true||c.studioValue<0||c.studioSecond>1440||c.studioSecond<=c.studioValue||s.nativeAttendance.any{it.id==c.entityId||it.farmId==c.farmId&&it.staffId==x.id&&it.date==c.date&&it.start<c.studioSecond&&c.studioValue<it.end})return no()
    s.copy(nativeAttendance=s.nativeAttendance+NativeAttendanceRecord(c.entityId,c.farmId,x.id,c.date,c.studioValue,c.studioSecond,c.reference.trim()))}
   else->return no()
  }
  return FarmResult(next.copy(outbox=s.outbox+c))
 }
}
