package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeInputLot(val id:String,val farmId:String,val inputId:String,val code:String,val received:String,val expiry:String,val initial:Long,val remaining:Long)
@Serializable data class NativeLotMove(val id:String,val farmId:String,val inputId:String,val lotId:String,val type:String,val quantity:Long,val date:String,val reference:String,val origin:String?=null,val destination:String?=null,val locationSelected:Boolean=false)
@Serializable data class NativeWarehouseHistory(val capacity:Long,val date:String,val reference:String)
@Serializable data class NativeInputWarehouse(val id:String,val farmId:String,val name:String,val unit:String,val capacity:Long,val date:String,val reference:String,val version:Int=1,val history:List<NativeWarehouseHistory> = emptyList())
object NativeInputLots{
 private const val MAX=9007199254740991L
 private fun label(x:String)=x.trim().length in 1..120
 private fun own(s:FarmState,x:NativeInputItem)=s.nativeInputLots.filter{it.farmId==x.farmId&&it.inputId==x.id}
 fun untracked(s:FarmState,x:NativeInputItem)=(x.quantity-own(s,x).sumOf{it.remaining}).coerceAtLeast(0)
 fun next(s:FarmState,x:NativeInputItem,date:String)=own(s,x).filter{it.remaining>0&&it.received<=date&&date<=it.expiry}.sortedWith(compareBy({it.expiry},{it.received},{it.id})).firstOrNull()
 data class LocationQuantity(val location:String?,val quantity:Long)
 fun locations(s:FarmState,l:NativeInputLot):List<LocationQuantity>{
  val all=s.nativeLotMoves.filter{it.farmId==l.farmId&&it.inputId==l.inputId&&it.lotId==l.id}
  val first=all.indexOfFirst{it.type in setOf("relocation","transfer")}
  if(first<0)return listOf(LocationQuantity(null,l.remaining))
  val rows=all.drop(first);val debits=setOf("issue","loss","distribution")
  val balances=linkedMapOf<String?,Long>(null to (l.remaining+rows.filter{it.type in debits}.sumOf{it.quantity}))
  for(m in rows){
   if(m.type in setOf("relocation","transfer")){
    val q=balances[m.origin]?:0;if(q<m.quantity)return emptyList();balances[m.origin]=q-m.quantity;balances[m.destination]=(balances[m.destination]?:0)+m.quantity
   }else if(m.type in debits){
    val active=balances.filterValues{it>0};if(!m.locationSelected&&active.size!=1)return emptyList()
    val origin=if(m.locationSelected)m.origin else active.keys.first();val q=balances[origin]?:0;if(q<m.quantity)return emptyList();balances[origin]=q-m.quantity
   }
  }
  val result=balances.filterValues{it>0}.map{LocationQuantity(it.key,it.value)}
  if(result.sumOf{it.quantity}!=l.remaining)return emptyList()
  return result.ifEmpty{listOf(LocationQuantity(rows.lastOrNull{it.type in setOf("relocation","transfer")}?.destination,0))}
 }
 fun location(s:FarmState,l:NativeInputLot)=locations(s,l).singleOrNull()?.location
 fun withdrawalAllowed(s:FarmState,l:NativeInputLot,q:Long,selected:Boolean,origin:String?):Boolean{
  val rows=locations(s,l);return if(selected)rows.any{it.location==origin&&it.quantity>=q}else rows.size==1&&rows[0].quantity>=q
 }
 fun occupancy(s:FarmState,farmId:String,unit:String,name:String):java.math.BigInteger?{
  var total=java.math.BigInteger.ZERO
  for(l in s.nativeInputLots.filter{it.farmId==farmId}){
   val item=s.nativeInputs.find{it.farmId==farmId&&it.id==l.inputId};if(item?.unit!=unit)continue
   val positions=locations(s,l);if(positions.isEmpty())return null
   for(p in positions)if(p.location?.equals(name.trim(),ignoreCase=true)==true)total+=java.math.BigInteger.valueOf(p.quantity)
  };return total
 }
 private fun warehouse(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_WAREHOUSE")
  val rows=s.nativeInputWarehouses;val w=rows.find{it.farmId==c.farmId&&it.id==c.entityId}
  if(s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference)||c.structure!="confirmed"||c.studioValue !in 1..MAX||s.nativeLotMoves.any{it.farmId==c.farmId&&it.date>c.date}||rows.any{it.farmId==c.farmId&&it.reference.equals(c.reference.trim(),ignoreCase=true)})return no()
  val cap=java.math.BigInteger.valueOf(c.studioValue)
  val next=if(c.kind=="inputlot.warehouseCreate"){
   if(c.expectedVersion!=0||rows.any{it.id==c.entityId}||!label(c.name)||c.unit !in setOf("g","ml","piece")||rows.any{it.farmId==c.farmId&&it.unit==c.unit&&it.name.equals(c.name.trim(),ignoreCase=true)})return no()
   val used=occupancy(s,c.farmId,c.unit!!,c.name)?:return no();if(used>cap)return no()
   rows+NativeInputWarehouse(c.entityId,c.farmId,c.name.trim(),c.unit!!,c.studioValue,c.date,c.reference.trim())
  }else{
   if(w==null||w.version!=c.expectedVersion||w.version==Int.MAX_VALUE||c.date<w.date||c.studioValue==w.capacity||w.history.any{it.reference.equals(c.reference.trim(),ignoreCase=true)})return no()
   val used=occupancy(s,w.farmId,w.unit,w.name)?:return no();if(used>cap)return no()
   rows.map{if(it.id==w.id)it.copy(capacity=c.studioValue,date=c.date,reference=c.reference.trim(),version=w.version+1,history=w.history+NativeWarehouseHistory(w.capacity,w.date,w.reference))else it}
  }
  return FarmResult(s.copy(nativeInputWarehouses=next,outbox=s.outbox+c))
 }
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  if(c.kind in setOf("inputlot.warehouseCreate","inputlot.warehouseResize"))return warehouse(s,c)
  fun no()=FarmResult(null,"INVALID_INPUT_LOT")
  val x=s.nativeInputs.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
  val q=c.studioValue
  if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||!Agriculture.date(c.date)||q !in 1..MAX||!label(c.reference)||s.nativeLotMoves.any{it.farmId==c.farmId&&it.inputId==x.id&&(it.date>c.date||it.reference.equals(c.reference.trim(),ignoreCase=true))})return no()
  if(c.kind in setOf("inputlot.relocate","inputlot.transfer")){
   val l=own(s,x).find{it.id==c.entityId}?:return no();val origin=c.buyerAlias.ifEmpty{null}
   if(c.date<l.received||(c.kind=="inputlot.relocate"&&q!=l.remaining)||q>x.quantity||!label(c.name)||c.structure!="confirmed"||!withdrawalAllowed(s,l,q,true,origin)||origin?.equals(c.name.trim(),ignoreCase=true)==true)return no()
   val registered=s.nativeInputWarehouses.filter{it.farmId==c.farmId&&it.unit==x.unit};val target=registered.find{it.name.equals(c.name.trim(),ignoreCase=true)}
   if(registered.isNotEmpty()){if(target==null||c.date<target.date)return no();val used=occupancy(s,c.farmId,x.unit,target.name)?:return no();if(used+java.math.BigInteger.valueOf(q)>java.math.BigInteger.valueOf(target.capacity))return no()}
   val destination=target?.name?:locations(s,l).firstOrNull{it.location?.equals(c.name.trim(),ignoreCase=true)==true}?.location?:c.name.trim()
   val movement=NativeLotMove(c.id,c.farmId,x.id,l.id,if(c.kind=="inputlot.relocate")"relocation" else "transfer",q,c.date,c.reference.trim(),origin,destination)
   return FarmResult(s.copy(nativeInputs=s.nativeInputs.map{if(it.id==x.id)it.copy(version=x.version+1)else it},nativeLotMoves=s.nativeLotMoves+movement,outbox=s.outbox+c))
  }
  val lots:List<NativeInputLot>;val stock:Long;val type:String;val supplier:String?;val cycleId:String?
  when(c.kind){
   "inputlot.receive"->{if(!label(c.name)||!label(c.buyerAlias)||!Agriculture.date(c.crop)||c.crop<c.date||x.quantity>MAX-q||s.nativeInputLots.any{it.id==c.entityId||it.farmId==c.farmId&&it.inputId==x.id&&it.code.equals(c.name.trim(),ignoreCase=true)})return no()
    lots=s.nativeInputLots+NativeInputLot(c.entityId,c.farmId,x.id,c.name.trim(),c.date,c.crop,q,q);stock=x.quantity+q;type="receipt";supplier=c.buyerAlias.trim();cycleId=null}
   "inputlot.issue","inputlot.loss"->{val lot=own(s,x).find{it.id==c.entityId}?:return no()
    if(c.date<lot.received||q>lot.remaining||q>x.quantity||!withdrawalAllowed(s,lot,q,c.structure=="location_selected",c.offerId.ifEmpty{null}))return no()
    type=if(c.kind=="inputlot.issue")"issue" else "loss";supplier=null
    cycleId=if(type=="issue"){val cy=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId&&it.end==null&&c.date>=it.start}?:return no();if(next(s,x,c.date)?.id!=lot.id)return no();cy.id}else null
    lots=s.nativeInputLots.map{if(it.id==lot.id)it.copy(remaining=lot.remaining-q)else it};stock=x.quantity-q}
   else->return no()
  }
  return FarmResult(s.copy(nativeInputs=s.nativeInputs.map{if(it.id==x.id)it.copy(quantity=stock,version=x.version+1)else it},nativeInputLots=lots,nativeLotMoves=s.nativeLotMoves+NativeLotMove(c.id,c.farmId,x.id,c.entityId,type,q,c.date,c.reference.trim(),origin=if(type!="receipt"&&c.structure=="location_selected")c.offerId.ifEmpty{null}else null,locationSelected=type!="receipt"&&c.structure=="location_selected"),nativeInputMoves=s.nativeInputMoves+NativeInputMove(c.id,c.farmId,x.id,type,q,c.date,c.reference.trim(),supplier,cycleId),outbox=s.outbox+c))
 }
}
