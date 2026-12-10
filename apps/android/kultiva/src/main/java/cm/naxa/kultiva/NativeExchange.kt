package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeContractDraft(val id:String,val farmId:String,val quoteId:String,val orderId:String,val orderVersion:Int,val lotId:String,val buyerAlias:String,val quantityG:Long,val totalXaf:Long,val note:String,val date:String,val reference:String,val status:String="draft_local",val signed:Boolean=false)
@Serializable data class NativeQuoteRevision(val date:String,val reference:String,val quantityG:Long,val price:Long,val expiry:String)
@Serializable data class NativeQuote(val id:String,val farmId:String,val lotId:String,val title:String,val buyer:String,val quantityG:Long,val price:Long,val expiry:String,val date:String,val reference:String,val status:String="proposed",val version:Int=1,val history:List<NativeQuoteRevision> = emptyList(),val orderId:String?=null,val decisionDate:String?=null,val decisionReference:String?=null,val demandId:String?=null)
@Serializable data class NativeDispute(val id:String,val farmId:String,val orderId:String,val reason:String,val date:String,val reference:String,val status:String="open",val version:Int=1,val resolutionDate:String?=null,val resolutionReference:String?=null,val mediator:String?=null,val mediationNote:String?=null,val mediationDate:String?=null,val mediationReference:String?=null,val priorOutcome:String?=null,val appealDate:String?=null,val appealReason:String?=null,val appealReference:String?=null,val appealReviewDate:String?=null,val appealReviewReference:String?=null,val appealReviewNote:String?=null)
@Serializable data class NativeRating(val id:String,val farmId:String,val orderId:String,val score:Int,val note:String,val date:String,val reference:String,val verified:Boolean=false)
@Serializable data class NativeGroupageLine(val orderId:String,val orderVersion:Int,val memberId:String,val memberVersion:Int,val quantityG:Long,val totalXaf:Long,val date:String,val reference:String)
@Serializable data class NativeGroupage(val id:String,val farmId:String,val groupId:String,val note:String,val date:String,val reference:String,val status:String="draft_local",val version:Int=1,val lines:List<NativeGroupageLine> = emptyList(),val lastDate:String?=null,val decisionDate:String?=null,val decisionReference:String?=null)
@Serializable data class NativeIntervention(val id:String,val farmId:String,val bookingId:String,val equipmentId:String,val note:String,val date:String,val reference:String,val operator:String?=null,val condition:String?=null,val version:Int=1,val disputeStatus:String?=null,val disputeReason:String?=null,val disputeDate:String?=null,val disputeReference:String?=null,val resolutionDate:String?=null,val resolutionReference:String?=null)
@Serializable data class NativeLocalPost(val id:String,val farmId:String,val note:String,val date:String,val reference:String,val hidden:Boolean=false)
@Serializable data class NativeLocalReport(val id:String,val farmId:String,val postId:String,val reason:String,val date:String,val reference:String,val status:String="pending",val version:Int=1,val reviewDate:String?=null,val reviewReference:String?=null,val appealDate:String?=null,val appealReason:String?=null,val appealReference:String?=null,val appealReviewDate:String?=null,val appealReviewReference:String?=null)
@Serializable data class NativePriceObservation(val id:String,val farmId:String,val product:String,val market:String,val price:Long,val date:String,val source:String,val grade:String="unclassified",val unit:String="kg")
@Serializable data class NativeCatalogEntry(val id:String,val farmId:String,val mode:String,val targetId:String,val product:String,val grade:String,val location:String,val available:String,val quantityG:Long,val priceXafPerKg:Long,val date:String,val reference:String,val forecast:Boolean)
@Serializable data class NativeLabProposal(val id:String,val farmId:String,val protocolId:String,val cycleId:String,val note:String,val date:String,val reference:String,val status:String="draft_review_required",val productionEffect:Boolean=false)
data class LocalPriceSummary(val product:String,val market:String,val count:Int,val min:Long,val max:Long,val median:Long,val firstDate:String,val lastDate:String,val grade:String="unclassified",val unit:String="kg",val sources:List<String> = emptyList())
@Serializable data class NativeDemand(val id:String,val farmId:String,val product:String,val quantityG:Long,val location:String,val buyer:String,val audience:String,val due:String,val date:String,val reference:String,val status:String="draft_local",val version:Int=1,val reviewDate:String?=null,val reviewReference:String?=null)
object NativeExchange{
 private fun committedDemandQuantity(s:FarmState,q:NativeQuote):Long{val o=s.orders.find{it.id==q.orderId&&it.farmId==q.farmId}?:return q.quantityG;return if(o.state=="cancelled")0L else Commerce.allocated(o)}
 fun remainingDemand(s:FarmState,d:NativeDemand):Long = (java.math.BigInteger.valueOf(d.quantityG)-s.nativeQuotes.filter{it.farmId==d.farmId&&it.demandId==d.id&&it.status=="accepted_local"}.fold(java.math.BigInteger.ZERO){n,q->n+java.math.BigInteger.valueOf(committedDemandQuantity(s,q))}).toLong()
 fun contractCurrent(s:FarmState,c:NativeContractDraft)=s.orders.any{it.id==c.orderId&&it.farmId==c.farmId&&it.version==c.orderVersion&&it.state=="reserved"}
 private fun usableDemand(s:FarmState,d:NativeDemand,date:String,qty:Long)=d.status=="reviewed_local"&&d.reviewDate!=null&&date>=d.reviewDate&&date<=d.due&&qty>0&&qty<=remainingDemand(s,d)
 fun priceSummary(s:FarmState,farmId:String,asOf:String):List<LocalPriceSummary>{
  if(!Agriculture.date(asOf)||s.farms.none{it.id==farmId})return emptyList()
  return s.nativePriceObservations.filter{it.farmId==farmId&&it.date<=asOf&&it.price>0}.groupBy{listOf(it.product.lowercase(java.util.Locale.ROOT),it.market.lowercase(java.util.Locale.ROOT),it.grade.lowercase(java.util.Locale.ROOT),it.unit)}.values.map{rows->
   val values=rows.map{it.price}.sorted();val n=values.size;val m=n/2;val med=if(n%2==1)values[m] else (java.math.BigInteger.valueOf(values[m-1])+java.math.BigInteger.valueOf(values[m])).divide(java.math.BigInteger.valueOf(2)).toLong()
   LocalPriceSummary(rows.first().product,rows.first().market,n,values.first(),values.last(),med,rows.minOf{it.date},rows.maxOf{it.date},rows.first().grade,rows.first().unit,rows.map{it.source}.distinct())
  }
 }
 private fun label(x:String)=x.trim().length in 1..120
 private val id=Regex("^[A-Za-z0-9_-]{1,100}$")
 fun groupLineCurrent(s:FarmState,g:NativeGroupage,l:NativeGroupageLine):Boolean{
  val o=s.orders.find{it.id==l.orderId&&it.farmId==g.farmId}?:return false
  val m=s.nativeMembers.find{it.id==l.memberId&&it.farmId==g.farmId&&it.groupId==g.groupId&&it.active}?:return false
  return o.state=="reserved"&&o.version==l.orderVersion&&m.version==l.memberVersion&&m.alias.equals(o.buyerAlias,ignoreCase=true)&&!NativeRecall.held(s,g.farmId,o.lotId)
 }
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_EXCHANGE")
  if(s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference))return no()
  val q=s.nativeQuotes.find{it.id==c.entityId&&it.farmId==c.farmId}
  val qty=c.quantity?:0L
  fun terms()=Commerce.total(qty,c.priceXafPerKg)!=null&&Agriculture.date(c.crop)&&c.crop>=c.date
  fun match(x:NativeQuote?)=x!=null&&x.status=="proposed"&&x.version==c.expectedVersion&&x.version<Int.MAX_VALUE&&c.date>=x.date
  val next=when(c.kind){
   "exchange.catalog"->{
    if(c.expectedVersion!=0||c.type !in setOf("present","future")||!label(c.name)||!label(c.buyerAlias)||!Agriculture.date(c.crop)||c.crop<c.date||c.structure!="confirmed"||s.nativeCatalog.any{it.id==c.entityId||it.farmId==c.farmId&&it.mode==c.type&&it.targetId==c.plotId})return no()
    val entry=if(c.type=="present"){val o=s.offers.find{it.id==c.plotId&&it.farmId==c.farmId&&it.state=="open"}?:return no();if((Commerce.availableOffer(s,o)?:0)<=0)return no();NativeCatalogEntry(c.entityId,c.farmId,c.type,o.id,o.title,c.name.trim(),c.buyerAlias.trim(),c.crop,o.quantityG,o.priceXafPerKg,c.date,c.reference.trim(),false)}else{val cy=s.cycles.find{it.id==c.plotId&&it.farmId==c.farmId&&it.end==null}?:return no();if(c.crop<cy.start||Commerce.total(qty,c.priceXafPerKg)==null)return no();NativeCatalogEntry(c.entityId,c.farmId,c.type,cy.id,cy.crop,c.name.trim(),c.buyerAlias.trim(),c.crop,qty,c.priceXafPerKg,c.date,c.reference.trim(),true)}
    s.copy(nativeCatalog=s.nativeCatalog+entry)}
   "exchange.priceDetailed"->{
    if(c.expectedVersion!=0||!label(c.name)||!label(c.crop)||!label(c.buyerAlias)||c.type !in setOf("kg","piece","litre")||c.priceXafPerKg !in 1..9007199254740991L||c.structure!="confirmed"||s.nativePriceObservations.any{it.id==c.entityId||it.farmId==c.farmId&&it.product.equals(c.name.trim(),ignoreCase=true)&&it.market.equals(c.crop.trim(),ignoreCase=true)&&it.grade.equals(c.buyerAlias.trim(),ignoreCase=true)&&it.unit==c.type&&it.date==c.date&&it.source.equals(c.reference.trim(),ignoreCase=true)})return no()
    s.copy(nativePriceObservations=s.nativePriceObservations+NativePriceObservation(c.entityId,c.farmId,c.name.trim(),c.crop.trim(),c.priceXafPerKg,c.date,c.reference.trim(),c.buyerAlias.trim(),c.type))}
   "exchange.demand"->{
    if(c.expectedVersion!=0||!label(c.name)||!label(c.buyerAlias)||!label(c.offerId)||c.type !in setOf("B2C","B2B")||qty !in 1..9007199254740991L||!Agriculture.date(c.crop)||c.crop<c.date||c.structure!="confirmed"||s.nativeDemands.any{it.id==c.entityId||it.farmId==c.farmId&&it.reference.equals(c.reference.trim(),ignoreCase=true)})return no()
    s.copy(nativeDemands=s.nativeDemands+NativeDemand(c.entityId,c.farmId,c.name.trim(),qty,c.offerId.trim(),c.buyerAlias.trim(),c.type,c.crop,c.date,c.reference.trim()))}
   "exchange.demandReview"->{
    val d=s.nativeDemands.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="draft_local"}?:return no()
    if(d.version!=c.expectedVersion||c.date<d.date||c.date>d.due||c.structure!="confirmed")return no()
    s.copy(nativeDemands=s.nativeDemands.map{if(it.id==d.id)it.copy(status="reviewed_local",version=d.version+1,reviewDate=c.date,reviewReference=c.reference.trim())else it})}
   "exchange.demandCancel"->{
    val d=s.nativeDemands.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status!="cancelled"}?:return no()
    if(d.version!=c.expectedVersion||c.date<(d.reviewDate?:d.date)||c.structure!="confirmed"||s.nativeQuotes.any{it.farmId==c.farmId&&it.demandId==d.id&&it.status=="accepted_local"&&committedDemandQuantity(s,it)>0})return no()
    s.copy(nativeDemands=s.nativeDemands.map{if(it.id==d.id)it.copy(status="cancelled",version=d.version+1)else it})}
   "exchange.quote"->{val h=s.events.find{it.id==c.lotId&&it.farmId==c.farmId&&it.type=="harvest"&&it.unit=="g"}?:return no()
    if(c.expectedVersion!=0||s.nativeQuotes.any{it.id==c.entityId}||c.date<h.date||!terms()||qty>(h.quantity?:0)||!label(c.name)||!label(c.buyerAlias))return no()
    val demand=if(c.plotId.isEmpty())null else s.nativeDemands.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
    if(demand!=null&&(!usableDemand(s,demand,c.date,qty)||c.crop>demand.due||!demand.buyer.equals(c.buyerAlias.trim(),ignoreCase=true)||!demand.product.equals(s.cycles.find{it.id==h.cycleId&&it.farmId==c.farmId}?.crop,ignoreCase=true)))return no()
    s.copy(nativeQuotes=s.nativeQuotes+NativeQuote(c.entityId,c.farmId,h.id,c.name.trim(),c.buyerAlias.trim(),qty,c.priceXafPerKg,c.crop,c.date,c.reference.trim(),demandId=demand?.id))}
   "exchange.counter"->{if(q==null||!match(q)||c.date>q.expiry||!terms()||qty>(s.events.find{it.id==q.lotId&&it.farmId==c.farmId}?.quantity?:0))return no()
    if(q.demandId!=null){val d=s.nativeDemands.find{it.id==q.demandId&&it.farmId==c.farmId}?:return no();if(!usableDemand(s,d,c.date,qty)||c.crop>d.due)return no()}
    s.copy(nativeQuotes=s.nativeQuotes.map{if(it.id==q.id)it.copy(quantityG=qty,price=c.priceXafPerKg,expiry=c.crop,date=c.date,reference=c.reference.trim(),version=q.version+1,history=q.history+NativeQuoteRevision(q.date,q.reference,q.quantityG,q.price,q.expiry))else it})}
   "exchange.accept"->{if(q==null||!match(q)||c.date>q.expiry||c.structure!="confirmed"||!id.matches(c.offerId)||!id.matches(c.lotId)||c.offerId==c.lotId)return no()
    if(q.demandId!=null){val d=s.nativeDemands.find{it.id==q.demandId&&it.farmId==c.farmId}?:return no();if(!usableDemand(s,d,c.date,q.quantityG))return no()}
    val offered=Commerce.apply(s,c.copy(kind="offer.create",entityId=c.offerId,expectedVersion=0,lotId=q.lotId,name=q.title,quantity=q.quantityG,priceXafPerKg=q.price)).state?:return no()
    val booked=Commerce.apply(offered.copy(outbox=s.outbox),c.copy(kind="order.reserve",entityId=c.lotId,expectedVersion=1,offerId=c.offerId,buyerAlias=q.buyer,quantity=q.quantityG)).state?:return no()
    booked.copy(nativeQuotes=s.nativeQuotes.map{if(it.id==q.id)it.copy(status="accepted_local",version=q.version+1,orderId=c.lotId,decisionDate=c.date,decisionReference=c.reference.trim())else it})}
   "exchange.contractDraft"->{
    val parent=s.nativeQuotes.find{it.id==c.plotId&&it.farmId==c.farmId&&it.status=="accepted_local"}?:return no()
    val o=s.orders.find{it.id==parent.orderId&&it.farmId==c.farmId&&it.state=="reserved"}?:return no()
    if(c.expectedVersion!=0||o.version.toLong()!=c.studioValue||parent.decisionDate==null||c.date<parent.decisionDate||c.structure!="confirmed"||!label(c.name)||s.nativeContracts.any{it.id==c.entityId||it.farmId==c.farmId&&it.orderId==o.id&&it.orderVersion==o.version})return no()
    s.copy(nativeContracts=s.nativeContracts+NativeContractDraft(c.entityId,c.farmId,parent.id,o.id,o.version,o.lotId,o.buyerAlias,o.quantityG,o.totalXaf,c.name.trim(),c.date,c.reference.trim()))}
   "exchange.reject"->{if(q==null||!match(q))return no();s.copy(nativeQuotes=s.nativeQuotes.map{if(it.id==q.id)it.copy(status="rejected_local",version=q.version+1,decisionDate=c.date,decisionReference=c.reference.trim())else it})}
   "exchange.dispute"->{val o=s.orders.find{it.id==c.plotId&&it.farmId==c.farmId&&it.state!="cancelled"}?:return no()
    if(c.expectedVersion!=0||!label(c.name)||s.nativeDisputes.any{it.id==c.entityId||it.farmId==c.farmId&&it.orderId==o.id&&it.status in setOf("open","mediating","appealed")})return no()
    s.copy(nativeDisputes=s.nativeDisputes+NativeDispute(c.entityId,c.farmId,o.id,c.name.trim(),c.date,c.reference.trim()))}
   "exchange.resolve"->{val x=s.nativeDisputes.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    if(x.status !in setOf("open","mediating")||x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.date<(x.mediationDate?:x.date)||c.structure!="confirmed"||c.type !in setOf("agreement_declared","unresolved_closed"))return no()
    s.copy(nativeDisputes=s.nativeDisputes.map{if(it.id==x.id)it.copy(status=c.type,version=x.version+1,resolutionDate=c.date,resolutionReference=c.reference.trim())else it})}
   "exchange.mediate","exchange.disputeAppeal","exchange.disputeReview"->{
    val x=s.nativeDisputes.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.date<x.date||c.structure!="confirmed"||!label(c.name))return no()
    val changed=when(c.kind){
     "exchange.mediate"->{if(x.status!="open"||!label(c.buyerAlias))return no();x.copy(status="mediating",version=x.version+1,mediator=c.buyerAlias.trim(),mediationNote=c.name.trim(),mediationDate=c.date,mediationReference=c.reference.trim())}
     "exchange.disputeAppeal"->{if(x.status !in setOf("agreement_declared","unresolved_closed")||x.appealDate!=null||x.resolutionDate==null||c.date<x.resolutionDate||s.nativeDisputes.any{it.id!=x.id&&it.farmId==c.farmId&&it.orderId==x.orderId&&it.status in setOf("open","mediating","appealed")})return no();x.copy(status="appealed",version=x.version+1,priorOutcome=x.status,appealDate=c.date,appealReason=c.name.trim(),appealReference=c.reference.trim())}
     else->{if(x.status!="appealed"||x.appealDate==null||c.date<x.appealDate||c.type !in setOf("agreement_declared","unresolved_closed"))return no();x.copy(status=c.type,version=x.version+1,appealReviewDate=c.date,appealReviewReference=c.reference.trim(),appealReviewNote=c.name.trim())}
    }
    s.copy(nativeDisputes=s.nativeDisputes.map{if(it.id==x.id)changed else it})}
   "exchange.rating"->{
    val o=s.orders.find{it.id==c.plotId&&it.farmId==c.farmId&&it.state in setOf("delivered","remainder_cancelled")&&Commerce.deliveredG(it)>0}?:return no()
    if(c.expectedVersion!=0||c.studioValue !in 1..5L||!label(c.name)||c.structure!="confirmed"||s.nativeRatings.any{it.id==c.entityId||it.farmId==c.farmId&&it.orderId==o.id}||s.nativeDisputes.any{it.farmId==c.farmId&&it.orderId==o.id&&it.status in setOf("open","mediating","appealed")})return no()
    s.copy(nativeRatings=s.nativeRatings+NativeRating(c.entityId,c.farmId,o.id,c.studioValue.toInt(),c.name.trim(),c.date,c.reference.trim()))}
   "exchange.groupage"->{
    val g=s.nativeGroups.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
    if(c.expectedVersion!=0||!label(c.name)||c.structure!="confirmed"||s.nativeGroupages.any{it.id==c.entityId})return no()
    s.copy(nativeGroupages=s.nativeGroupages+NativeGroupage(c.entityId,c.farmId,g.id,c.name.trim(),c.date,c.reference.trim()))}
   "exchange.groupageAdd","exchange.groupageFinalize","exchange.groupageCancel"->{
    val g=s.nativeGroupages.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="draft_local"}?:return no()
    if(g.version!=c.expectedVersion||g.version==Int.MAX_VALUE||c.date<(g.lastDate?:g.date)||c.structure!="confirmed")return no()
    val changed=if(c.kind=="exchange.groupageAdd"){
     val o=s.orders.find{it.id==c.lotId&&it.farmId==c.farmId&&it.state=="reserved"}?:return no()
     val m=s.nativeMembers.find{it.id==c.plotId&&it.farmId==c.farmId&&it.groupId==g.groupId&&it.active}?:return no()
     if(o.version.toLong()!=c.studioValue||m.version.toLong()!=c.studioSecond||g.lines.size>=100||s.nativeGroupages.any{it.farmId==c.farmId&&it.status!="cancelled"&&it.lines.any{l->l.orderId==o.id}}||g.lines.any{it.reference.equals(c.reference.trim(),ignoreCase=true)})return no()
     val line=NativeGroupageLine(o.id,o.version,m.id,m.version,o.quantityG,o.totalXaf,c.date,c.reference.trim())
     if(!groupLineCurrent(s,g,line))return no()
     g.copy(version=g.version+1,lines=g.lines+line,lastDate=c.date)
    }else{
     if(c.kind=="exchange.groupageFinalize"&&(g.lines.map{it.memberId}.distinct().size<2||g.lines.any{!groupLineCurrent(s,g,it)}))return no()
     g.copy(version=g.version+1,status=if(c.kind=="exchange.groupageFinalize")"prepared_local" else "cancelled",decisionDate=c.date,decisionReference=c.reference.trim())
    }
    s.copy(nativeGroupages=s.nativeGroupages.map{if(it.id==g.id)changed else it})}
   "exchange.intervention"->{val b=s.nativeBookings.find{it.id==c.plotId&&it.farmId==c.farmId&&it.status in setOf("reserved","completed_declared")}?:return no()
    if(c.expectedVersion!=0||c.date<b.start||c.date>b.end||!label(c.name)||s.nativeInterventions.any{it.id==c.entityId||it.farmId==c.farmId&&it.bookingId==b.id&&it.reference.equals(c.reference.trim(),ignoreCase=true)})return no()
    if((c.buyerAlias.isNotEmpty()||c.type.isNotEmpty())&&(!label(c.buyerAlias)||c.type !in setOf("good","damaged","unassessed")))return no()
    s.copy(nativeInterventions=s.nativeInterventions+NativeIntervention(c.entityId,c.farmId,b.id,b.equipmentId,c.name.trim(),c.date,c.reference.trim(),c.buyerAlias.takeIf{it.isNotEmpty()}?.trim(),c.type.takeIf{it.isNotEmpty()}))}
   "exchange.interventionDispute"->{val x=s.nativeInterventions.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no();if(x.version!=c.expectedVersion||x.disputeStatus!=null||c.date<x.date||!label(c.name)||c.structure!="confirmed")return no();s.copy(nativeInterventions=s.nativeInterventions.map{if(it.id==x.id)it.copy(version=x.version+1,disputeStatus="open",disputeReason=c.name.trim(),disputeDate=c.date,disputeReference=c.reference.trim())else it})}
   "exchange.interventionResolve"->{val x=s.nativeInterventions.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no();if(x.version!=c.expectedVersion||x.disputeStatus!="open"||c.date<(x.disputeDate?:x.date)||c.structure!="confirmed"||c.type !in setOf("agreement_declared","unresolved_closed"))return no();s.copy(nativeInterventions=s.nativeInterventions.map{if(it.id==x.id)it.copy(version=x.version+1,disputeStatus=c.type,resolutionDate=c.date,resolutionReference=c.reference.trim())else it})}
   "exchange.price"->{
    if(c.expectedVersion!=0||!label(c.name)||!label(c.crop)||c.priceXafPerKg !in 1..9007199254740991L||c.structure!="confirmed"||s.nativePriceObservations.any{it.id==c.entityId||it.farmId==c.farmId&&it.product.equals(c.name.trim(),ignoreCase=true)&&it.market.equals(c.crop.trim(),ignoreCase=true)&&it.grade=="unclassified"&&it.unit=="kg"&&it.date==c.date&&it.source.equals(c.reference.trim(),ignoreCase=true)})return no()
    s.copy(nativePriceObservations=s.nativePriceObservations+NativePriceObservation(c.entityId,c.farmId,c.name.trim(),c.crop.trim(),c.priceXafPerKg,c.date,c.reference.trim()))}
   "exchange.labProposal"->{
    val p=s.nativeProtocols.find{it.id==c.plotId&&it.farmId==c.farmId&&it.status=="closed"}?:return no()
    val cy=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId&&it.end==null}?:return no()
    if(c.expectedVersion!=0||p.statusDate==null||c.date<p.statusDate||c.date<cy.start||!label(c.name)||c.structure!="confirmed"||listOf("control","variant").any{a->p.measures.count{it.arm==a}<2}||s.nativeLabProposals.any{it.id==c.entityId||it.farmId==c.farmId&&it.protocolId==p.id&&it.cycleId==cy.id})return no()
    s.copy(nativeLabProposals=s.nativeLabProposals+NativeLabProposal(c.entityId,c.farmId,p.id,cy.id,c.name.trim(),c.date,c.reference.trim()))}
   "exchange.post"->{if(c.expectedVersion!=0||!label(c.name)||c.structure!="confirmed"||s.nativePosts.any{it.id==c.entityId})return no()
    s.copy(nativePosts=s.nativePosts+NativeLocalPost(c.entityId,c.farmId,c.name.trim(),c.date,c.reference.trim()))}
   "exchange.report"->{val p=s.nativePosts.find{it.id==c.plotId&&it.farmId==c.farmId&&!it.hidden}?:return no()
    if(c.expectedVersion!=0||c.date<p.date||!label(c.name)||s.nativeReports.any{it.id==c.entityId})return no()
    s.copy(nativeReports=s.nativeReports+NativeLocalReport(c.entityId,c.farmId,p.id,c.name.trim(),c.date,c.reference.trim()))}
   "exchange.moderate"->{val r=s.nativeReports.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="pending"}?:return no()
    if(r.version!=c.expectedVersion||r.version==Int.MAX_VALUE||c.date<r.date||c.structure!="confirmed"||c.type !in setOf("hide","dismiss")||s.nativePosts.none{it.id==r.postId&&it.farmId==c.farmId})return no()
    s.copy(nativeReports=s.nativeReports.map{if(it.id==r.id)it.copy(status=c.type,version=r.version+1,reviewDate=c.date,reviewReference=c.reference.trim())else it},nativePosts=if(c.type=="hide")s.nativePosts.map{if(it.id==r.postId&&it.farmId==c.farmId)it.copy(hidden=true)else it}else s.nativePosts)}
   "exchange.appeal"->{val r=s.nativeReports.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="hide"}?:return no()
    if(r.version!=c.expectedVersion||r.appealDate!=null||c.date<(r.reviewDate?:r.date)||!label(c.name)||c.structure!="confirmed")return no()
    s.copy(nativeReports=s.nativeReports.map{if(it.id==r.id)it.copy(status="appealed",version=r.version+1,appealDate=c.date,appealReason=c.name.trim(),appealReference=c.reference.trim())else it})}
   "exchange.appealReview"->{val r=s.nativeReports.find{it.id==c.entityId&&it.farmId==c.farmId&&it.status=="appealed"}?:return no()
    if(r.version!=c.expectedVersion||c.date<(r.appealDate?:r.date)||c.structure!="confirmed"||c.type !in setOf("restore","uphold")||s.nativePosts.none{it.id==r.postId&&it.farmId==c.farmId})return no()
    val restore=c.type=="restore"&&s.nativeReports.none{it.id!=r.id&&it.farmId==c.farmId&&it.postId==r.postId&&it.status in setOf("hide","appealed","upheld")}
    s.copy(nativeReports=s.nativeReports.map{if(it.id==r.id)it.copy(status=if(c.type=="restore")"restored" else "upheld",version=r.version+1,appealReviewDate=c.date,appealReviewReference=c.reference.trim())else it},nativePosts=if(restore)s.nativePosts.map{if(it.id==r.postId&&it.farmId==c.farmId)it.copy(hidden=false)else it}else s.nativePosts)}
   else->return no()
  }
  return FarmResult(next.copy(outbox=s.outbox+c))
 }
}
