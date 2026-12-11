package cm.naxa.kultiva
import java.math.BigInteger
data class LocalStockValueRow(val lotId:String,val reference:String,val remaining:Long,val remainingXaf:String,val consumedXaf:String,val location:String?=null)
data class LocalStockLocationValue(val location:String?,val remainingXaf:String,val lotCount:Int)
data class LocalStockValue(val lots:List<LocalStockValueRow>,val remainingXaf:String,val unknownLots:Int,val invalidLots:Int,val untrackedItems:Int,val byLocation:List<LocalStockLocationValue> = emptyList())
object NativeStockValue{
 fun calculate(s:FarmState,farmId:String):LocalStockValue{
  val rows=mutableListOf<LocalStockValueRow>();var total=BigInteger.ZERO;var unknown=0;var invalid=0
  for(l in s.nativeInputLots.filter{it.farmId==farmId}){
   val sources=s.nativePurchaseReceipts.filter{it.farmId==farmId&&it.physicalLotId==l.id}
   if(sources.isEmpty()){if(l.remaining>0)unknown++;continue}
   val r=sources.first()
   if(sources.size!=1||r.inputId!=l.inputId||r.amountXaf<=0||r.quantityG<=0||l.initial!=r.quantityG||l.remaining !in 0..l.initial){invalid++;continue}
   val cost=BigInteger.valueOf(r.amountXaf);val q=BigInteger.valueOf(l.initial);val remaining=BigInteger.valueOf(l.remaining)
   val value=cost-(q-remaining)*cost/q;total+=value
   rows.add(LocalStockValueRow(l.id,r.reference,l.remaining,value.toString(),(cost-value).toString(),NativeInputLots.location(s,l)))
  }
  val groups=rows.groupBy{it.location}.map{(location,items)->LocalStockLocationValue(location,items.fold(BigInteger.ZERO){n,r->n+BigInteger(r.remainingXaf)}.toString(),items.size)}
  return LocalStockValue(rows,total.toString(),unknown,invalid,s.nativeInputs.count{it.farmId==farmId&&NativeInputLots.untracked(s,it)>0},groups)
 }
}
