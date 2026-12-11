package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeTrackCheck(val key:String,val ids:List<String>,val latestDate:String)
data class NativeProductionDossier(val track:String,val targetId:String,val name:String,val start:String,val checks:List<NativeTrackCheck>)
@Serializable data class NativeProductionReview(val id:String,val farmId:String,val date:String,val reference:String,val track:String,val targetId:String,val checks:List<NativeTrackCheck>,val decision:String,val note:String,val qualified:Boolean=false)
@Serializable data class NativeLandLead(val id:String,val farmId:String,val date:String,val reference:String,val listingId:String,val city:String,val intent:String,val url:String,val verified:Boolean=false)
@Serializable data class NativeProductiveOutput(val id:String,val farmId:String,val date:String,val reference:String,val sourceKind:String,val sourceId:String,val initialQuantity:Long,val unit:String,val location:String,val commercialAuthorized:Boolean=false)
@Serializable data class NativeOutputEvent(val id:String,val farmId:String,val date:String,val reference:String,val outputId:String,val action:String,val note:String,val unit:String,val quantity:Long?=null,val expectedQuantity:Long?=null,val countReference:String?=null,val location:String?=null,val commercialAuthorized:Boolean=false)
@Serializable data class NativeLandLeadStep(val id:String,val farmId:String,val date:String,val reference:String,val leadId:String,val action:String,val note:String,val evidenceReference:String,val rightsVerified:Boolean=false)
data class NativeProductiveSource(val kind:String,val id:String,val date:String,val quantity:Long,val unit:String)
data class NativeOutputBalance(val quantity:Long,val unit:String,val location:String,val version:Int)
@Serializable data class NativeProductiveCost(val id:String,val farmId:String,val outputId:String,val date:String,val reference:String,val entryId:String,val amountXaf:Long)
@Serializable data class NativeProductiveCommerce(val id:String,val farmId:String,val outputId:String,val date:String,val reference:String,val action:String,val note:String,val unit:String,val actor:String?=null,val evidenceId:String?=null,val externalReference:String?=null,val physicalVersion:Int?=null,val reservationId:String?=null,val quantity:Long?=null,val amountXaf:Long?=null,val buyerAlias:String?=null,val reviewId:String?=null,val paymentVerified:Boolean=false,val sanitaryCertified:Boolean=false,val remoteConfirmed:Boolean=false)
data class NativeCommerceView(val version:Int,val active:List<NativeProductiveCommerce>,val reserved:Long,val last:NativeProductiveCommerce?,val review:NativeProductiveCommerce?,val declaredRevenueXaf:String)
object NativeProductionOperations{
 const val LOYABLE_TERRAIN="https://loyable.naxa.cm/marketplace"
 val tracks=mapOf("B01" to "Culture végétale","B02" to "Élevage","B03" to "Aviculture / œufs","B04" to "Production laitière","B05" to "Pisciculture","B06" to "Pêche","B07" to "Foncier","B08" to "Eau et environnement")
 private fun label(v:String)=v.trim().length in 1..120
 fun listingUrl(id:String)=if(Regex("[A-Za-z0-9_-]{1,100}").matches(id))LOYABLE_TERRAIN+"?annonce="+id else null
 fun dossiers(s:FarmState,f:String):List<NativeProductionDossier>{
  if(s.farms.none{it.id==f})return emptyList()
  val rows=mutableListOf<NativeProductionDossier>()
  fun check(key:String,records:List<Pair<String,String>>,start:String)=NativeTrackCheck(key,records.map{it.first}.distinct().sorted(),records.maxOfOrNull{it.second}?:start)
  fun add(track:String,id:String,name:String,start:String,vararg groups:Pair<String,List<Pair<String,String>>>){rows.add(NativeProductionDossier(track,id,name,start,groups.map{check(it.first,it.second,start)}))}
  for(x in s.cycles.filter{it.farmId==f}){
   val links=s.nativeProductionLinks.filter{it.farmId==f&&it.cycleId==x.id};val ev=s.events.filter{it.farmId==f&&it.cycleId==x.id}
   add("B01",x.id,x.crop,x.start,"semences" to s.nativeVarieties.filter{it.farmId==f&&it.cycleId==x.id}.map{it.id to it.date},"pépinière" to links.filter{it.kind=="nurseryTrace"}.map{it.id to it.date},"intrants" to links.filter{it.kind=="fertilizerTrace"}.map{it.id to it.date},"récolte" to ev.filter{it.type=="harvest"}.map{it.id to it.date},"classement" to links.filter{it.kind=="harvestGrade"}.map{it.id to it.date})
   add("B08",x.id,x.crop,x.start,"irrigation" to s.nativeWater.filter{it.farmId==f&&it.cycleId==x.id}.map{it.id to it.date},"budget eau" to links.filter{it.kind=="waterBudget"}.map{it.id to it.date},"rotation" to s.nativeRotations.filter{it.farmId==f&&it.previousCycleId==x.id}.map{it.id to it.date},"environnement" to s.nativeCrossWaveLinks.filter{it.farmId==f&&it.kind=="environmentMeasure"&&it.cycleId==x.id}.map{it.id to it.date})
  }
  for(x in s.nativeHerds.filter{it.farmId==f}){
   val ev=s.nativeSectorEvents.filter{it.farmId==f&&it.sector=="herd"&&it.targetId==x.id};val links=s.nativeHealthLinks.filter{it.farmId==f&&it.herdId==x.id}
   add("B02",x.id,x.name,x.start,"identification" to s.nativeAnimals.filter{it.farmId==f&&it.herdId==x.id}.map{it.id to it.date},"alimentation" to ev.filter{it.type=="feed"}.map{it.id to it.date},"poids" to ev.filter{it.type=="weight"}.map{it.id to it.date},"mouvements" to ev.filter{it.type in setOf("birth","arrival","departure","death")}.map{it.id to it.date},"vaccination tracée" to links.filter{it.kind=="vaccinationTrace"}.map{it.id to it.date})
   for(p in s.animalProducts.filter{it.farmId==f&&it.herdId==x.id})add(if(p.type=="eggs")"B03" else "B04",p.id,x.name+" · "+p.quantity+" "+p.unit,p.date,"production" to listOf(p.id to p.date),"alimentation" to ev.filter{it.type=="feed"&&it.date<=p.date}.map{it.id to it.date},"contrôle qualité" to links.filter{it.kind=="animalProductQuality"&&it.targetId==p.id}.map{it.id to it.date})
  }
  for(x in s.nativeFish.filter{it.farmId==f}){val ev=s.nativeSectorEvents.filter{it.farmId==f&&it.sector=="fish"&&it.targetId==x.id};add("B05",x.id,x.species,x.start,"alimentation" to ev.filter{it.type=="feed"}.map{it.id to it.date},"eau" to s.nativePondChecks.filter{it.farmId==f&&it.cycleId==x.id}.map{it.id to it.date},"récolte" to ev.filter{it.type=="harvest"}.map{it.id to it.date},"lot pondéré" to s.nativeHealthLinks.filter{it.farmId==f&&it.kind=="fishLot"&&it.fishCycleId==x.id}.map{it.id to it.date})}
  for(x in s.nativeCaptures.filter{it.farmId==f})add("B06",x.id,x.species+" · "+x.quantityG+" g",x.date,"capture" to listOf(x.id to x.date),"froid" to s.nativeCaptureCold.filter{it.farmId==f&&it.captureId==x.id}.map{it.id to it.date})
  for(x in s.plots.filter{it.farmId==f})add("B07",x.id,x.name,"0001-01-01","statut" to s.nativeLandDeclarations.filter{it.farmId==f&&it.plotId==x.id}.map{it.id to it.date},"justificatifs" to s.nativeLandDocuments.filter{it.farmId==f&&it.plotId==x.id}.map{it.id to it.date},"limites" to s.nativeBoundaries.filter{it.farmId==f&&it.id==x.id}.map{it.id to "0001-01-01"})
  return rows
 }
 fun productiveSources(s:FarmState,f:String)=s.animalProducts.filter{it.farmId==f}.map{NativeProductiveSource(it.type,it.id,it.date,it.quantity,it.unit)}+s.nativeHealthLinks.filter{it.farmId==f&&it.kind=="fishLot"}.mapNotNull{it.quantity?.let{q->NativeProductiveSource("fish",it.id,it.date,q,"g")}}+s.nativeCaptures.filter{it.farmId==f}.map{NativeProductiveSource("capture",it.id,it.date,it.quantityG,"g")}
 fun landStatus(s:FarmState,lead:NativeLandLead)=s.nativeLandLeadSteps.lastOrNull{it.farmId==lead.farmId&&it.leadId==lead.id}?.action?:"shortlisted_declared"
 fun balance(s:FarmState,x:NativeProductiveOutput):NativeOutputBalance{val events=s.nativeOutputEvents.filter{it.farmId==x.farmId&&it.outputId==x.id};return NativeOutputBalance(x.initialQuantity-events.filter{it.action=="loss"}.sumOf{it.quantity?:0}-s.nativeProductiveCommerce.filter{it.farmId==x.farmId&&it.outputId==x.id&&it.action=="dispatch"}.sumOf{it.quantity?:0},x.unit,events.lastOrNull{it.action=="transfer"}?.location?:x.location,events.size)}
 private fun followthrough(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_PRODUCTION_FOLLOWTHROUGH")
  val next=when(c.kind){
   "production.outputRegister"->{
    val x=productiveSources(s,c.farmId).find{it.kind==c.type&&it.id==c.lotId}?:return no()
    if(!label(c.name)||c.date<x.date||x.quantity !in 1..9007199254740991L||s.nativeProductiveOutputs.any{it.id==c.entityId||it.farmId==c.farmId&&(it.reference.equals(c.reference.trim(),true)||it.sourceKind==x.kind&&it.sourceId==x.id)})return no()
    s.copy(nativeProductiveOutputs=s.nativeProductiveOutputs+NativeProductiveOutput(c.entityId,c.farmId,c.date,c.reference.trim(),x.kind,x.id,x.quantity,x.unit,c.name.trim()))
   }
   "production.outputEvent"->{
    val x=s.nativeProductiveOutputs.find{it.id==c.lotId&&it.farmId==c.farmId}?:return no();val events=s.nativeOutputEvents.filter{it.farmId==c.farmId&&it.outputId==x.id};val bal=balance(s,x)
    if(!label(c.name)||c.date<x.date||events.any{it.date>c.date}||c.studioSecond!=events.size.toLong()||bal.quantity<=0||commerceView(s,x).reserved>0||commerceView(s,x).last?.let{it.date>c.date}==true||s.nativeOutputEvents.any{it.id==c.entityId||it.farmId==c.farmId&&it.reference.equals(c.reference.trim(),true)})return no()
    val base=NativeOutputEvent(c.entityId,c.farmId,c.date,c.reference.trim(),x.id,c.type,c.name.trim(),x.unit)
    val event=when(c.type){
     "count"->{if(c.studioValue !in 0..9007199254740991L)return no();base.copy(quantity=c.studioValue,expectedQuantity=bal.quantity)}
     "loss"->{val last=events.lastOrNull()?:return no();val q=last.quantity?:return no();if(last.action!="count"||last.expectedQuantity!=bal.quantity||q>=bal.quantity||c.offerId!=last.reference||c.studioValue!=bal.quantity-q)return no();base.copy(quantity=c.studioValue,countReference=last.reference)}
     "transfer"->{if(!label(c.buyerAlias)||c.buyerAlias.trim().equals(bal.location,true))return no();base.copy(location=c.buyerAlias.trim())}
     else->return no()
    };s.copy(nativeOutputEvents=s.nativeOutputEvents+event)
   }
   "production.landLeadStep"->{
    val lead=s.nativeLandLeads.find{it.farmId==c.farmId&&it.id==c.lotId}?:return no();val rows=s.nativeLandLeadSteps.filter{it.farmId==c.farmId&&it.leadId==lead.id}
    val allowed=mapOf("shortlisted_declared" to setOf("visit_planned","rejected"),"visit_planned" to setOf("visit_declared","rejected"),"visit_declared" to setOf("reviewed_declared","rejected"),"reviewed_declared" to setOf("retained_for_verification","rejected"))
    if(c.date<lead.date||rows.any{it.date>c.date}||c.studioSecond!=rows.size.toLong()||!label(c.name)||!label(c.offerId)||c.type !in (allowed[landStatus(s,lead)]?:emptySet())||s.nativeLandLeadSteps.any{it.id==c.entityId||it.farmId==c.farmId&&it.reference.equals(c.reference.trim(),true)})return no()
    s.copy(nativeLandLeadSteps=s.nativeLandLeadSteps+NativeLandLeadStep(c.entityId,c.farmId,c.date,c.reference.trim(),lead.id,c.type,c.name.trim(),c.offerId.trim()))
   }
   else->return no()
  }
  return FarmResult(next.copy(outbox=s.outbox+c))
 }
 fun productiveCost(s:FarmState,x:NativeProductiveOutput):Pair<String,Int>{val valid=NativeCycleCosts.sources(s,x.farmId).map{it.id}.toSet();val rows=s.nativeProductiveCosts.filter{it.farmId==x.farmId&&it.outputId==x.id};return rows.filter{it.entryId in valid}.fold(java.math.BigInteger.ZERO){a,r->a+java.math.BigInteger.valueOf(r.amountXaf)}.toString() to rows.count{it.entryId !in valid}}
 fun commerceView(s:FarmState,x:NativeProductiveOutput):NativeCommerceView{val rows=s.nativeProductiveCommerce.filter{it.farmId==x.farmId&&it.outputId==x.id};val active=rows.filter{r->r.action=="reserve"&&rows.none{it.action in setOf("cancel","dispatch")&&it.reservationId==r.id}};return NativeCommerceView(rows.size,active,active.sumOf{it.quantity?:0},rows.lastOrNull(),rows.lastOrNull{it.action in setOf("review","hold")},rows.filter{it.action=="dispatch"}.fold(java.math.BigInteger.ZERO){a,r->a+java.math.BigInteger.valueOf(r.amountXaf?:0)}.toString())}
 fun outputEvidence(s:FarmState,x:NativeProductiveOutput,date:String):String?{
  val health=s.nativeHealthLinks.filter{it.farmId==x.farmId}
  return when(x.sourceKind){
   "eggs","milk"->{val src=s.animalProducts.find{it.id==x.sourceId&&it.farmId==x.farmId}?:return null;if(src.heldAtRecord||NativeHerdSafety.blocked(s,x.farmId,src.herdId,src.date)||NativeHerdSafety.blocked(s,x.farmId,src.herdId,date))return null;health.lastOrNull{it.kind=="animalProductQuality"&&it.targetId==src.id}?.takeIf{it.date<=date&&it.held==false}?.id}
   "fish"->{val src=health.find{it.kind=="fishLot"&&it.id==x.sourceId}?:return null;src.takeIf{it.date<=date&&it.waterId!=null&&s.nativePondChecks.any{r->r.farmId==x.farmId&&r.id==it.waterId&&r.cycleId==it.fishCycleId}}?.id}
   "capture"->s.nativeCaptureCold.lastOrNull{it.farmId==x.farmId&&it.captureId==x.sourceId}?.takeIf{it.date<=date}?.id
   else->null
  }
 }
 private fun reviewStillCurrent(s:FarmState,x:NativeProductiveOutput,review:NativeProductiveCommerce):Boolean{
  if(x.sourceKind !in setOf("eggs","milk"))return true
  val product=s.animalProducts.find{it.id==x.sourceId&&it.farmId==x.farmId}?:return false
  val i=s.outbox.indexOfFirst{it.kind=="production.outputCommerce"&&it.entityId==review.id&&it.farmId==x.farmId};if(i<0)return false
  val holdIds=s.healthHolds.filter{it.farmId==x.farmId&&it.herdId==product.herdId}.map{it.id}.toSet()
  return s.outbox.drop(i+1).none{it.farmId==x.farmId&&(it.kind=="health.hold"&&it.plotId==product.herdId||it.kind=="health.release"&&it.entityId in holdIds)}
 }
 private fun commercial(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_PRODUCTIVE_COMMERCIAL_OPERATION")
  val x=s.nativeProductiveOutputs.find{it.farmId==c.farmId&&it.id==c.lotId}?:return no()
  if(c.date<x.date)return no()
  if(c.kind=="production.outputCost"){
   val src=NativeCycleCosts.sources(s,c.farmId).find{it.id==c.plotId}?:return no()
   if(c.date<src.date||c.type!="distinct_declared"||c.studioValue !in 1..src.remainingXaf||s.nativeProductiveCosts.any{it.id==c.entityId||it.farmId==c.farmId&&it.reference.equals(c.reference.trim(),true)})return no()
   return FarmResult(s.copy(nativeProductiveCosts=s.nativeProductiveCosts+NativeProductiveCost(c.entityId,c.farmId,x.id,c.date,c.reference.trim(),src.id,c.studioValue),outbox=s.outbox+c))
  }
  val v=commerceView(s,x);val bal=balance(s,x);val evidence=outputEvidence(s,x,c.date)
  if(c.studioSecond!=v.version.toLong()||v.last?.let{it.date>c.date}==true||s.nativeOutputEvents.any{it.farmId==c.farmId&&it.outputId==x.id&&it.date>c.date}||!label(c.name)||s.nativeProductiveCommerce.any{it.id==c.entityId||it.farmId==c.farmId&&it.reference.equals(c.reference.trim(),true)})return no()
  val base=NativeProductiveCommerce(c.entityId,c.farmId,x.id,c.date,c.reference.trim(),c.type,c.name.trim(),x.unit)
  val event=when(c.type){
   "review"->{if(evidence==null||c.offerId!=evidence||!label(c.buyerAlias)||!label(c.crop)||v.reserved>0||bal.quantity<=0)return no();base.copy(actor=c.buyerAlias.trim(),evidenceId=evidence,externalReference=c.crop.trim(),physicalVersion=bal.version)}
   "hold"->base
   "cancel"->{val r=v.active.find{it.id==c.offerId}?:return no();base.copy(reservationId=r.id)}
   "reserve","dispatch"->{
    val review=v.review?:return no();if(review.action!="review"||evidence==null||review.evidenceId!=evidence||review.physicalVersion!=bal.version||!reviewStillCurrent(s,x,review)||!label(c.buyerAlias)||c.buyerAlias.trim().equals(review.actor,true))return no()
    if(c.type=="reserve"){if(c.studioValue !in 1..(bal.quantity-v.reserved)||c.priceXafPerKg !in 1..9007199254740991L||!label(c.crop))return no();base.copy(quantity=c.studioValue,amountXaf=c.priceXafPerKg,buyerAlias=c.crop.trim(),actor=c.buyerAlias.trim(),reviewId=review.id)}
    else{val r=v.active.find{it.id==c.offerId}?:return no();val q=r.quantity?:return no();if(r.reviewId!=review.id||q>bal.quantity||!label(c.crop))return no();base.copy(reservationId=r.id,quantity=q,amountXaf=r.amountXaf,actor=c.buyerAlias.trim(),externalReference=c.crop.trim(),reviewId=review.id)}
   }
   else->return no()
  }
  return FarmResult(s.copy(nativeProductiveCommerce=s.nativeProductiveCommerce+event,outbox=s.outbox+c))
 }
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_PRODUCTION_REVIEW")
  if(c.expectedVersion!=0||s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference)||c.structure!="confirmed")return no()
  if(c.kind in setOf("production.outputCost","production.outputCommerce"))return commercial(s,c)
  if(c.kind in setOf("production.outputRegister","production.outputEvent","production.landLeadStep"))return followthrough(s,c)
  val next=if(c.kind=="production.landLead"){
   val url=listingUrl(c.lotId)?:return no()
   if(!label(c.name)||c.type !in setOf("rent","purchase","partner")||s.nativeLandLeads.any{it.id==c.entityId||it.farmId==c.farmId&&(it.listingId==c.lotId||it.reference.equals(c.reference.trim(),ignoreCase=true))})return no()
   s.copy(nativeLandLeads=s.nativeLandLeads+NativeLandLead(c.entityId,c.farmId,c.date,c.reference.trim(),c.lotId,c.name.trim(),c.type,url))
  }else{
   val x=dossiers(s,c.farmId).find{it.track==c.type&&it.targetId==c.lotId}?:return no()
   if(!label(c.name)||c.date<x.start||x.checks.any{it.latestDate>c.date}||c.buyerAlias !in setOf("review","action_required")||s.nativeProductionReviews.any{it.id==c.entityId||it.farmId==c.farmId&&it.reference.equals(c.reference.trim(),ignoreCase=true)})return no()
   s.copy(nativeProductionReviews=s.nativeProductionReviews+NativeProductionReview(c.entityId,c.farmId,c.date,c.reference.trim(),x.track,x.targetId,x.checks,c.buyerAlias,c.name.trim()))
  }
  return FarmResult(next.copy(outbox=s.outbox+c))
 }
}
