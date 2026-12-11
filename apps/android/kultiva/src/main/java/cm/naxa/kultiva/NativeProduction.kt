package cm.naxa.kultiva
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.*
import kotlin.math.*
@Serializable data class NativeLandDeclaration(val id:String,val farmId:String,val plotId:String,val status:String,val date:String,val reference:String)
@Serializable data class NativeVarietyDeclaration(val id:String,val farmId:String,val cycleId:String,val crop:String,val variety:String,val supplier:String,val seedLot:String,val expiry:String,val date:String,val reference:String,val previousId:String?=null,val version:Int=1)
@Serializable data class NativeLandDocument(val id:String,val farmId:String,val plotId:String,val landId:String,val documentKind:String,val documentAlias:String,val validUntil:String?,val declaredAreaM2:Long,val boundaryVersion:Int,val estimatedAreaM2:Long?,val date:String,val reference:String,val verified:Boolean=false)
@Serializable data class NativeRotation(val id:String,val farmId:String,val plotId:String,val previousCycleId:String,val nextCrop:String,val action:String,val date:String,val reference:String)
@Serializable data class NativeCapture(val id:String,val farmId:String,val zone:String,val species:String,val quantityG:Long,val iceG:Long,val date:String,val reference:String,val authorizationVerified:Boolean=false)
@Serializable data class NativeCaptureCold(val id:String,val farmId:String,val captureId:String,val temperatureDeciC:Long,val date:String,val reference:String)
@Serializable data class NativeBoundary(val id:String,val farmId:String,val points:List<List<Double>>,val areaM2:Long,val source:String,val version:Int,val surveyVerified:Boolean=false)
@Serializable data class NativeProductionLink(val id:String,val farmId:String,val kind:String,val date:String,val reference:String,val cycleId:String?=null,val targetId:String?=null,val moveIndex:Int?=null,val varietyId:String?=null,val quantity:Long?=null,val unit:String?=null,val note:String?=null,val until:String?=null,val lotId:String?=null,val plotId:String?=null,val amountXaf:Long?=null,val revenueXaf:Long?=null,val bookingVersion:Int?=null,val quotedXaf:Long?=null,val sourceReference:String?=null)
@Serializable data class NativeHealthLink(val id:String,val farmId:String,val kind:String,val date:String,val reference:String,val targetId:String?=null,val caseId:String?=null,val cycleId:String?=null,val herdId:String?=null,val fishCycleId:String?=null,val quantity:Long?=null,val unit:String?=null,val note:String,val professional:String?=null,val action:String?=null,val until:String?=null,val temperatureDeciC:Long?=null,val held:Boolean?=null,val fishCount:Long?=null,val waterId:String?=null)
@Serializable data class NativeCrossWaveLink(val id:String,val farmId:String,val kind:String,val date:String,val reference:String,val note:String,val targetId:String?=null,val sourceVersion:Int?=null,val cycleId:String?=null,val lotId:String?=null,val orderId:String?=null,val quantity:Long?=null,val unit:String?=null,val inputG:Long?=null,val lossG:Long?=null,val quality:String?=null,val coldId:String?=null,val metric:String?=null,val source:String?=null,val harvestG:String?=null,val deliveredXaf:String?=null,val directXaf:String?=null,val indirectXaf:String?=null,val indicativeDifferenceXaf:String?=null,val excludedAllocations:Int?=null,val topic:String?=null,val stage:Int?=null,val controlCount:Int?=null,val variantCount:Int?=null)
object NativeProduction{
 fun preventionStatus(s:FarmState,x:NativeHealthLink,asOf:String):String=if(!Agriculture.date(asOf))"date_required" else if(s.nativeHealthLinks.any{it.farmId==x.farmId&&it.kind=="preventionDone"&&it.targetId==x.id&&it.date<=asOf})"completed_declared" else if(asOf>(x.until?:x.date))"overdue_local" else "planned_local"
 fun waterBudget(s:FarmState,p:NativeProductionLink):Pair<String,String>{val used=s.nativeWater.filter{it.farmId==p.farmId&&it.cycleId==p.cycleId&&it.date>=p.date&&it.date<=(p.until?:p.date)}.fold(java.math.BigInteger.ZERO){n,x->n+java.math.BigInteger.valueOf(x.ml)};return used.toString() to (java.math.BigInteger.valueOf(p.quantity?:0)-used).toString()}
 fun boundary(raw:String):Pair<List<List<Double>>,Long>?=runCatching {
  if(raw.length>20000)return null
  val ring=Json.parseToJsonElement(raw).jsonArray.map{row->row.jsonArray.map{p->if(p.jsonPrimitive.isString)return null;p.jsonPrimitive.double}}.toMutableList()
  if(ring.size !in 3..200||ring.any{it.size!=2||it.any{n->!n.isFinite()}||abs(it[0])>180||abs(it[1])>80})return null
  if(ring.size>3&&ring.first()==ring.last())ring.removeAt(ring.lastIndex)
  val n=ring.size;if(n<3||ring.distinct().size!=n||ring.maxOf{it[0]}-ring.minOf{it[0]}>0.5||ring.maxOf{it[1]}-ring.minOf{it[1]}>0.5)return null
  fun cross(a:List<Double>,b:List<Double>,c:List<Double>)=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  fun on(a:List<Double>,b:List<Double>,c:List<Double>)=abs(cross(a,b,c))<1e-14&&c[0]>=min(a[0],b[0])-1e-12&&c[0]<=max(a[0],b[0])+1e-12&&c[1]>=min(a[1],b[1])-1e-12&&c[1]<=max(a[1],b[1])+1e-12
  for(i in 0 until n)for(j in i+1 until n){if(j==i+1||i==0&&j==n-1)continue;val a=ring[i];val b=ring[(i+1)%n];val c=ring[j];val d=ring[(j+1)%n];if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b))return null}
  val rad=PI/180;val lat=ring.map{it[1]}.average()*rad;val local=ring.map{listOf((it[0]-ring[0][0])*rad*6371008.8*cos(lat),(it[1]-ring[0][1])*rad*6371008.8)}
  val twice=(0 until n).sumOf{i->val a=local[i];val b=local[(i+1)%n];a[0]*b[1]-b[0]*a[1]};val area=floor(abs(twice)/2+0.5).toLong()
  if(area<1)return null
  (ring+listOf(ring.first())) to area
 }.getOrNull()
 fun currentVarieties(s:FarmState,farmId:String,cycleId:String):List<NativeVarietyDeclaration>{val rows=s.nativeVarieties.filter{it.farmId==farmId&&it.cycleId==cycleId};return rows.filter{x->rows.none{it.previousId==x.id}}}
 fun applyBoundary(s:FarmState,c:FarmCommand):FarmResult{
  val p=s.plots.find{it.id==c.entityId&&it.farmId==c.farmId}?:return FarmResult(null,"INVALID_BOUNDARY")
  val prev=s.nativeBoundaries.find{it.id==p.id&&it.farmId==c.farmId};val result=boundary(c.name)?:return FarmResult(null,"INVALID_BOUNDARY")
  if(c.structure!="confirmed"||c.type !in setOf("manual","gps_declared")||c.expectedVersion!=(prev?.version?:0)||c.expectedVersion==Int.MAX_VALUE)return FarmResult(null,"INVALID_BOUNDARY")
  val row=NativeBoundary(p.id,c.farmId,result.first,result.second,c.type,c.expectedVersion+1)
  return FarmResult(s.copy(nativeBoundaries=s.nativeBoundaries.filterNot{it.id==p.id&&it.farmId==c.farmId}+row,outbox=s.outbox+c))
 }
 private const val MAX=9007199254740991L
 private fun label(x:String)=x.trim().length in 1..120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  if(c.kind in setOf("production.landLead","production.trackReview","production.outputRegister","production.outputEvent","production.landLeadStep","production.outputCost","production.outputCommerce"))return NativeProductionOperations.apply(s,c)
  fun no()=FarmResult(null,"INVALID_PRODUCTION_DECLARATION")
  if((c.kind!="production.varietyRevise"&&c.expectedVersion!=0)||s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference))return no()
  val p=s.plots.find{it.id==c.plotId&&it.farmId==c.farmId};val cy=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId}
  fun duplicate(id:String,farmId:String,ref:String)=id==c.entityId||farmId==c.farmId&&ref.equals(c.reference.trim(),ignoreCase=true)
  val next=when(c.kind){
   "production.land"->{if(p==null||c.type !in setOf("owned","rent","partner","search")||c.structure!="confirmed"||s.nativeLandDeclarations.any{duplicate(it.id,it.farmId,it.reference)||it.farmId==c.farmId&&it.plotId==p.id&&it.date>c.date})return no()
    s.copy(nativeLandDeclarations=s.nativeLandDeclarations+NativeLandDeclaration(c.entityId,c.farmId,p.id,c.type,c.date,c.reference.trim()))}
   "production.variety"->{if(cy==null||cy.end!=null||c.date<cy.start||!label(c.name)||!label(c.buyerAlias)||!label(c.lotId)||!Agriculture.date(c.crop)||c.crop<c.date||s.nativeVarieties.any{duplicate(it.id,it.farmId,it.reference)||it.farmId==c.farmId&&it.cycleId==cy.id&&it.seedLot.equals(c.lotId.trim(),ignoreCase=true)})return no()
    s.copy(nativeVarieties=s.nativeVarieties+NativeVarietyDeclaration(c.entityId,c.farmId,cy.id,cy.crop,c.name.trim(),c.buyerAlias.trim(),c.lotId.trim(),c.crop,c.date,c.reference.trim()))}
   "production.landDocument"->{
    val land=s.nativeLandDeclarations.find{it.id==c.lotId&&it.farmId==c.farmId&&it.plotId==p?.id}?:return no()
    val b=s.nativeBoundaries.find{it.id==p?.id&&it.farmId==c.farmId}
    if(p==null||c.date<land.date||c.structure!="confirmed"||c.type !in setOf("title","lease","partnership","other")||!label(c.name)||c.crop.isNotEmpty()&&(!Agriculture.date(c.crop)||c.crop<c.date)||c.studioValue!=(b?.version?:0).toLong()||s.nativeLandDocuments.any{duplicate(it.id,it.farmId,it.reference)})return no()
    s.copy(nativeLandDocuments=s.nativeLandDocuments+NativeLandDocument(c.entityId,c.farmId,p.id,land.id,c.type,c.name.trim(),c.crop.takeIf{it.isNotEmpty()},p.areaM2,b?.version?:0,b?.areaM2,c.date,c.reference.trim()))}
   "production.varietyRevise"->{
    val prev=currentVarieties(s,c.farmId,c.cycleId).find{it.id==c.lotId}?:return no()
    if(cy==null||cy.end!=null||c.expectedVersion!=prev.version||prev.version==Int.MAX_VALUE||c.date<prev.date||c.structure!="confirmed"||!label(c.name)||!label(c.buyerAlias)||!Agriculture.date(c.crop)||c.crop<c.date||s.nativeVarieties.any{duplicate(it.id,it.farmId,it.reference)})return no()
    s.copy(nativeVarieties=s.nativeVarieties+NativeVarietyDeclaration(c.entityId,c.farmId,cy.id,cy.crop,c.name.trim(),c.buyerAlias.trim(),prev.seedLot,c.crop,c.date,c.reference.trim(),prev.id,prev.version+1))}
   "production.transportProof","production.batchEvidence","production.environmentMeasure","production.financeReview","production.studyEvidence","production.coachReview","production.labReview"->{
    val rows=s.nativeCrossWaveLinks.filter{it.farmId==c.farmId};val kind=c.kind.substringAfter('.')
    if(c.structure!="confirmed"||!label(c.name)||s.nativeCrossWaveLinks.any{duplicate(it.id,it.farmId,it.reference)})return no()
    val common=NativeCrossWaveLink(c.entityId,c.farmId,kind,c.date,c.reference.trim(),c.name.trim(),cycleId=cy?.id)
    fun used(target:String)=rows.any{it.kind==kind&&it.targetId==target}
    fun financial(base:NativeCrossWaveLink,cycle:String):NativeCrossWaveLink?{val q=NativeCycleCosts.summary(s,c.farmId,cycle)?:return null;return base.copy(harvestG=q.harvestG,deliveredXaf=q.deliveredXaf,directXaf=q.directXaf,indirectXaf=q.indirectXaf,indicativeDifferenceXaf=q.indicativeDifferenceXaf,excludedAllocations=q.excludedAllocations)}
    val row=when(kind){
     "transportProof"->{val t=s.nativeTransports.find{it.id==c.lotId&&it.farmId==c.farmId&&it.status=="received"}?:return no();val o=s.orders.find{it.id==t.orderId&&it.farmId==c.farmId&&it.state=="delivered"}?:return no();val last=t.history.lastOrNull()?:return no();if(c.date<last.date||c.studioValue!=t.version.toLong()||used(t.id)||NativeRecall.held(s,c.farmId,o.lotId))return no();common.copy(targetId=t.id,sourceVersion=t.version,orderId=o.id,lotId=o.lotId,quantity=Commerce.deliveredG(o),unit="g")}
     "batchEvidence"->{val b=s.nativeBatches.find{it.id==c.lotId&&it.farmId==c.farmId}?:return no();if(c.date<b.date||c.studioValue!=b.version.toLong())return no();val prior=rows.filter{it.kind==kind&&it.targetId==b.id&&it.sourceVersion==b.version};val available=s.nativeCold.filter{it.farmId==c.farmId&&it.batchId==b.id&&it.date<=c.date};val explicit=c.offerId.isNotEmpty();val cold=if(explicit)available.find{it.id==c.offerId}else available.maxByOrNull{it.date};if(if(explicit)cold==null||prior.any{it.coldId==cold.id}else prior.isNotEmpty())return no();common.copy(targetId=b.id,sourceVersion=b.version,lotId=b.lotId,inputG=b.inputG,quantity=b.outputG,unit="g",lossG=b.inputG-b.outputG,quality=if(NativeRecall.held(s,c.farmId,b.lotId))"held_by_recall" else b.quality,coldId=cold?.id)}
     "environmentMeasure"->{val unit=mapOf("water" to "ml","energy" to "Wh","waste" to "g","fuel" to "ml")[c.type]?:return no();if(cy==null||c.date<cy.start||cy.end?.let{c.date>it}==true||c.studioValue !in 0..MAX||c.crop !in setOf("measured_declared","estimated"))return no();common.copy(metric=c.type,quantity=c.studioValue,unit=unit,source=c.crop)}
     "financeReview"->{if(cy==null||c.date<cy.start)return no();financial(common,cy.id)?:return no()}
     "studyEvidence"->{val p=s.nativeStudyPlans.find{it.id==c.lotId&&it.farmId==c.farmId&&it.completedDate!=null}?:return no();if(cy==null||c.date<p.completedDate!!||c.date<cy.start||s.nativePlanAttempts.none{it.farmId==c.farmId&&it.planId==p.id&&it.correct}||used(p.id))return no();common.copy(targetId=p.id,topic=p.topic)}
     "coachReview"->{val l=s.nativeCoachLinks.find{it.id==c.lotId&&it.farmId==c.farmId&&it.cycleId==cy?.id}?:return no();val coach=s.nativeCoaches.find{it.id==l.coachId}?:return no();if(cy==null||c.date<l.date||c.date<cy.start)return no();financial(common.copy(targetId=l.id,stage=coach.stage),cy.id)?:return no()}
     else->{val p=s.nativeProtocols.find{it.id==c.lotId&&it.farmId==c.farmId&&it.cycleId==cy?.id&&it.status=="closed"}?:return no();val end=p.statusDate?:return no();val control=p.measures.count{it.arm=="control"};val variant=p.measures.count{it.arm=="variant"};if(cy==null||c.date<end||control<2||variant<2||used(p.id))return no();common.copy(targetId=p.id,controlCount=control,variantCount=variant)}
    }
    s.copy(nativeCrossWaveLinks=s.nativeCrossWaveLinks+row)}
   "production.careEvidence","production.prevention","production.preventionDone","production.vaccinationTrace","production.animalProductQuality","production.fishLot"->{
    val rows=s.nativeHealthLinks.filter{it.farmId==c.farmId};val kind=c.kind.substringAfter('.')
    if(c.structure!="confirmed"||!label(c.name)||s.nativeHealthLinks.any{duplicate(it.id,it.farmId,it.reference)})return no()
    val common=NativeHealthLink(c.entityId,c.farmId,kind,c.date,c.reference.trim(),note=c.name.trim())
    val row=when(kind){
     "careEvidence"->{val x=s.nativeCare.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no();val e=s.nativeCareFollowups.find{it.id==c.lotId&&it.farmId==c.farmId&&it.caseId==x.id}?:return no()
      if(c.date<e.date||s.nativeCareClosures.any{it.caseId==x.id&&it.farmId==c.farmId}||rows.any{it.kind==kind&&it.targetId==e.id})return no();common.copy(caseId=x.id,cycleId=x.cycleId,targetId=e.id,quantity=e.severity.toLong(),unit="severity")}
     "prevention"->{val x=s.nativeCare.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no();if(c.date<x.date||!Agriculture.date(c.crop)||c.crop<c.date||c.type !in setOf("observe","contact_expert","review_document"))return no();common.copy(caseId=x.id,cycleId=x.cycleId,action=c.type,until=c.crop)}
     "preventionDone"->{val x=rows.find{it.id==c.lotId&&it.kind=="prevention"}?:return no();if(c.date<x.date||rows.any{it.kind==kind&&it.targetId==x.id})return no();common.copy(caseId=x.caseId,cycleId=x.cycleId,targetId=x.id)}
     "vaccinationTrace"->{val e=s.nativeSectorEvents.find{it.id==c.lotId&&it.farmId==c.farmId&&it.sector=="herd"&&it.type=="vaccination"}?:return no();if(s.nativeHerds.none{it.id==e.targetId&&it.farmId==c.farmId}||c.date<e.date||!label(c.buyerAlias)||rows.any{it.kind==kind&&it.targetId==e.id})return no();common.copy(targetId=e.id,herdId=e.targetId,quantity=e.quantity,unit="head",professional=c.buyerAlias.trim())}
     "animalProductQuality"->{val x=s.animalProducts.find{it.id==c.lotId&&it.farmId==c.farmId}?:return no();if(c.date<x.date||c.studioValue !in -1000..1000||rows.any{it.kind==kind&&it.targetId==x.id&&it.date>c.date})return no();common.copy(targetId=x.id,herdId=x.herdId,quantity=x.quantity,unit=x.unit,temperatureDeciC=c.studioValue,held=x.heldAtRecord||NativeHerdSafety.blocked(s,c.farmId,x.herdId,x.date)||NativeHerdSafety.blocked(s,c.farmId,x.herdId,c.date))}
     else->{val e=s.nativeSectorEvents.find{it.id==c.lotId&&it.farmId==c.farmId&&it.sector=="fish"&&it.type=="harvest"}?:return no();val w=s.nativePondChecks.find{it.id==c.offerId&&it.farmId==c.farmId&&it.cycleId==e.targetId&&it.date<=e.date};if(s.nativeFish.none{it.id==e.targetId&&it.farmId==c.farmId}||c.date<e.date||c.studioValue !in 1..MAX||(c.offerId.isNotEmpty()&&w==null)||rows.any{it.kind==kind&&it.targetId==e.id})return no();common.copy(targetId=e.id,fishCycleId=e.targetId,fishCount=e.quantity,quantity=c.studioValue,unit="g",waterId=w?.id)}
    }
    s.copy(nativeHealthLinks=s.nativeHealthLinks+row)}
   "production.nurseryTrace","production.harvestGrade","production.fertilizerTrace","production.waterBudget","production.rotationLink","production.equipmentUse","production.scenario"->{
    val rows=s.nativeProductionLinks.filter{it.farmId==c.farmId}
    if(c.structure!="confirmed"||s.nativeProductionLinks.any{duplicate(it.id,it.farmId,it.reference)})return no()
    val kind=c.kind.substringAfter('.');val common=NativeProductionLink(c.entityId,c.farmId,kind,c.date,c.reference.trim(),cycleId=cy?.id)
    val row=when(kind){
     "nurseryTrace"->{val n=s.nativeNurseries.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no();val i=c.studioValue;if(i<0||i>=n.moves.size.toLong())return no();val m=n.moves[i.toInt()];val v=s.nativeVarieties.find{it.id==c.lotId&&it.farmId==c.farmId&&it.cycleId==cy?.id}?:return no()
      if(cy==null||m.cycleId!=cy.id||!n.seedLot.equals(v.seedLot,ignoreCase=true)||!n.crop.equals(cy.crop,ignoreCase=true)||v.date>m.date||n.date>v.expiry||c.date<m.date||rows.any{it.kind==kind&&it.targetId==n.id&&it.moveIndex==i.toInt()})return no()
      common.copy(targetId=n.id,moveIndex=i.toInt(),varietyId=v.id,quantity=m.count,unit="plant",sourceReference=m.reference)}
     "harvestGrade"->{val e=s.events.find{it.id==c.lotId&&it.farmId==c.farmId&&it.cycleId==cy?.id&&it.type=="harvest"&&it.unit=="g"}?:return no();if(cy==null||c.date<e.date||!label(c.name)||rows.any{it.kind==kind&&it.targetId==e.id})return no();common.copy(targetId=e.id,quantity=e.quantity,unit="g",note=c.name.trim())}
     "fertilizerTrace"->{val m=s.nativeLotMoves.find{it.id==c.lotId&&it.farmId==c.farmId&&it.type=="issue"}?:return no();val move=s.nativeInputMoves.find{it.id==m.id&&it.farmId==c.farmId&&it.cycleId==cy?.id&&it.type=="issue"}?:return no();val item=s.nativeInputs.find{it.id==move.inputId&&it.farmId==c.farmId}?:return no()
      if(cy==null||item.unit !in setOf("g","ml")||c.type!="fertilizer_declared"||c.date<m.date||rows.any{it.kind==kind&&it.targetId==m.id})return no()
      common.copy(targetId=m.id,lotId=m.lotId,quantity=m.quantity,unit=item.unit,sourceReference=m.reference)}
     "waterBudget"->{if(cy==null||cy.end!=null||c.date<cy.start||!Agriculture.date(c.crop)||c.crop<c.date||c.studioValue !in 1..MAX||rows.any{it.kind==kind&&it.cycleId==cy.id&&it.date<=c.crop&&(it.until?:it.date)>=c.date})return no();common.copy(quantity=c.studioValue,unit="ml",until=c.crop)}
     "rotationLink"->{val plan=s.nativeRotations.find{it.id==c.lotId&&it.farmId==c.farmId}?:return no();val prior=s.cycles.find{it.id==plan.previousCycleId&&it.farmId==c.farmId}?:return no();if(cy==null||prior.end==null||cy.id==prior.id||cy.plotId!=plan.plotId||!cy.crop.equals(plan.nextCrop,ignoreCase=true)||cy.start<prior.end||cy.start<plan.date||c.date<cy.start||rows.any{it.kind==kind&&it.targetId==plan.id})return no();common.copy(targetId=plan.id,sourceReference=plan.reference)}
     "equipmentUse"->{val b=s.nativeBookings.find{it.id==c.lotId&&it.farmId==c.farmId&&it.status=="completed_declared"}?:return no();if(cy==null||b.version.toLong()!=c.priceXafPerKg||c.date<b.start||c.date>b.end||c.date<cy.start||cy.end?.let{c.date>it}==true||c.studioValue !in 0..MAX||c.studioSecond !in 0..MAX||rows.any{it.kind==kind&&it.targetId==b.id})return no();common.copy(targetId=b.id,bookingVersion=b.version,quantity=c.studioValue,unit="ml",amountXaf=c.studioSecond,quotedXaf=b.quotedXaf)}
     else->{if(p==null||!label(c.name)||c.areaM2 !in 1..p.areaM2||c.studioValue !in 1..MAX||c.studioSecond !in 0..MAX)return no();common.copy(plotId=p.id,note=c.name.trim(),quantity=c.areaM2,unit="m2",revenueXaf=c.studioValue,amountXaf=c.studioSecond)}
    }
    s.copy(nativeProductionLinks=s.nativeProductionLinks+row)}
   "production.rotation"->{if(p==null||cy==null||cy.plotId!=p.id||cy.end==null||c.date<cy.end||!label(c.crop)||c.type !in setOf("rotation","compost","agroforestry","erosion")||s.nativeRotations.any{duplicate(it.id,it.farmId,it.reference)||it.farmId==c.farmId&&it.plotId==p.id&&it.previousCycleId==cy.id&&it.action==c.type})return no()
    s.copy(nativeRotations=s.nativeRotations+NativeRotation(c.entityId,c.farmId,p.id,cy.id,c.crop.trim(),c.type,c.date,c.reference.trim()))}
   "production.capture"->{if(!label(c.name)||!label(c.crop)||c.studioValue !in 1..MAX||c.studioSecond !in 0..MAX||c.structure!="confirmed"||s.nativeCaptures.any{duplicate(it.id,it.farmId,it.reference)})return no()
    s.copy(nativeCaptures=s.nativeCaptures+NativeCapture(c.entityId,c.farmId,c.name.trim(),c.crop.trim(),c.studioValue,c.studioSecond,c.date,c.reference.trim()))}
   "production.captureCold"->{val capture=s.nativeCaptures.find{it.id==c.lotId&&it.farmId==c.farmId}?:return no()
    if(c.date<capture.date||c.studioValue !in -1000..1000||s.nativeCaptureCold.any{duplicate(it.id,it.farmId,it.reference)||it.farmId==c.farmId&&it.captureId==capture.id&&it.date>c.date})return no()
    s.copy(nativeCaptureCold=s.nativeCaptureCold+NativeCaptureCold(c.entityId,c.farmId,capture.id,c.studioValue,c.date,c.reference.trim()))}
   else->return no()
  }
  return FarmResult(next.copy(outbox=s.outbox+c))
 }
}
