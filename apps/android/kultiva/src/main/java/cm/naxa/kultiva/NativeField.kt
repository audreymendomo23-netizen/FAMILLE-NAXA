package cm.naxa.kultiva
import kotlinx.serialization.Serializable

@Serializable data class NativeAnimal(val id:String,val farmId:String,val herdId:String,val tag:String,val date:String,val status:String="registered",val version:Int=1,val exitDate:String?=null,val exitReference:String?=null)
@Serializable data class NativeAnimalCheck(val id:String,val farmId:String,val animalId:String,val date:String,val type:String,val reference:String)
@Serializable data class NativePondCheck(val id:String,val farmId:String,val cycleId:String,val date:String,val phHundredths:Long,val temperatureDeciC:Long,val oxygenMilli:Long,val reference:String)
data class NativePondTrend(val count:Int,val firstDate:String?,val lastDate:String?,val phDelta:Long?,val temperatureDelta:Long?,val oxygenDelta:Long?)
object NativeField {
 private fun label(v:String)=v.trim().length in 1..120
 fun pondTrend(s:FarmState,farmId:String,cycleId:String):NativePondTrend?{
  if(s.nativeFish.none{it.farmId==farmId&&it.id==cycleId})return null
  val rows=s.nativePondChecks.filter{it.farmId==farmId&&it.cycleId==cycleId}.sortedBy{it.date}
  val first=rows.firstOrNull();val last=rows.lastOrNull()
  val delta=if(rows.size>=2&&first!=null&&last!=null)listOf(last.phHundredths-first.phHundredths,last.temperatureDeciC-first.temperatureDeciC,last.oxygenMilli-first.oxygenMilli)else null
  return NativePondTrend(rows.size,first?.date,last?.date,delta?.get(0),delta?.get(1),delta?.get(2))
 }
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_NATIVE_FIELD")
  if(s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date))return no()
  val next=when(c.kind){
   "field.animal"->{
    val h=s.nativeHerds.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
    if(c.expectedVersion!=0||c.date<h.start||!label(c.name)||s.nativeAnimals.any{it.id==c.entityId||it.farmId==c.farmId&&it.tag.equals(c.name.trim(),ignoreCase=true)}||s.nativeAnimals.count{it.farmId==c.farmId&&it.herdId==h.id&&it.status=="registered"}.toLong()>=h.count)return no()
    s.copy(nativeAnimals=s.nativeAnimals+NativeAnimal(c.entityId,c.farmId,h.id,c.name.trim(),c.date))
   }
   "field.animalCheck"->{
    val x=s.nativeAnimals.find{it.id==c.plotId&&it.farmId==c.farmId&&it.status=="registered"}?:return no()
    if(c.expectedVersion!=0||c.date<x.date||!label(c.reference)||c.type !in setOf("observation","quarantine","reproduction","veterinary_review")||s.nativeAnimalChecks.any{it.id==c.entityId||it.farmId==c.farmId&&it.animalId==x.id&&it.date>c.date})return no()
    s.copy(nativeAnimalChecks=s.nativeAnimalChecks+NativeAnimalCheck(c.entityId,c.farmId,x.id,c.date,c.type,c.reference.trim()))
   }
   "field.animalExit"->{
    val x=s.nativeAnimals.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="registered"}?:return no()
    val h=s.nativeHerds.find{it.id==x.herdId&&it.farmId==c.farmId}?:return no()
    if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||h.version==Int.MAX_VALUE||h.version.toLong()!=c.studioValue||h.count<1||c.date<x.date||c.type !in setOf("departure","death")||!label(c.reference)||s.nativeAnimalChecks.any{it.farmId==c.farmId&&it.animalId==x.id&&it.date>c.date}||s.nativeSectorEvents.any{it.farmId==c.farmId&&it.targetId==h.id&&it.sector=="herd"&&it.date>c.date}||c.type=="departure"&&NativeHerdSafety.blocked(s,c.farmId,h.id,c.date))return no()
    s.copy(nativeAnimals=s.nativeAnimals.map{if(it.id==x.id)it.copy(status=c.type,version=x.version+1,exitDate=c.date,exitReference=c.reference.trim())else it},nativeHerds=s.nativeHerds.map{if(it.id==h.id)it.copy(count=h.count-1,version=h.version+1)else it},nativeSectorEvents=s.nativeSectorEvents+NativeSectorEvent(c.id,c.farmId,h.id,"herd",c.type,c.date,1,c.reference.trim()))
   }
   "field.water"->{
    val f=s.nativeFish.find{it.id==c.cycleId&&it.farmId==c.farmId&&it.end==null}?:return no()
    val oxygen=c.quantity?:return no()
    if(c.expectedVersion!=0||c.date<f.start||s.nativePondChecks.any{it.id==c.entityId}||c.studioValue !in 0..1400||c.studioSecond !in -100..600||oxygen !in 0..100000||!label(c.reference))return no()
    s.copy(nativePondChecks=s.nativePondChecks+NativePondCheck(c.entityId,c.farmId,f.id,c.date,c.studioValue,c.studioSecond,oxygen,c.reference.trim()))
   }
   else->return no()
  }
  return FarmResult(next.copy(outbox=next.outbox+c))
 }
}
