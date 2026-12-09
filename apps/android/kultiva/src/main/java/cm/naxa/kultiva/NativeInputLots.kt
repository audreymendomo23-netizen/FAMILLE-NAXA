package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeInputLot(val id:String,val farmId:String,val inputId:String,val code:String,val received:String,val expiry:String,val initial:Long,val remaining:Long)
@Serializable data class NativeLotMove(val id:String,val farmId:String,val inputId:String,val lotId:String,val type:String,val quantity:Long,val date:String,val reference:String)
object NativeInputLots{
 private const val MAX=9007199254740991L
 private fun label(x:String)=x.trim().length in 1..120
 private fun own(s:FarmState,x:NativeInputItem)=s.nativeInputLots.filter{it.farmId==x.farmId&&it.inputId==x.id}
 fun untracked(s:FarmState,x:NativeInputItem)=(x.quantity-own(s,x).sumOf{it.remaining}).coerceAtLeast(0)
 fun next(s:FarmState,x:NativeInputItem,date:String)=own(s,x).filter{it.remaining>0&&it.received<=date&&date<=it.expiry}.sortedWith(compareBy({it.expiry},{it.received},{it.id})).firstOrNull()
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_INPUT_LOT")
  val x=s.nativeInputs.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
  val q=c.studioValue
  if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||!Agriculture.date(c.date)||q !in 1..MAX||!label(c.reference)||s.nativeLotMoves.any{it.farmId==c.farmId&&it.inputId==x.id&&(it.date>c.date||it.reference.equals(c.reference.trim(),ignoreCase=true))})return no()
  val lots:List<NativeInputLot>;val stock:Long;val type:String;val supplier:String?;val cycleId:String?
  when(c.kind){
   "inputlot.receive"->{if(!label(c.name)||!label(c.buyerAlias)||!Agriculture.date(c.crop)||c.crop<c.date||x.quantity>MAX-q||s.nativeInputLots.any{it.id==c.entityId||it.farmId==c.farmId&&it.inputId==x.id&&it.code.equals(c.name.trim(),ignoreCase=true)})return no()
    lots=s.nativeInputLots+NativeInputLot(c.entityId,c.farmId,x.id,c.name.trim(),c.date,c.crop,q,q);stock=x.quantity+q;type="receipt";supplier=c.buyerAlias.trim();cycleId=null}
   "inputlot.issue","inputlot.loss"->{val lot=own(s,x).find{it.id==c.entityId}?:return no()
    if(c.date<lot.received||q>lot.remaining||q>x.quantity)return no()
    type=if(c.kind=="inputlot.issue")"issue" else "loss";supplier=null
    cycleId=if(type=="issue"){val cy=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId&&it.end==null&&c.date>=it.start}?:return no();if(next(s,x,c.date)?.id!=lot.id)return no();cy.id}else null
    lots=s.nativeInputLots.map{if(it.id==lot.id)it.copy(remaining=lot.remaining-q)else it};stock=x.quantity-q}
   else->return no()
  }
  return FarmResult(s.copy(nativeInputs=s.nativeInputs.map{if(it.id==x.id)it.copy(quantity=stock,version=x.version+1)else it},nativeInputLots=lots,nativeLotMoves=s.nativeLotMoves+NativeLotMove(c.id,c.farmId,x.id,c.entityId,type,q,c.date,c.reference.trim()),nativeInputMoves=s.nativeInputMoves+NativeInputMove(c.id,c.farmId,x.id,type,q,c.date,c.reference.trim(),supplier,cycleId),outbox=s.outbox+c))
 }
}
