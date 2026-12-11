package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeTransportStep(val date:String,val status:String,val reference:String)
@Serializable data class NativeTransportReassignment(val previousCarrier:String,val previousDate:String,val previousCapacityG:Long,val carrier:String,val plannedDate:String,val capacityG:Long,val date:String,val reference:String)
@Serializable data class NativeTransport(val id:String,val farmId:String,val orderId:String,val carrierAlias:String,val plannedDate:String,val capacityG:Long,val reference:String,val status:String="planned",val version:Int=1,val history:List<NativeTransportStep> = emptyList(),val reassignments:List<NativeTransportReassignment> = emptyList())
@Serializable data class NativeCollectionStop(val id:String,val sourceFarmId:String,val lotId:String,val quantityG:Long,val latitudeE6:Long,val longitudeE6:Long,val source:String,val consentReference:String,val status:String="planned",val accuracyM:Long?=null,val collectedG:Long?=null,val custody:String?=null,val returnedG:Long=0,val receiptStorageId:String?=null)
@Serializable data class NativeCollectionEvent(val type:String,val date:String,val reference:String,val stopId:String?=null,val status:String?=null,val reason:String?=null,val stopIds:List<String> = emptyList(),val quantityG:Long?=null,val handoverBy:String?=null,val custodian:String?=null,val recipient:String?=null,val destinationFarmId:String?=null,val warehouseId:String?=null,val storageId:String?=null)
@Serializable data class NativeCollectionRoute(val id:String,val farmId:String,val carrier:String,val capacityG:Long,val plannedDate:String,val date:String,val lastDate:String,val reference:String,val status:String="planned",val version:Int=1,val stops:List<NativeCollectionStop> = emptyList(),val history:List<NativeCollectionEvent> = emptyList())
object NativeLogistics {
 private fun ready(s:FarmState,x:NativeCollectionStop)=(Commerce.availableLot(s,x.sourceFarmId,x.lotId)?:0)>=x.quantityG
 fun plannedG(r:NativeCollectionRoute)=r.stops.fold(java.math.BigInteger.ZERO){n,x->n+java.math.BigInteger.valueOf(x.quantityG)}
 fun suggestedOrder(stops:List<NativeCollectionStop>):List<NativeCollectionStop>{
  if(stops.size<2)return stops.toList()
  val pending=stops.drop(1).toMutableList();val out=mutableListOf(stops.first())
  fun score(a:NativeCollectionStop,b:NativeCollectionStop):Long{val dy=a.latitudeE6-b.latitudeE6;val raw=kotlin.math.abs(a.longitudeE6-b.longitudeE6);val dx=minOf(raw,360000000L-raw);return dx*dx+dy*dy}
  while(pending.isNotEmpty()){var best=0;for(i in 1 until pending.size)if(score(out.last(),pending[i])<score(out.last(),pending[best]))best=i;out.add(pending.removeAt(best))};return out
 }
 fun receiptRemaining(r:NativeCollectionRoute,stop:NativeCollectionStop)=(r.history.find{it.type=="handover"&&it.stopId==stop.id}?.quantityG?:0L)-r.history.filter{it.type=="receipt"&&it.stopId==stop.id}.sumOf{it.quantityG?:0L}
 private fun collection(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_COLLECTION_ROUTE")
  val rows=s.nativeCollectionRoutes;val r=rows.find{it.id==c.entityId&&it.farmId==c.farmId}
  if(c.structure!="confirmed")return no()
  var storage=s.nativeFoodStorage
  val next=if(c.kind=="logistics.route.create"){
   if(c.expectedVersion!=0||rows.any{it.id==c.entityId}||!label(c.name)||!Agriculture.date(c.crop)||c.crop<c.date||c.studioValue !in 1..9007199254740991L)return no()
   rows+NativeCollectionRoute(c.entityId,c.farmId,c.name.trim(),c.studioValue,c.crop,c.date,c.date,c.reference.trim())
  }else{
   if(r==null||r.version!=c.expectedVersion||r.version==Int.MAX_VALUE||c.date<r.lastDate||r.reference.equals(c.reference.trim(),ignoreCase=true)||r.history.any{it.reference.equals(c.reference.trim(),ignoreCase=true)})return no()
   var stops=r.stops;var status=r.status
   val entry=when(c.kind){
    "logistics.route.add"->{
     if(status!="planned"||stops.size>=50||s.farms.none{it.id==c.plotId}||c.quantity==null||c.quantity !in 1..9007199254740991L||!label(c.buyerAlias)||c.careSpread!="consented"||c.type !in setOf("manual","gps_declared","device_position")||c.type=="device_position"&&(c.locationAccuracyM?:0L) !in 1..100000L||c.studioValue !in -90000000L..90000000L||c.studioSecond !in -180000000L..180000000L||plannedG(r)+java.math.BigInteger.valueOf(c.quantity)>java.math.BigInteger.valueOf(r.capacityG))return no()
     val stop=NativeCollectionStop(c.id,c.plotId,c.lotId,c.quantity,c.studioValue,c.studioSecond,c.type,c.buyerAlias.trim(),accuracyM=if(c.type=="device_position")c.locationAccuracyM else null)
     val h=s.events.find{it.id==stop.lotId&&it.farmId==stop.sourceFarmId&&it.type=="harvest"&&it.unit=="g"}?:return no()
     if(h.date>r.plannedDate||!ready(s,stop)||rows.any{t->t.status in setOf("planned","started")&&t.stops.any{it.sourceFarmId==stop.sourceFarmId&&it.lotId==stop.lotId}})return no()
     stops=stops+stop;NativeCollectionEvent("add_stop",c.date,c.reference.trim(),stopId=stop.id)
    }
    "logistics.route.optimize"->{
     if(status!="planned"||stops.size<3)return no();val ordered=suggestedOrder(stops);if(ordered==stops)return no();stops=ordered;NativeCollectionEvent("reorder",c.date,c.reference.trim(),stopIds=ordered.map{it.id})
    }
    "logistics.route.pickup"->{
     val stop=stops.find{it.id==c.offerId}?:return no();val q=c.quantity?:return no()
     if(status!="started"||stop.status!="visited"||stop.collectedG!=null||q !in 1..stop.quantityG||!label(c.name)||!label(c.buyerAlias)||(Commerce.availableLot(s,stop.sourceFarmId,stop.lotId)?:0)<q)return no()
     stops=stops.map{if(it.id==stop.id)it.copy(collectedG=q,custody="in_transit")else it};NativeCollectionEvent("pickup",c.date,c.reference.trim(),stopId=stop.id,quantityG=q,handoverBy=c.name.trim(),custodian=c.buyerAlias.trim())
    }
    "logistics.route.quarantine"->{
     val stop=stops.find{it.id==c.offerId}?:return no()
     if(status!="started"||stop.custody!="in_transit"||!label(c.name))return no()
     stops=stops.map{if(it.id==stop.id)it.copy(custody="quarantined_transit")else it};NativeCollectionEvent("quarantine",c.date,c.reference.trim(),stopId=stop.id,reason=c.name.trim())
    }
    "logistics.route.return","logistics.route.receive"->{
     val stop=stops.find{it.id==c.offerId}?:return no();val collected=stop.collectedG?:return no();val q=c.quantity?:return no();val returning=c.kind=="logistics.route.return"
     if(q<=0||q>(if(returning)collected-stop.returnedG else receiptRemaining(r,stop))||!label(c.name)||!label(c.buyerAlias))return no()
     val hand=r.history.find{it.type=="handover"&&it.stopId==stop.id}
     val targetFarm=if(returning)stop.sourceFarmId else c.plotId
     val remaining=if(returning)collected-stop.returnedG else receiptRemaining(r,stop)
     if(!returning&&r.history.any{it.type=="receipt"&&it.stopId==stop.id&&it.destinationFarmId!=targetFarm})return no()
     if(if(returning)status!="started"||stop.custody !in setOf("in_transit","quarantined_transit") else status !in setOf("started","closed")||stop.custody!="handed_over_declared"||hand?.recipient!=c.name.trim())return no()
     val w=s.nativeFoodWarehouses.find{it.farmId==targetFarm&&it.id==c.lotId}?:return no()
     if(s.farms.none{it.id==targetFarm}||c.date<w.date||storage.any{it.id==c.id||it.farmId==targetFarm&&(it.lastDate>c.date||it.reference.equals(c.reference.trim(),ignoreCase=true)||it.history.any{h->h.reference.equals(c.reference.trim(),ignoreCase=true)})})return no()
     if(NativeFactory.warehouseUsed(s,targetFarm,w.name)+java.math.BigInteger.valueOf(q)>java.math.BigInteger.valueOf(w.capacityG))return no()
     val quarantine=!returning||stop.custody=="quarantined_transit"||NativeRecall.held(s,stop.sourceFarmId,stop.lotId)
     storage=storage+NativeFoodStorage(c.id,targetFarm,if(returning)"harvest" else "collection",if(returning)stop.lotId else stop.id,w.name,q,q,c.date,c.date,c.reference.trim(),originFarmId=stop.sourceFarmId,originLotId=stop.lotId,collectionRouteId=r.id,collectionStopId=stop.id,quarantine=quarantine)
     stops=stops.map{if(it.id==stop.id)it.copy(custody=if(q==remaining){if(returning)"returned_declared" else "received_declared"}else it.custody,returnedG=if(returning)it.returnedG+q else it.returnedG,receiptStorageId=c.id)else it}
     NativeCollectionEvent(if(returning)"return" else "receipt",c.date,c.reference.trim(),stopId=stop.id,quantityG=q,recipient=c.name.trim(),reason=c.buyerAlias.trim(),destinationFarmId=targetFarm,warehouseId=w.id,storageId=c.id)
    }
    "logistics.route.handover"->{
     val stop=stops.find{it.id==c.offerId}?:return no()
     if(status!="started"||stop.custody!="in_transit"||!label(c.name)||c.quantity==null||c.quantity<=0||c.quantity!=(stop.collectedG?:0L)-stop.returnedG||NativeRecall.held(s,stop.sourceFarmId,stop.lotId))return no()
     stops=stops.map{if(it.id==stop.id)it.copy(custody="handed_over_declared")else it};NativeCollectionEvent("handover",c.date,c.reference.trim(),stopId=stop.id,quantityG=c.quantity,recipient=c.name.trim())
    }
    "logistics.route.step"->{
     status=when{c.type=="started"&&status=="planned"&&stops.isNotEmpty()&&c.date>=r.plannedDate&&stops.all{ready(s,it)}->"started";c.type=="cancelled"&&status=="planned"->"cancelled";c.type=="closed"&&status=="started"&&stops.all{it.status!="planned"&&it.custody !in setOf("in_transit","quarantined_transit")}->"closed";else->return no()}
     NativeCollectionEvent("route_step",c.date,c.reference.trim(),status=status)
    }
    "logistics.route.visit"->{
     val stop=stops.firstOrNull{it.status=="planned"}?:return no()
     if(status!="started"||stop.id!=c.offerId||c.type !in setOf("visited","skipped")||c.type=="visited"&&!ready(s,stop)||c.type=="skipped"&&!label(c.name))return no()
     stops=stops.map{if(it.id==stop.id)it.copy(status=c.type)else it};NativeCollectionEvent("stop_step",c.date,c.reference.trim(),stop.id,c.type,if(c.type=="skipped")c.name.trim()else null)
    }
    else->return no()
   }
   rows.map{if(it.id==r.id)it.copy(stops=stops,status=status,lastDate=c.date,version=r.version+1,history=r.history+entry)else it}
  }
  return FarmResult(s.copy(nativeCollectionRoutes=next,nativeFoodStorage=storage,outbox=s.outbox+c))
 }
 private fun label(v:String)=v.trim().isNotEmpty()&&v.trim().length<=120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_NATIVE_TRANSPORT")
  if(s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference))return no()
  if(c.kind.startsWith("logistics.route."))return collection(s,c)
  val next=when(c.kind){
   "logistics.create"->{
    val o=s.orders.find{it.id==c.plotId&&it.farmId==c.farmId&&it.state in setOf("reserved","partial")}?:return no()
    if(NativeRecall.held(s,c.farmId,o.lotId))return no()
    if(c.expectedVersion!=0||s.nativeTransports.any{it.id==c.entityId}||!label(c.name)||c.studioValue !in (o.quantityG-Commerce.deliveredG(o))..9007199254740991L||c.studioValue<=0)return no()
    s.copy(nativeTransports=s.nativeTransports+NativeTransport(c.entityId,c.farmId,o.id,c.name.trim(),c.date,c.studioValue,c.reference.trim()))
   }
   "logistics.reassign"->{
    val x=s.nativeTransports.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    val o=s.orders.find{it.id==x.orderId&&it.farmId==c.farmId&&it.state in setOf("reserved","partial")}?:return no()
    if(x.status!="planned"||x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||NativeRecall.held(s,c.farmId,o.lotId)||c.structure!="confirmed"||!label(c.name)||!Agriculture.date(c.crop)||c.crop<c.date||c.studioValue !in 1..9007199254740991L||c.studioValue<o.quantityG-Commerce.deliveredG(o)||x.reassignments.any{it.date>c.date||it.reference.equals(c.reference.trim(),ignoreCase=true)}||s.nativeTransports.any{it.id!=x.id&&it.farmId==c.farmId&&it.orderId==o.id&&it.status=="dispatched"})return no()
    if(x.carrierAlias==c.name.trim()&&x.plannedDate==c.crop&&x.capacityG==c.studioValue)return no()
    val record=NativeTransportReassignment(x.carrierAlias,x.plannedDate,x.capacityG,c.name.trim(),c.crop,c.studioValue,c.date,c.reference.trim())
    s.copy(nativeTransports=s.nativeTransports.map{if(it.id==x.id&&it.farmId==x.farmId)it.copy(carrierAlias=record.carrier,plannedDate=record.plannedDate,capacityG=record.capacityG,version=it.version+1,reassignments=it.reassignments+record)else it})
   }
   "logistics.step"->{
    val x=s.nativeTransports.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    val o=s.orders.find{it.id==x.orderId&&it.farmId==c.farmId}?:return no()
    val allowed=when(x.status){"planned"->setOf("dispatched","cancelled");"dispatched"->setOf("received","returned");else->emptySet()}
    if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.type !in allowed||c.date<x.plannedDate||x.history.any{it.date>c.date}||x.reassignments.any{it.date>c.date})return no()
    if(c.type=="dispatched"&&(NativeRecall.held(s,c.farmId,o.lotId)||o.state !in setOf("reserved","partial")||x.capacityG<o.quantityG-Commerce.deliveredG(o)||s.nativeTransports.any{it.id!=x.id&&it.farmId==c.farmId&&it.orderId==o.id&&it.status=="dispatched"}))return no()
    if(c.type=="received"&&(o.state!="delivered"||NativeRecall.held(s,c.farmId,o.lotId)))return no()
    s.copy(nativeTransports=s.nativeTransports.map{if(it.id==x.id&&it.farmId==x.farmId)it.copy(status=c.type,version=x.version+1,history=it.history+NativeTransportStep(c.date,c.type,c.reference.trim()))else it})
   }
   else->return no()
  }
  return FarmResult(next.copy(outbox=next.outbox+c))
 }
}
