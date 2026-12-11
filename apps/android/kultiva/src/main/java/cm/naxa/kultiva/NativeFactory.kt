package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeBatch(val id:String,val farmId:String,val lotId:String,val product:String,val inputG:Long,val outputG:Long,val date:String,val reference:String,val quality:String="held",val version:Int=1,val reviewReference:String?=null,val reviewDate:String?=null)
@Serializable data class NativeCold(val id:String,val farmId:String,val batchId:String,val date:String,val temperatureDeciC:Long,val reference:String)
@Serializable data class NativeFoodStorageHistory(val type:String,val date:String,val reference:String,val quantityG:Long,val expectedG:Long?=null,val differenceG:Long?=null)
@Serializable data class NativeFoodStorage(val id:String,val farmId:String,val sourceKind:String,val sourceId:String,val location:String,val initialG:Long,val remainingG:Long,val date:String,val lastDate:String,val reference:String,val version:Int=1,val history:List<NativeFoodStorageHistory> = emptyList())
object NativeFactory{
 fun storageBlocked(s:FarmState,x:NativeFoodStorage):Boolean{
  val b=if(x.sourceKind=="batch")s.nativeBatches.find{it.id==x.sourceId&&it.farmId==x.farmId}else null
  return NativeRecall.held(s,x.farmId,b?.lotId?:x.sourceId)||(x.sourceKind=="batch"&&b?.quality!="released_declared")
 }
 private fun storage(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_FOOD_STORAGE")
  val rows=s.nativeFoodStorage;val x=rows.find{it.id==c.entityId&&it.farmId==c.farmId};val q=c.studioValue
  if(!Agriculture.date(c.date)||!label(c.reference)||c.structure!="confirmed"||q !in 0..9007199254740991L||rows.any{it.farmId==c.farmId&&(it.reference.equals(c.reference.trim(),ignoreCase=true)||it.history.any{h->h.reference.equals(c.reference.trim(),ignoreCase=true)})})return no()
  val next=if(c.kind=="factory.storage.in"){
   if(c.expectedVersion!=0||rows.any{it.id==c.entityId}||c.type !in setOf("harvest","batch")||!label(c.name)||q<=0)return no()
   val h=if(c.type=="harvest")s.events.find{it.id==c.lotId&&it.farmId==c.farmId&&it.type=="harvest"&&it.unit=="g"}else null
   val b=if(c.type=="batch")s.nativeBatches.find{it.id==c.lotId&&it.farmId==c.farmId}else null
   val start=h?.date?:b?.date?:return no()
   if(c.date<start||rows.any{it.farmId==c.farmId&&it.sourceKind==c.type&&it.sourceId==c.lotId&&it.lastDate>c.date})return no()
   val available=if(h!=null)Commerce.availableLot(s,c.farmId,h.id)?:return no() else (b?.outputG?:return no())-rows.filter{it.farmId==c.farmId&&it.sourceKind=="batch"&&it.sourceId==b.id}.sumOf{it.remainingG}
   if(q>available)return no()
   rows+NativeFoodStorage(c.entityId,c.farmId,c.type,c.lotId,c.name.trim(),q,q,c.date,c.date,c.reference.trim())
  }else{
   if(x==null||x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.date<x.lastDate||rows.any{it.farmId==c.farmId&&it.sourceKind==x.sourceKind&&it.sourceId==x.sourceId&&it.lastDate>c.date})return no()
   val entry=when(c.kind){
    "factory.storage.out"->{if(q<=0||q>x.remainingG||storageBlocked(s,x))return no();NativeFoodStorageHistory("out",c.date,c.reference.trim(),q)}
    "factory.storage.count"->NativeFoodStorageHistory("count",c.date,c.reference.trim(),q,x.remainingG,q-x.remainingG)
    else->return no()
   }
   rows.map{if(it.id==x.id)it.copy(remainingG=if(entry.type=="out")it.remainingG-q else it.remainingG,lastDate=c.date,version=it.version+1,history=it.history+entry)else it}
  }
  return FarmResult(s.copy(nativeFoodStorage=next,outbox=s.outbox+c))
 }
 private fun label(x:String)=x.trim().isNotEmpty()&&x.trim().length<=120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_NATIVE_FACTORY")
  if(s.farms.none{it.id==c.farmId})return no()
  if(c.kind.startsWith("factory.storage."))return storage(s,c)
  val next=when(c.kind){
   "factory.batch.create"->{
    val h=s.events.find{it.id==c.lotId&&it.farmId==c.farmId&&it.type=="harvest"&&it.unit=="g"}?:return no()
    val available=Commerce.availableLot(s,c.farmId,h.id)?:return no()
    if(c.expectedVersion!=0||s.nativeBatches.any{it.id==c.entityId}||!label(c.name)||!label(c.reference)||!Agriculture.date(c.date)||c.date<h.date||c.studioValue !in 1..available||c.studioSecond !in 1..c.studioValue)return no()
    s.copy(nativeBatches=s.nativeBatches+NativeBatch(c.entityId,c.farmId,h.id,c.name.trim(),c.studioValue,c.studioSecond,c.date,c.reference.trim()))
   }
   "factory.batch.review","factory.batch.hold"->{
    val x=s.nativeBatches.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    val quality=if(c.kind=="factory.batch.hold")"held" else c.type
    if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||!label(c.reference)||!Agriculture.date(c.date)||c.date<x.date||x.reviewDate?.let{c.date<it}==true)return no()
    if(c.kind=="factory.batch.review"&&quality=="released_declared"&&NativeRecall.held(s,c.farmId,x.lotId))return no()
    if(c.kind=="factory.batch.hold"&&x.quality!="released_declared"||c.kind=="factory.batch.review"&&(x.quality!="held"||quality !in setOf("released_declared","rejected")))return no()
    s.copy(nativeBatches=s.nativeBatches.map{if(it.id==x.id)it.copy(quality=quality,version=x.version+1,reviewReference=c.reference.trim(),reviewDate=c.date)else it})
   }
   "factory.cold.record"->{
    val x=s.nativeBatches.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
    if(c.expectedVersion!=0||s.nativeCold.any{it.id==c.entityId}||!label(c.reference)||!Agriculture.date(c.date)||c.date<x.date||c.studioValue !in -1000..1000)return no()
    s.copy(nativeCold=s.nativeCold+NativeCold(c.entityId,c.farmId,x.id,c.date,c.studioValue,c.reference.trim()))
   }
   else->return no()
  }
  return FarmResult(next.copy(outbox=next.outbox+c))
 }
}
