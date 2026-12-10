package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import java.math.BigInteger
@Serializable data class NativeGroup(val id:String,val farmId:String,val name:String,val capacity:Long)
@Serializable data class NativeMember(val id:String,val farmId:String,val groupId:String,val alias:String,val reference:String,val active:Boolean=true,val version:Int=1,val statusDate:String?=null,val statusReference:String?=null)
@Serializable data class NativePledge(val id:String,val farmId:String,val memberId:String,val purpose:String,val amountXaf:Long,val due:String,val status:String="pledged",val version:Int=1,val cancellationReference:String?=null)
@Serializable data class NativeEquipment(val id:String,val farmId:String,val name:String,val reference:String,val maintenance:Boolean=false,val version:Int=1,val maintenanceReference:String?=null,val rateXaf:Long?=null,val rateReference:String?=null)
@Serializable data class NativeBooking(val id:String,val farmId:String,val equipmentId:String,val alias:String,val start:String,val end:String,val status:String="reserved",val version:Int=1,val completionReference:String?=null,val quotedXaf:Long?=null,val rateVersion:Int?=null)
@Serializable data class NativeRentalQuoteLine(val equipmentId:String,val rateXaf:Long,val version:Int)
@Serializable data class NativeRentalQuote(val id:String,val farmId:String,val alias:String,val start:String,val end:String,val reference:String,val lines:List<NativeRentalQuoteLine>,val totalXaf:Long,val status:String="draft_local",val paymentState:String="unverified")
object NativeOrganization {
 private fun label(v:String)=v.trim().isNotEmpty()&&v.trim().length<=120
 private fun date(v:String)=Agriculture.date(v)
 fun pledged(s:FarmState,farmId:String,groupId:String):String {
  val ids=s.nativeMembers.filter{it.farmId==farmId&&it.groupId==groupId}.map{it.id}.toSet()
  return s.nativePledges.filter{it.farmId==farmId&&it.memberId in ids&&it.status=="pledged"}.fold(BigInteger.ZERO){n,p->n+BigInteger.valueOf(p.amountXaf)}.toString()
 }
 fun apply(s:FarmState,c:FarmCommand):FarmResult {
  fun no()=FarmResult(null,"INVALID_NATIVE_ORGANIZATION")
  if(s.farms.none{it.id==c.farmId})return no()
  val next=when(c.kind){
   "org.group.create"->{
    if(c.expectedVersion!=0||s.nativeGroups.any{it.id==c.entityId}||!label(c.name)||c.studioValue !in 1..10000)return no()
    s.copy(nativeGroups=s.nativeGroups+NativeGroup(c.entityId,c.farmId,c.name.trim(),c.studioValue))
   }
   "org.member.add"->{
    val g=s.nativeGroups.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
    val members=s.nativeMembers.filter{it.groupId==g.id&&it.farmId==c.farmId}
    if(c.expectedVersion!=0||s.nativeMembers.any{it.id==c.entityId}||!label(c.name)||!label(c.reference)||members.any{it.alias.equals(c.name.trim(),ignoreCase=true)}||members.count{it.active}.toLong()>=g.capacity)return no()
    s.copy(nativeMembers=s.nativeMembers+NativeMember(c.entityId,c.farmId,g.id,c.name.trim(),c.reference.trim()))
   }
   "org.member.suspend","org.member.restore"->{
    val m=s.nativeMembers.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    val g=s.nativeGroups.find{it.id==m.groupId&&it.farmId==c.farmId}?:return no()
    val active=c.kind=="org.member.restore"
    if(m.active==active||m.version!=c.expectedVersion||m.version==Int.MAX_VALUE||!date(c.date)||m.statusDate?.let{c.date<it}==true||!label(c.reference)||active&&s.nativeMembers.count{it.farmId==c.farmId&&it.groupId==g.id&&it.active}.toLong()>=g.capacity)return no()
    s.copy(nativeMembers=s.nativeMembers.map{if(it.id==m.id)it.copy(active=active,version=m.version+1,statusDate=c.date,statusReference=c.reference.trim())else it})
   }
   "org.pledge.create"->{
    val m=s.nativeMembers.find{it.id==c.plotId&&it.farmId==c.farmId&&it.active}?:return no()
    if(c.expectedVersion!=0||s.nativePledges.any{it.id==c.entityId}||c.studioValue !in 1..9007199254740991L||!label(c.name)||!date(c.date))return no()
    s.copy(nativePledges=s.nativePledges+NativePledge(c.entityId,c.farmId,m.id,c.name.trim(),c.studioValue,c.date))
   }
   "org.pledge.cancel"->{
    val p=s.nativePledges.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="pledged"}?:return no()
    if(p.version!=c.expectedVersion||!label(c.reference))return no()
    s.copy(nativePledges=s.nativePledges.map{if(it.id==p.id)it.copy(status="cancelled",version=p.version+1,cancellationReference=c.reference.trim())else it})
   }
   "org.equipment.create"->{
    if(c.expectedVersion!=0||s.nativeEquipment.any{it.id==c.entityId}||!label(c.name)||!label(c.reference))return no()
    s.copy(nativeEquipment=s.nativeEquipment+NativeEquipment(c.entityId,c.farmId,c.name.trim(),c.reference.trim()))
   }
   "org.equipment.rate"->{
    val e=s.nativeEquipment.find{it.id==c.entityId&&it.farmId==c.farmId&&!it.maintenance}?:return no()
    if(e.version!=c.expectedVersion||e.version==Int.MAX_VALUE||c.studioValue !in 1..9007199254740991L||!label(c.reference))return no()
    s.copy(nativeEquipment=s.nativeEquipment.map{if(it.id==e.id)it.copy(rateXaf=c.studioValue,rateReference=c.reference.trim(),version=e.version+1)else it})
   }
   "org.equipment.groupQuote"->{
    val ids=c.lotId.split(",")
    if(c.expectedVersion!=0||ids.size !in 2..20||ids.toSet().size!=ids.size||ids.any{!Regex("^[A-Za-z0-9_-]{1,100}$").matches(it)}||s.nativeRentalQuotes.any{it.id==c.entityId}||!date(c.date)||!date(c.crop)||c.crop<c.date||!label(c.name)||!label(c.reference)||c.structure!="confirmed")return no()
    val lines=ids.map{eid->
     val e=s.nativeEquipment.find{it.id==eid&&it.farmId==c.farmId&&!it.maintenance}?:return no()
     val rate=e.rateXaf?:return no()
     if(rate !in 1..9007199254740991L||s.nativeBookings.any{it.farmId==c.farmId&&it.equipmentId==eid&&it.status=="reserved"&&it.start<=c.crop&&it.end>=c.date})return no()
     NativeRentalQuoteLine(eid,rate,e.version)
    }
    val total=lines.fold(BigInteger.ZERO){sum,l->sum+BigInteger.valueOf(l.rateXaf)}
    if(total>BigInteger.valueOf(9007199254740991L))return no()
    s.copy(nativeRentalQuotes=s.nativeRentalQuotes+NativeRentalQuote(c.entityId,c.farmId,c.name.trim(),c.date,c.crop,c.reference.trim(),lines,total.longValueExact()))
   }
   "org.equipment.reserve"->{
    val e=s.nativeEquipment.find{it.id==c.plotId&&it.farmId==c.farmId&&!it.maintenance}?:return no()
    if(c.expectedVersion!=0||s.nativeBookings.any{it.id==c.entityId}||!label(c.name)||!date(c.date)||!date(c.crop)||c.crop<c.date||s.nativeBookings.any{it.farmId==c.farmId&&it.equipmentId==e.id&&it.status=="reserved"&&it.start<=c.crop&&it.end>=c.date})return no()
    s.copy(nativeBookings=s.nativeBookings+NativeBooking(c.entityId,c.farmId,e.id,c.name.trim(),c.date,c.crop,quotedXaf=e.rateXaf,rateVersion=e.rateXaf?.let{e.version}))
   }
   "org.equipment.cancel","org.equipment.complete"->{
    val r=s.nativeBookings.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="reserved"}?:return no()
    if(r.version!=c.expectedVersion||!label(c.reference))return no()
    s.copy(nativeBookings=s.nativeBookings.map{if(it.id==r.id)it.copy(status=if(c.kind=="org.equipment.cancel")"cancelled" else "completed_declared",version=r.version+1,completionReference=c.reference.trim())else it})
   }
   "org.equipment.hold","org.equipment.release"->{
    val e=s.nativeEquipment.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    val maintenance=c.kind=="org.equipment.hold"
    if(e.maintenance==maintenance||e.version!=c.expectedVersion||e.version==Int.MAX_VALUE||!label(c.reference)||maintenance&&s.nativeBookings.any{it.farmId==c.farmId&&it.equipmentId==e.id&&it.status=="reserved"})return no()
    s.copy(nativeEquipment=s.nativeEquipment.map{if(it.id==e.id)it.copy(maintenance=maintenance,version=e.version+1,maintenanceReference=c.reference.trim())else it})
   }
   else->return no()
  }
  return FarmResult(next.copy(outbox=next.outbox+c))
 }
}
