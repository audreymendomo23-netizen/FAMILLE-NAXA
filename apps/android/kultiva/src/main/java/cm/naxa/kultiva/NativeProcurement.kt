package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeInputItem(val id:String,val farmId:String,val name:String,val sku:String,val unit:String,val quantity:Long=0,val version:Int=1)
@Serializable data class NativeInputMove(val id:String,val farmId:String,val inputId:String,val type:String,val quantity:Long,val date:String,val reference:String,val supplier:String?=null,val cycleId:String?=null)
@Serializable data class NativePurchase(val id:String,val farmId:String,val groupId:String,val voteId:String,val product:String,val quantityG:Long,val budgetXaf:Long,val date:String,val reference:String,val received:Boolean=false,val receiptId:String?=null,val amountXaf:Long?=null,val receiptDate:String?=null)
@Serializable data class NativePurchaseReceipt(val id:String,val farmId:String,val purchaseId:String,val inputId:String,val quantityG:Long,val amountXaf:Long,val date:String,val reference:String,val supplier:String,val physicalLotId:String?=null)
@Serializable data class NativePurchaseAllocation(val id:String,val farmId:String,val purchaseId:String,val memberId:String,val inputId:String,val quantityG:Long,val date:String,val reference:String,val receiptId:String?=null)
object NativeProcurement {
 fun receipts(s:FarmState,p:NativePurchase):List<NativePurchaseReceipt> = s.nativePurchaseReceipts.filter{it.farmId==p.farmId&&it.purchaseId==p.id}
 fun remainingG(s:FarmState,p:NativePurchase)=if(p.received)0L else p.quantityG-receipts(s,p).sumOf{it.quantityG}
 fun remainingXaf(s:FarmState,p:NativePurchase)=p.budgetXaf-(p.amountXaf?:0)
 fun receivedInput(s:FarmState,p:NativePurchase):NativeInputItem?{
  val cmd=s.outbox.find{it.kind=="procurement.receive"&&it.farmId==p.farmId&&it.entityId==p.receiptId&&it.plotId==p.id}?:return null
  return s.nativeInputs.find{it.farmId==p.farmId&&it.id==cmd.lotId&&it.unit=="g"}
 }
 private const val MAX=9007199254740991L
 private fun label(x:String)=x.trim().length in 1..120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_STOCK_OR_PURCHASE")
  if(s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference))return no()
  val next=when(c.kind){
   "stock.create"->{
    if(c.expectedVersion!=0||!label(c.name)||c.unit !in setOf("g","ml","piece")||s.nativeInputs.any{it.id==c.entityId||it.farmId==c.farmId&&it.sku.equals(c.reference.trim(),ignoreCase=true)})return no()
    s.copy(nativeInputs=s.nativeInputs+NativeInputItem(c.entityId,c.farmId,c.name.trim(),c.reference.trim().uppercase(java.util.Locale.ROOT),c.unit!!))}
   "stock.move"->{
    val x=s.nativeInputs.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.studioValue !in 1..MAX||c.type !in setOf("receipt","issue","loss")||c.type=="receipt"&&!label(c.name))return no()
    val cycle=if(c.type=="issue")s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId&&it.end==null&&c.date>=it.start}?:return no() else null
    if(c.type!="receipt"&&c.studioValue>NativeInputLots.untracked(s,x))return no()
    val q=x.quantity+(if(c.type=="receipt")c.studioValue else -c.studioValue)
    if(q !in 0..MAX)return no()
    s.copy(nativeInputs=s.nativeInputs.map{if(it.id==x.id)it.copy(quantity=q,version=x.version+1)else it},nativeInputMoves=s.nativeInputMoves+NativeInputMove(c.id,c.farmId,x.id,c.type,c.studioValue,c.date,c.reference.trim(),if(c.type=="receipt")c.name.trim()else null,cycle?.id))}
   "procurement.create"->{
    val v=s.coopVotes.find{it.id==c.plotId&&it.farmId==c.farmId&&it.closeDate!=null}?:return no()
    if(c.expectedVersion!=0||c.date<v.closeDate!!||!label(c.name)||v.title.trim().equals("Achat : "+c.name.trim(),ignoreCase=true).not()||v.ballots.count{it.choice=="yes"}<=v.ballots.count{it.choice=="no"}||v.ballots.size.toLong()<v.quorum||c.studioValue !in 1..MAX||c.studioSecond !in 1..MAX||s.nativePurchases.any{it.id==c.entityId||it.farmId==c.farmId&&it.voteId==v.id})return no()
    s.copy(nativePurchases=s.nativePurchases+NativePurchase(c.entityId,c.farmId,v.groupId,v.id,c.name.trim(),c.studioValue,c.studioSecond,c.date,c.reference.trim()))}
   "procurement.receive"->{
    val p=s.nativePurchases.find{it.id==c.plotId&&it.farmId==c.farmId&&!it.received}?:return no()
    val x=s.nativeInputs.find{it.id==c.lotId&&it.farmId==c.farmId&&it.unit=="g"}?:return no()
    val rows=receipts(s,p);val q=c.quantity?:p.quantityG;val remaining=remainingG(s,p);val budget=remainingXaf(s,p)
    if(c.expectedVersion!=x.version||x.version==Int.MAX_VALUE||!x.name.equals(p.product,ignoreCase=true)||c.date<p.date||q !in 1..remaining||c.studioValue !in 1..budget||q<remaining&&c.studioValue==budget||!label(c.buyerAlias)||x.quantity>MAX-q||rows.any{it.inputId!=x.id||it.date>c.date}||s.nativePurchaseReceipts.any{it.id==c.entityId})return no()
    val tracked=c.offerId.isNotEmpty()||c.crop.isNotEmpty()
    if(tracked&&c.quantity==null)return no()
    val moved=if(tracked)NativeInputLots.apply(s,c.copy(kind="inputlot.receive",plotId=x.id,name=c.offerId,studioValue=q)).state?:return no() else s
    val posted=NativeLedger.apply(moved.copy(outbox=s.outbox),c.copy(kind="ledger.post",expectedVersion=0))
    val booked=posted.state?:return no()
    // The original full-receipt command has no quantity and retains the old projection.
    val newReceipts=if(c.quantity==null&&rows.isEmpty())s.nativePurchaseReceipts else s.nativePurchaseReceipts+NativePurchaseReceipt(c.entityId,c.farmId,p.id,x.id,q,c.studioValue,c.date,c.reference.trim(),c.buyerAlias.trim(),if(tracked)c.entityId else null)
    booked.copy(nativeInputs=if(tracked)moved.nativeInputs else s.nativeInputs.map{if(it.id==x.id)it.copy(quantity=x.quantity+q,version=x.version+1)else it},nativeInputMoves=if(tracked)moved.nativeInputMoves else s.nativeInputMoves+NativeInputMove(c.id,c.farmId,x.id,"receipt",q,c.date,c.reference.trim(),c.buyerAlias.trim()),nativePurchases=s.nativePurchases.map{if(it.id==p.id)it.copy(received=q==remaining,receiptId=c.entityId,amountXaf=(p.amountXaf?:0)+c.studioValue,receiptDate=c.date)else it},nativePurchaseReceipts=newReceipts,outbox=s.outbox)}
   "procurement.allocate"->{
    val p=s.nativePurchases.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
    val m=s.nativeMembers.find{it.id==c.buyerAlias&&it.farmId==c.farmId&&it.groupId==p.groupId&&it.active}?:return no()
    val rows=receipts(s,p)
    val receipt=if(rows.isNotEmpty())rows.find{it.id==c.lotId}?:return no() else null
    if(receipt==null&&(!p.received||c.lotId.isNotEmpty()))return no()
    val x=if(receipt!=null)s.nativeInputs.find{it.id==receipt.inputId&&it.farmId==c.farmId&&it.unit=="g"}?:return no() else receivedInput(s,p)?:return no()
    val allocated=s.nativeAllocations.filter{it.farmId==c.farmId&&it.purchaseId==p.id&&it.receiptId==receipt?.id}.sumOf{it.quantityG}
    val available=(receipt?.quantityG?:p.quantityG)-allocated;val receivedDate=receipt?.date?:p.receiptDate?:return no()
    val physical=receipt?.physicalLotId?.let{lotId->s.nativeInputLots.find{it.id==lotId&&it.farmId==c.farmId&&it.inputId==x.id}?:return no()}
    if(physical!=null&&!NativeInputLots.withdrawalAllowed(s,physical,c.studioValue,c.structure=="location_selected",c.offerId.ifEmpty{null}))return no()
    if(physical!=null&&(c.date<physical.received||c.date>physical.expiry||NativeInputLots.next(s,x,c.date)?.id!=physical.id||s.nativeLotMoves.any{it.farmId==c.farmId&&it.inputId==x.id&&(it.date>c.date||it.reference.equals(c.reference.trim(),ignoreCase=true))}))return no()
    if(c.date<receivedDate||m.statusDate?.let{c.date<it}==true||c.expectedVersion!=x.version||x.version==Int.MAX_VALUE||c.studioValue !in 1..(physical?.remaining?:NativeInputLots.untracked(s,x))||c.studioValue>available||s.nativeAllocations.any{it.id==c.entityId||it.farmId==c.farmId&&it.reference.equals(c.reference.trim(),ignoreCase=true)})return no()
    s.copy(nativeInputs=s.nativeInputs.map{if(it.id==x.id&&it.farmId==c.farmId)it.copy(quantity=x.quantity-c.studioValue,version=x.version+1)else it},nativeInputMoves=s.nativeInputMoves+NativeInputMove(c.id,c.farmId,x.id,"distribution",c.studioValue,c.date,c.reference.trim()),nativeAllocations=s.nativeAllocations+NativePurchaseAllocation(c.entityId,c.farmId,p.id,m.id,x.id,c.studioValue,c.date,c.reference.trim(),receipt?.id),nativeInputLots=if(physical==null)s.nativeInputLots else s.nativeInputLots.map{if(it.id==physical.id)it.copy(remaining=physical.remaining-c.studioValue)else it},nativeLotMoves=if(physical==null)s.nativeLotMoves else s.nativeLotMoves+NativeLotMove(c.id,c.farmId,x.id,physical.id,"distribution",c.studioValue,c.date,c.reference.trim(),origin=if(c.structure=="location_selected")c.offerId.ifEmpty{null}else null,locationSelected=c.structure=="location_selected"))}
   else->return no()
  }
  return FarmResult(next.copy(outbox=s.outbox+c))
 }
}
