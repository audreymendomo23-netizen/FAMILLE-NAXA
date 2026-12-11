package cm.naxa.kultiva

import kotlinx.serialization.Serializable
import java.math.BigInteger

@Serializable data class OfferRecord(val id:String,val farmId:String,val lotId:String,val title:String,val quantityG:Long,val priceXafPerKg:Long,val state:String="open",val version:Int=1)
@Serializable data class OrderRecord(val id:String,val farmId:String,val offerId:String,val lotId:String,val buyerAlias:String,val quantityG:Long,val totalXaf:Long,val state:String="reserved",val paymentState:String="unverified",val version:Int=1,val deliveryReference:String?=null,val deliveredG:Long?=null,val deliveredXaf:Long?=null,val deliveryParts:List<NativeDeliveryPart> = emptyList(),val remainderCancelReference:String?=null,val substitutions:List<NativeSubstitution> = emptyList())
@Serializable data class NativeSubstitution(val fromOfferId:String,val fromLotId:String,val toOfferId:String,val toLotId:String,val quantityG:Long,val totalXaf:Long,val reference:String)
@Serializable data class NativeDeliveryPart(val quantityG:Long,val amountXaf:Long,val reference:String)
data class TwinEnvironment(val metric:String,val unit:String,val source:String,val count:Int,val declaredTotal:String)
data class TwinCrossWave(val counts:Map<String,Int>,val environment:List<TwinEnvironment>,val verified:Boolean=false)
data class FarmTwinSnapshot(val plots:Int,val activeCycles:Int,val unallocatedHarvestG:String,val reservedOrders:Int,val deliveredOrders:Int,val deliveredValueXaf:String,val next:String,val crossWave:TwinCrossWave=TwinCrossWave(emptyMap(),emptyList()),val blockedReservedOrders:Int=0)
object Commerce {
    private val max=BigInteger.valueOf(9007199254740991L)
    private val thousand=BigInteger.valueOf(1000)
    private fun sum(values:List<Long>)=values.fold(BigInteger.ZERO){n,x->n+BigInteger.valueOf(x)}
    private fun valid(n:Long)=n in 1..9007199254740991L
    private fun label(s:String)=s.trim().isNotEmpty()&&s.trim().length<=120
    private fun no(reason:String)=FarmResult(null,reason)
    fun total(quantity:Long,price:Long):Long? {
        if(!valid(quantity)||!valid(price))return null
        val product=BigInteger.valueOf(quantity)*BigInteger.valueOf(price)
        val parts=product.divideAndRemainder(thousand)
        return if(parts[1]==BigInteger.ZERO&&parts[0]<=max)parts[0].toLong() else null
    }
    fun deliveredG(o:OrderRecord)=o.deliveredG?:if(o.state=="delivered")o.quantityG else 0L
    fun deliveredXaf(o:OrderRecord)=o.deliveredXaf?:if(o.state=="delivered")o.totalXaf else 0L
    fun allocated(o:OrderRecord)=if(o.state=="remainder_cancelled")deliveredG(o) else o.quantityG
    fun availableLot(s:FarmState,farmId:String,lotId:String):Long? {
        val h=s.events.find{it.id==lotId&&it.farmId==farmId&&it.type=="harvest"&&it.unit=="g"}?:return null
        val quantity=h.quantity?:return null
        val free=BigInteger.valueOf(quantity)-sum(s.offers.filter{it.farmId==farmId&&it.lotId==lotId&&it.state=="open"}.map{it.quantityG})-sum(s.orders.filter{it.farmId==farmId&&it.lotId==lotId&&s.offers.any{o->o.id==it.offerId&&o.farmId==farmId&&o.state=="closed"}}.map{deliveredG(it)})-sum(s.nativeBatches.filter{it.farmId==farmId&&it.lotId==lotId}.map{it.inputG})-sum(s.nativeFoodStorage.filter{it.farmId==farmId&&it.sourceKind=="harvest"&&it.sourceId==lotId}.map{it.remainingG+it.lossG})-sum(s.nativeCollectionRoutes.flatMap{it.stops}.filter{it.sourceFarmId==farmId&&it.lotId==lotId}.map{(it.collectedG?:0L)-it.returnedG})
        return if(free.signum()<0)null else if(NativeRecall.held(s,farmId,lotId))0L else free.toLong()
    }
    fun availableOffer(s:FarmState,o:OfferRecord):Long? {
        if(o.state!="open"||NativeRecall.held(s,o.farmId,o.lotId))return 0L
        val free=BigInteger.valueOf(o.quantityG)-sum(s.orders.filter{it.farmId==o.farmId&&it.offerId==o.id&&it.state!="cancelled"}.map{allocated(it)})
        return if(free.signum()>=0)free.toLong() else null
    }
    fun substitutionOffers(s:FarmState,o:OrderRecord):List<OfferRecord>{
        if(o.state!="reserved"||deliveredG(o)!=0L)return emptyList()
        val old=s.offers.find{it.id==o.offerId&&it.farmId==o.farmId&&it.state=="open"}?:return emptyList()
        fun crop(lot:String):String?{val h=s.events.find{it.id==lot&&it.farmId==o.farmId&&it.type=="harvest"}?:return null;return s.cycles.find{it.id==h.cycleId&&it.farmId==o.farmId}?.crop?.trim()?.lowercase(java.util.Locale.ROOT)}
        val original=crop(o.lotId)?:return emptyList()
        return s.offers.filter{it.farmId==o.farmId&&it.id!=old.id&&it.lotId!=old.lotId&&it.priceXafPerKg==old.priceXafPerKg&&it.title.trim().equals(old.title.trim(),ignoreCase=true)&&crop(it.lotId)==original&&(availableOffer(s,it)?:0L)>=o.quantityG}
    }
    // Internal domain transition; Agriculture.apply validates command ids, versions and idempotency.
    internal fun apply(s:FarmState,c:FarmCommand):FarmResult {
        if(s.farms.none{it.id==c.farmId})return no("UNKNOWN_FARM")
        var offers=s.offers
        var orders=s.orders
        val quantity=c.quantity?:0
        val offer=offers.find{it.id==(if(c.kind=="order.reserve")c.offerId else c.entityId)&&it.farmId==c.farmId}
        val order=orders.find{it.id==c.entityId&&it.farmId==c.farmId}
        when(c.kind){
            "offer.create"->{
                val free=availableLot(s,c.farmId,c.lotId)?:return no("INVALID_OFFER")
                if(c.expectedVersion!=0||offers.any{it.id==c.entityId}||!valid(quantity)||quantity>free||!label(c.name)||total(quantity,c.priceXafPerKg)==null)return no("INVALID_OFFER")
                offers=offers+OfferRecord(c.entityId,c.farmId,c.lotId,c.name.trim(),quantity,c.priceXafPerKg)
            }
            "offer.cancel"->{
                if(offer==null||offer.state!="open")return no("INVALID_OFFER")
                if(offer.version!=c.expectedVersion)return no("VERSION_CONFLICT")
                if(orders.any{it.offerId==offer.id&&it.state!="cancelled"})return no("ORDER_EXISTS")
                offers=offers.map{if(it.id==offer.id)it.copy(state="cancelled",version=it.version+1)else it}
            }
            "offer.close"->{
                if(offer==null||offer.state!="open"||offer.version!=c.expectedVersion||!label(c.reference)||orders.any{it.farmId==c.farmId&&it.offerId==offer.id&&it.state in setOf("reserved","partial")})return no("OFFER_NOT_READY")
                offers=offers.map{if(it.id==offer.id)it.copy(state="closed",version=it.version+1)else it}
            }
            "order.reserve"->{
                if(offer==null||offer.state!="open"||orders.any{it.id==c.entityId}||!label(c.buyerAlias)||!valid(quantity))return no("INVALID_ORDER")
                if(offer.version!=c.expectedVersion)return no("VERSION_CONFLICT")
                val free=availableOffer(s,offer)?:return no("INSUFFICIENT_OR_INVALID_QUANTITY")
                val amount=total(quantity,offer.priceXafPerKg)?:return no("INSUFFICIENT_OR_INVALID_QUANTITY")
                if(quantity>free)return no("INSUFFICIENT_OR_INVALID_QUANTITY")
                orders=orders+OrderRecord(c.entityId,c.farmId,offer.id,offer.lotId,c.buyerAlias.trim(),quantity,amount)
                offers=offers.map{if(it.id==offer.id)it.copy(version=it.version+1)else it}
            }
            "order.substitute"->{
                val o=order?:return no("INVALID_SUBSTITUTION")
                val old=offers.find{it.id==o.offerId&&it.farmId==c.farmId}?:return no("INVALID_SUBSTITUTION")
                val target=substitutionOffers(s,o).find{it.id==c.offerId}?:return no("INVALID_SUBSTITUTION")
                if(o.version!=c.expectedVersion||target.version.toLong()!=c.studioValue||c.structure!="confirmed"||!label(c.reference)||old.version==Int.MAX_VALUE||target.version==Int.MAX_VALUE||o.version==Int.MAX_VALUE||o.paymentState!="unverified"||total(o.quantityG,target.priceXafPerKg)!=o.totalXaf||o.substitutions.any{it.reference.equals(c.reference.trim(),ignoreCase=true)})return no("INVALID_SUBSTITUTION")
                orders=orders.map{if(it.id==o.id)it.copy(offerId=target.id,lotId=target.lotId,version=it.version+1,substitutions=it.substitutions+NativeSubstitution(old.id,old.lotId,target.id,target.lotId,it.quantityG,it.totalXaf,c.reference.trim()))else it}
                offers=offers.map{if(it.id==old.id||it.id==target.id)it.copy(version=it.version+1)else it}
            }
            "order.partial"->{
                if(order==null||order.state !in setOf("reserved","partial")||NativeRecall.held(s,c.farmId,order.lotId)||order.version!=c.expectedVersion||!label(c.reference)||order.deliveryParts.any{it.reference==c.reference.trim()}||!valid(quantity)||quantity>order.quantityG-deliveredG(order))return no("INVALID_PARTIAL_DELIVERY")
                val parent=offers.find{it.id==order.offerId&&it.farmId==c.farmId&&it.state=="open"}?:return no("INVALID_OFFER")
                val amount=total(quantity,parent.priceXafPerKg)?:return no("INVALID_PARTIAL_QUANTITY")
                val g=deliveredG(order)+quantity;val x=deliveredXaf(order)+amount
                if(x>order.totalXaf)return no("INVALID_PARTIAL_QUANTITY")
                orders=orders.map{if(it.id==order.id)it.copy(state=if(g==order.quantityG)"delivered" else "partial",deliveredG=g,deliveredXaf=x,deliveryReference=c.reference.trim(),deliveryParts=it.deliveryParts+NativeDeliveryPart(quantity,amount,c.reference.trim()),version=it.version+1)else it}
            }
            "order.cancelRemainder"->{
                if(order==null||order.state!="partial"||order.version!=c.expectedVersion||!label(c.reference)||deliveredG(order)<=0||deliveredG(order)>=order.quantityG)return no("INVALID_REMAINDER")
                orders=orders.map{if(it.id==order.id)it.copy(state="remainder_cancelled",version=it.version+1,remainderCancelReference=c.reference.trim())else it}
                offers=offers.map{if(it.id==order.offerId&&it.farmId==c.farmId)it.copy(version=it.version+1)else it}
            }
            "order.cancel","order.deliver"->{
                if(order==null||order.state!="reserved")return no("INVALID_ORDER")
                if(order.version!=c.expectedVersion)return no("VERSION_CONFLICT")
                if(c.kind=="order.deliver"&&(NativeRecall.held(s,c.farmId,order.lotId)||!label(c.reference)))return no("DELIVERY_REFERENCE_REQUIRED")
                val next=if(c.kind=="order.cancel")"cancelled" else "delivered"
                orders=orders.map{if(it.id==order.id)it.copy(state=next,version=it.version+1,deliveryReference=if(next=="delivered")c.reference.trim()else null)else it}
                if(next=="cancelled")offers=offers.map{if(it.id==order.offerId)it.copy(version=it.version+1)else it}
            }
            else->return no("UNKNOWN_KIND")
        }
        return FarmResult(s.copy(offers=offers,orders=orders,outbox=s.outbox+c))
    }
    fun crossWaveSummary(s:FarmState,farmId:String):TwinCrossWave{
        val rows=s.nativeCrossWaveLinks.filter{it.farmId==farmId}
        val counts=listOf("transportProof","batchEvidence","environmentMeasure","financeReview","studyEvidence","coachReview","labReview").associateWith{k->rows.count{it.kind==k}}
        val environment=mutableListOf<TwinEnvironment>()
        for((metric,unit) in listOf("water" to "ml","energy" to "Wh","waste" to "g","fuel" to "ml"))for(source in listOf("measured_declared","estimated")){
            val values=rows.filter{it.kind=="environmentMeasure"&&it.metric==metric&&it.unit==unit&&it.source==source}
            if(values.isNotEmpty())environment.add(TwinEnvironment(metric,unit,source,values.size,values.fold(java.math.BigInteger.ZERO){n,x->n+java.math.BigInteger.valueOf(x.quantity?:0)}.toString()))
        }
        return TwinCrossWave(counts,environment)
    }
    fun twin(s:FarmState,farmId:String):FarmTwinSnapshot? {
        if(s.farms.none{it.id==farmId})return null
        val plots=s.plots.count{it.farmId==farmId}
        val active=s.cycles.count{it.farmId==farmId&&it.end==null}
        val harvests=s.events.filter{it.farmId==farmId&&it.type=="harvest"}
        val available=sum(harvests.mapNotNull{availableLot(s,farmId,it.id)})
        val reserved=s.orders.count{it.farmId==farmId&&it.state in setOf("reserved","partial")}
        val delivered=s.orders.filter{it.farmId==farmId&&deliveredG(it)>0}
        val blocked=s.orders.count{it.farmId==farmId&&it.state in setOf("reserved","partial")&&NativeRecall.held(s,farmId,it.lotId)}
        val next=when{blocked>0->"Examiner les commandes bloquées par un rappel";plots==0->"Créer une parcelle";active==0&&harvests.isEmpty()->"Ouvrir un cycle";reserved>0->"Préparer la livraison réservée";available.signum()>0->"Préparer une offre de récolte";else->"Mettre à jour le journal agricole"}
        return FarmTwinSnapshot(plots,active,available.toString(),reserved,delivered.size,sum(delivered.map{deliveredXaf(it)}).toString(),next,crossWaveSummary(s,farmId),blocked)
    }
}
