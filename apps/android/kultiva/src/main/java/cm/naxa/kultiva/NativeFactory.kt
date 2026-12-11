package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeBatch(val id:String,val farmId:String,val lotId:String,val product:String,val inputG:Long,val outputG:Long,val date:String,val reference:String,val quality:String="held",val version:Int=1,val reviewReference:String?=null,val reviewDate:String?=null)
@Serializable data class NativeCold(val id:String,val farmId:String,val batchId:String,val date:String,val temperatureDeciC:Long,val reference:String)
@Serializable data class NativeFoodStorageHistory(val type:String,val date:String,val reference:String,val quantityG:Long,val expectedG:Long?=null,val differenceG:Long?=null,val countReference:String?=null,val reason:String?=null,val lossReference:String?=null,val ledgerId:String?=null,val amountXaf:Long?=null,val decision:String?=null,val inspector:String?=null,val evidenceReference:String?=null,val inspectionReference:String?=null,val approver:String?=null,val temperatureDeciC:Long?=null,val observer:String?=null,val source:String?=null,val compliance:String?=null,val incidentReference:String?=null,val temperatureReference:String?=null,val originLotId:String?=null,val originFarmId:String?=null)
@Serializable data class NativeFoodStorage(val id:String,val farmId:String,val sourceKind:String,val sourceId:String,val location:String,val initialG:Long,val remainingG:Long,val date:String,val lastDate:String,val reference:String,val version:Int=1,val history:List<NativeFoodStorageHistory> = emptyList(),val lossG:Long=0,val originFarmId:String?=null,val originLotId:String?=null,val collectionRouteId:String?=null,val collectionStopId:String?=null,val quarantine:Boolean=false)
@Serializable data class NativeFoodWarehouseHistory(val capacityG:Long,val date:String,val reference:String)
@Serializable data class NativeFoodWarehouse(val id:String,val farmId:String,val name:String,val capacityG:Long,val date:String,val reference:String,val version:Int=1,val history:List<NativeFoodWarehouseHistory> = emptyList())
object NativeFactory{
 fun warehouseUsed(s:FarmState,farmId:String,name:String)=s.nativeFoodStorage.filter{it.farmId==farmId&&it.location.equals(name.trim(),ignoreCase=true)}.fold(java.math.BigInteger.ZERO){n,x->n+java.math.BigInteger.valueOf(x.remainingG)}
 private fun warehouse(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"FOOD_CAPACITY")
  val rows=s.nativeFoodWarehouses;val w=rows.find{it.farmId==c.farmId&&it.id==c.entityId};val q=c.studioValue
  if(!Agriculture.date(c.date)||!label(c.reference)||c.structure!="confirmed"||q !in 1..9007199254740991L||s.nativeFoodStorage.any{it.farmId==c.farmId&&it.lastDate>c.date}||rows.any{it.farmId==c.farmId&&(it.reference.equals(c.reference.trim(),ignoreCase=true)||it.history.any{h->h.reference.equals(c.reference.trim(),ignoreCase=true)})})return no()
  val cap=java.math.BigInteger.valueOf(q)
  val next=if(c.kind=="factory.warehouse.create"){
   if(c.expectedVersion!=0||rows.any{it.id==c.entityId}||!label(c.name)||rows.any{it.farmId==c.farmId&&it.name.equals(c.name.trim(),ignoreCase=true)}||warehouseUsed(s,c.farmId,c.name)>cap)return no()
   rows+NativeFoodWarehouse(c.entityId,c.farmId,c.name.trim(),q,c.date,c.reference.trim())
  }else{
   if(w==null||w.version!=c.expectedVersion||w.version==Int.MAX_VALUE||c.date<w.date||q==w.capacityG||warehouseUsed(s,c.farmId,w.name)>cap)return no()
   rows.map{if(it.id==w.id)it.copy(capacityG=q,date=c.date,reference=c.reference.trim(),version=w.version+1,history=w.history+NativeFoodWarehouseHistory(w.capacityG,w.date,w.reference))else it}
  }
  return FarmResult(s.copy(nativeFoodWarehouses=next,outbox=s.outbox+c))
 }
 fun lossLedgerStatus(s:FarmState,x:NativeFoodStorage,loss:NativeFoodStorageHistory):String{
  val link=x.history.find{it.type=="loss_link"&&it.lossReference==loss.reference}?:return "unvalued"
  val entries=s.ledgerEntries.filter{it.farmId==x.farmId}
  return if(entries.any{it.id==link.ledgerId}&&entries.none{it.reversalOf==link.ledgerId})"linked_declared" else "reversed_or_missing"
 }
 fun activeIncident(x:NativeFoodStorage)=x.history.lastOrNull{h->h.type=="conservation_incident"&&x.history.none{it.type=="conservation_close"&&it.incidentReference==h.reference}}
 fun incidentOrigin(s:FarmState,x:NativeFoodStorage):String?=when(x.sourceKind){"harvest"->x.sourceId;"batch"->s.nativeBatches.find{it.farmId==x.farmId&&it.id==x.sourceId}?.lotId;else->null}
 fun conservationHeld(s:FarmState,farmId:String,lotId:String)=s.nativeFoodStorage.any{it.farmId==farmId&&incidentOrigin(s,it)==lotId&&activeIncident(it)!=null}
 fun storageBlocked(s:FarmState,x:NativeFoodStorage):Boolean{
  val origin=x.originLotId?:incidentOrigin(s,x)
  if(activeIncident(x)!=null||origin!=null&&conservationHeld(s,x.originFarmId?:x.farmId,origin))return true
  if(x.sourceKind=="collection"||x.quarantine)return true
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
   val available=if(h!=null)Commerce.availableLot(s,c.farmId,h.id)?:return no() else (b?.outputG?:return no())-rows.filter{it.farmId==c.farmId&&it.sourceKind=="batch"&&it.sourceId==b.id}.sumOf{it.remainingG+it.lossG}
   val registered=s.nativeFoodWarehouses.filter{it.farmId==c.farmId};val w=registered.find{it.name.equals(c.name.trim(),ignoreCase=true)}
   if(registered.isNotEmpty()&&(w==null||c.date<w.date||warehouseUsed(s,c.farmId,w.name)+java.math.BigInteger.valueOf(q)>java.math.BigInteger.valueOf(w.capacityG)))return no()
   if(q>available)return no()
   rows+NativeFoodStorage(c.entityId,c.farmId,c.type,c.lotId,w?.name?:c.name.trim(),q,q,c.date,c.date,c.reference.trim())
  }else{
   if(x==null||x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.date<x.lastDate||rows.any{it.farmId==c.farmId&&it.sourceKind==x.sourceKind&&it.sourceId==x.sourceId&&it.lastDate>c.date})return no()
   val entry=when(c.kind){
    "factory.storage.out"->{if(q<=0||q>x.remainingG||storageBlocked(s,x))return no();NativeFoodStorageHistory("out",c.date,c.reference.trim(),q)}
    "factory.storage.temperature"->{
     if(x.remainingG<=0||c.studioSecond !in -1000L..1000L||!label(c.name)||!label(c.offerId))return no()
     NativeFoodStorageHistory("temperature",c.date,c.reference.trim(),x.remainingG,evidenceReference=c.offerId.trim(),temperatureDeciC=c.studioSecond,observer=c.name.trim(),source="declared",compliance="not_assessed")
    }
    "factory.storage.incident"->{
     val measurement=x.history.find{it.type=="temperature"&&it.reference==c.offerId}?:return no()
     if(x.remainingG<=0||activeIncident(x)!=null||x.history.any{it.type=="conservation_incident"&&it.temperatureReference==measurement.reference}||!label(c.name)||!label(c.buyerAlias)||!label(c.plotId))return no()
     NativeFoodStorageHistory("conservation_incident",c.date,c.reference.trim(),x.remainingG,reason=c.buyerAlias.trim(),evidenceReference=c.plotId.trim(),temperatureDeciC=measurement.temperatureDeciC,observer=c.name.trim(),temperatureReference=measurement.reference,originLotId=incidentOrigin(s,x)?:x.originLotId,originFarmId=x.originFarmId?:x.farmId)
    }
    "factory.storage.incidentReview"->{
     val incident=activeIncident(x)?:return no();val measurement=x.history.find{it.type=="temperature"&&it.reference==c.offerId}?:return no()
     if(c.lotId!=incident.reference||x.history.indexOf(measurement)<=x.history.indexOf(incident)||c.type !in setOf("maintain_hold","reviewed_declared")||!label(c.name)||c.name.trim().equals(incident.observer,ignoreCase=true)||!label(c.buyerAlias)||!label(c.plotId)||x.remainingG<=0)return no()
     NativeFoodStorageHistory("conservation_review",c.date,c.reference.trim(),x.remainingG,reason=c.buyerAlias.trim(),decision=c.type,inspector=c.name.trim(),evidenceReference=c.plotId.trim(),incidentReference=incident.reference,temperatureReference=measurement.reference)
    }
    "factory.storage.incidentClose"->{
     val incident=activeIncident(x)?:return no();val review=x.history.lastOrNull()?:return no()
     if(c.lotId!=incident.reference||review.type!="conservation_review"||review.incidentReference!=incident.reference||review.reference!=c.offerId||review.decision!="reviewed_declared"||review.quantityG!=x.remainingG||!label(c.name)||c.name.trim().equals(incident.observer,ignoreCase=true)||c.name.trim().equals(review.inspector,ignoreCase=true)||!label(c.buyerAlias)||!label(c.plotId)||x.remainingG<=0)return no()
     NativeFoodStorageHistory("conservation_close",c.date,c.reference.trim(),x.remainingG,reason=c.buyerAlias.trim(),evidenceReference=c.plotId.trim(),inspectionReference=review.reference,approver=c.name.trim(),incidentReference=incident.reference,compliance="not_assessed")
    }
    "factory.storage.inspect"->{
     if(x.collectionStopId==null||!x.quarantine||x.remainingG<=0||q!=x.remainingG||c.type !in setOf("acceptable_declared","rejected_declared")||!label(c.name)||!label(c.offerId)||!label(c.buyerAlias))return no()
     NativeFoodStorageHistory("quality_inspection",c.date,c.reference.trim(),q,reason=c.buyerAlias.trim(),decision=c.type,inspector=c.name.trim(),evidenceReference=c.offerId.trim())
    }
    "factory.storage.releaseReturn"->{
     val review=x.history.lastOrNull()?:return no()
     if(x.sourceKind!="harvest"||x.collectionStopId==null||!x.quarantine||x.originFarmId!=x.farmId||x.originLotId!=x.sourceId||review.type!="quality_inspection"||review.decision!="acceptable_declared"||review.quantityG!=x.remainingG||review.reference!=c.offerId||!label(c.name)||c.name.trim().equals(review.inspector,ignoreCase=true)||!label(c.buyerAlias)||NativeRecall.held(s,x.farmId,x.sourceId))return no()
     NativeFoodStorageHistory("quality_release_declared",c.date,c.reference.trim(),x.remainingG,reason=c.buyerAlias.trim(),inspectionReference=review.reference,approver=c.name.trim())
    }
    "factory.storage.count"->NativeFoodStorageHistory("count",c.date,c.reference.trim(),q,x.remainingG,q-x.remainingG)
    "factory.storage.approveLoss"->{
     val count=x.history.lastOrNull()?:return no();val difference=count.differenceG?:return no()
     if(count.type!="count"||count.reference!=c.offerId||count.expectedG!=x.remainingG||difference>=0||!label(c.name))return no()
     NativeFoodStorageHistory("loss",c.date,c.reference.trim(),-difference,countReference=count.reference,reason=c.name.trim())
    }
    "factory.storage.linkLoss"->{
     val loss=x.history.find{it.type=="loss"&&it.reference==c.offerId}?:return no()
     val ledger=s.ledgerEntries.find{it.farmId==c.farmId&&it.id==c.plotId}?:return no()
     if(s.outbox.none{it.kind=="ledger.post"&&it.farmId==c.farmId&&it.entityId==ledger.id}||ledger.reversalOf!=null||ledger.date<loss.date||c.date<ledger.date||ledger.amountXaf !in 1..9007199254740991L||s.ledgerEntries.any{it.farmId==c.farmId&&it.reversalOf==ledger.id}||rows.any{r->r.farmId==c.farmId&&r.history.any{h->h.type=="loss_link"&&(h.ledgerId==ledger.id||r.id==x.id&&h.lossReference==loss.reference)}})return no()
     NativeFoodStorageHistory("loss_link",c.date,c.reference.trim(),0,lossReference=loss.reference,ledgerId=ledger.id,amountXaf=ledger.amountXaf)
    }
    else->return no()
   }
   rows.map{if(it.id==x.id)it.copy(remainingG=if(entry.type in setOf("out","loss"))it.remainingG-entry.quantityG else it.remainingG,lossG=it.lossG+(if(entry.type=="loss")entry.quantityG else 0L),quarantine=if(entry.type=="quality_release_declared")false else it.quarantine,lastDate=c.date,version=it.version+1,history=it.history+entry)else it}
  }
  return FarmResult(s.copy(nativeFoodStorage=next,outbox=s.outbox+c))
 }
 private fun label(x:String)=x.trim().isNotEmpty()&&x.trim().length<=120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_NATIVE_FACTORY")
  if(s.farms.none{it.id==c.farmId})return no()
  if(c.kind in setOf("factory.warehouse.create","factory.warehouse.resize"))return warehouse(s,c)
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
