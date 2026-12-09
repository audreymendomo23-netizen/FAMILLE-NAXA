package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import java.math.BigInteger
@Serializable data class NativeHerd(val id:String,val farmId:String,val name:String,val species:String,val start:String,val count:Long,val version:Int=1)
@Serializable data class NativePond(val id:String,val farmId:String,val name:String,val areaM2:Long)
@Serializable data class NativeFish(val id:String,val farmId:String,val pondId:String,val species:String,val start:String,val count:Long,val version:Int=1,val end:String?=null)
@Serializable data class NativeSectorEvent(val id:String,val farmId:String,val targetId:String,val sector:String,val type:String,val date:String,val quantity:Long,val note:String)
@Serializable data class NativeFinanceEntry(val id:String,val farmId:String,val date:String,val nature:String,val amountXaf:Long,val reference:String,val locked:Boolean=false,val version:Int=1)
object NativeSectors {
 private const val MAX=9007199254740991L
 private fun label(v:String)=v.trim().isNotEmpty()&&v.trim().length<=120
 private fun positive(v:Long)=v in 1..MAX
 private fun later(s:FarmState,c:FarmCommand,sector:String)=s.nativeSectorEvents.any{it.farmId==c.farmId&&it.targetId==c.entityId&&it.sector==sector&&it.date>c.date}
 fun financeTotals(s:FarmState,farmId:String):Map<String,String> = listOf("income","expense","budget","receivable","payable").associateWith{kind->s.nativeFinance.filter{it.farmId==farmId&&it.nature==kind}.fold(BigInteger.ZERO){n,e->n+BigInteger.valueOf(e.amountXaf)}.toString()}
 fun apply(s:FarmState,c:FarmCommand):FarmResult {
  fun reject()=FarmResult(null,"INVALID_NATIVE_SECTOR")
  if(s.farms.none{it.id==c.farmId})return reject()
  val next=when(c.kind){
   "sector.herd.create"->{
    if(c.expectedVersion!=0||s.nativeHerds.any{it.id==c.entityId}||!label(c.name)||!label(c.crop)||!positive(c.studioValue)||!Agriculture.date(c.date))return reject()
    s.copy(nativeHerds=s.nativeHerds+NativeHerd(c.entityId,c.farmId,c.name.trim(),c.crop.trim(),c.date,c.studioValue))
   }
   "sector.herd.event"->{
    val h=s.nativeHerds.find{it.id==c.entityId&&it.farmId==c.farmId}?:return reject()
    if(h.version!=c.expectedVersion||h.version==Int.MAX_VALUE||!positive(c.studioValue)||!Agriculture.date(c.date)||c.date<h.start||later(s,c,"herd")||!label(c.reference)||c.type !in setOf("birth","arrival","death","departure","feed","weight","vaccination","health_observation"))return reject()
    if(c.type=="departure"&&NativeHerdSafety.blocked(s,c.farmId,h.id,c.date))return reject()
    val q=c.studioValue
    if(c.type=="vaccination"&&q>h.count||c.type=="health_observation"&&q!=1L||c.type in setOf("feed","weight","health_observation")&&h.count==0L)return reject()
    val delta=when(c.type){"birth","arrival"->q;"death","departure"->-q;else->0L}
    val count=h.count+delta;if(count !in 0..MAX)return reject()
    if(delta<0&&count<s.nativeAnimals.count{it.farmId==c.farmId&&it.herdId==h.id&&it.status=="registered"}.toLong())return reject()
    s.copy(nativeHerds=s.nativeHerds.map{if(it.id==h.id&&it.farmId==h.farmId)it.copy(count=count,version=h.version+1)else it},nativeSectorEvents=s.nativeSectorEvents+NativeSectorEvent(c.id,c.farmId,h.id,"herd",c.type,c.date,q,c.reference.trim()))
   }
   "sector.pond.create"->{
    if(c.expectedVersion!=0||s.nativePonds.any{it.id==c.entityId}||!label(c.name)||!positive(c.areaM2))return reject()
    s.copy(nativePonds=s.nativePonds+NativePond(c.entityId,c.farmId,c.name.trim(),c.areaM2))
   }
   "sector.fish.create"->{
    if(c.expectedVersion!=0||s.nativeFish.any{it.id==c.entityId}||s.nativePonds.none{it.id==c.plotId&&it.farmId==c.farmId}||s.nativeFish.any{it.pondId==c.plotId&&it.farmId==c.farmId&&it.end==null}||!label(c.crop)||!positive(c.studioValue)||!Agriculture.date(c.date))return reject()
    s.copy(nativeFish=s.nativeFish+NativeFish(c.entityId,c.farmId,c.plotId,c.crop.trim(),c.date,c.studioValue))
   }
   "sector.fish.event","sector.fish.close"->{
    val f=s.nativeFish.find{it.id==c.entityId&&it.farmId==c.farmId&&it.end==null}?:return reject()
    if(f.version!=c.expectedVersion||f.version==Int.MAX_VALUE||!Agriculture.date(c.date)||c.date<f.start||later(s,c,"fish"))return reject()
    if(c.kind=="sector.fish.close"){
     if(f.count!=0L||s.nativePondChecks.any{it.farmId==c.farmId&&it.cycleId==f.id&&it.date>c.date})return reject()
     s.copy(nativeFish=s.nativeFish.map{if(it.id==f.id&&it.farmId==f.farmId)it.copy(end=c.date,version=f.version+1)else it})
    }else{
     val q=c.studioValue
     if(!positive(q)||!label(c.reference)||c.type !in setOf("mortality","harvest","feed","weight","water_observation")||c.type=="water_observation"&&q!=1L||f.count==0L)return reject()
     val count=f.count-(if(c.type in setOf("mortality","harvest"))q else 0L);if(count<0)return reject()
     s.copy(nativeFish=s.nativeFish.map{if(it.id==f.id&&it.farmId==f.farmId)it.copy(count=count,version=f.version+1)else it},nativeSectorEvents=s.nativeSectorEvents+NativeSectorEvent(c.id,c.farmId,f.id,"fish",c.type,c.date,q,c.reference.trim()))
    }
   }
   "sector.finance.record"->{
    if(c.expectedVersion!=0||s.nativeFinance.any{it.id==c.entityId||it.farmId==c.farmId&&it.reference.equals(c.reference.trim(),ignoreCase=true)}||!Agriculture.date(c.date)||c.type !in setOf("income","expense","budget","receivable","payable")||!positive(c.studioValue)||!label(c.reference))return reject()
    s.copy(nativeFinance=s.nativeFinance+NativeFinanceEntry(c.entityId,c.farmId,c.date,c.type,c.studioValue,c.reference.trim()))
   }
   "sector.finance.lock"->{
    val f=s.nativeFinance.find{it.id==c.entityId&&it.farmId==c.farmId}?:return reject()
    if(f.locked||f.version!=c.expectedVersion||!Agriculture.date(c.date)||c.date<f.date||!label(c.reference))return reject()
    s.copy(nativeFinance=s.nativeFinance.map{if(it.id==f.id&&it.farmId==f.farmId)it.copy(locked=true,version=f.version+1)else it})
   }
   else->return reject()
  }
  return FarmResult(next.copy(outbox=next.outbox+c))
 }
}
