package cm.naxa.kultiva

import kotlinx.serialization.Serializable
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

@Serializable data class FarmRecord(val id:String,val name:String,val structure:String)
@Serializable data class PlotRecord(val id:String,val farmId:String,val name:String,val areaM2:Long)
@Serializable data class CycleRecord(val id:String,val farmId:String,val plotId:String,val crop:String,val start:String,val end:String?=null,val version:Int=1)
@Serializable data class FarmEvent(val id:String,val farmId:String,val cycleId:String,val type:String,val date:String,val note:String,val quantity:Long?=null,val unit:String?=null)
@Serializable data class FarmCommand(val id:String,val kind:String,val farmId:String,val entityId:String,val name:String="",val structure:String="",val areaM2:Long=0,val plotId:String="",val crop:String="",val cycleId:String="",val date:String="",val type:String="",val quantity:Long?=null,val unit:String?=null,val expectedVersion:Int=0,val lotId:String="",val offerId:String="",val buyerAlias:String="",val priceXafPerKg:Long=0,val reference:String="",val studioValue:Long=0,val studioSecond:Long=0,val careSpread:String="unknown",val careOnset:String="unknown",val careWaterChange:String="unknown",val locationAccuracyM:Long?=null)
@Serializable data class FarmState(val schema:Int=1,val farms:List<FarmRecord> = emptyList(),val plots:List<PlotRecord> = emptyList(),val cycles:List<CycleRecord> = emptyList(),val events:List<FarmEvent> = emptyList(),val outbox:List<FarmCommand> = emptyList(),val offers:List<OfferRecord> = emptyList(),val orders:List<OrderRecord> = emptyList(),val nativeTrials:List<NativeTrial> = emptyList(),val nativeCoaches:List<NativeCoach> = emptyList(),val nativeWater:List<NativeWater> = emptyList(),val nativeCare:List<NativeCare> = emptyList(),val academyAttempts:List<NativeQuizAttempt> = emptyList(),val nativeNurseries:List<NativeNursery> = emptyList(),val nativeHerds:List<NativeHerd> = emptyList(),val nativePonds:List<NativePond> = emptyList(),val nativeFish:List<NativeFish> = emptyList(),val nativeSectorEvents:List<NativeSectorEvent> = emptyList(),val nativeFinance:List<NativeFinanceEntry> = emptyList(),val nativeGroups:List<NativeGroup> = emptyList(),val nativeMembers:List<NativeMember> = emptyList(),val nativePledges:List<NativePledge> = emptyList(),val nativeEquipment:List<NativeEquipment> = emptyList(),val nativeBookings:List<NativeBooking> = emptyList(),val nativeBatches:List<NativeBatch> = emptyList(),val nativeCold:List<NativeCold> = emptyList(),val nativeTransports:List<NativeTransport> = emptyList(),val ledgerEntries:List<LocalLedgerEntry> = emptyList(),val ledgerClosures:List<LocalLedgerClosure> = emptyList(),val nativeRecalls:List<NativeRecallRecord> = emptyList(),val healthHolds:List<HerdHealthHold> = emptyList(),val animalProducts:List<HerdProductRecord> = emptyList(),val coopVotes:List<LocalCoopVote> = emptyList(),val nativeAnimals:List<NativeAnimal> = emptyList(),val nativeAnimalChecks:List<NativeAnimalCheck> = emptyList(),val nativePondChecks:List<NativePondCheck> = emptyList(),val nativeInputs:List<NativeInputItem> = emptyList(),val nativeInputMoves:List<NativeInputMove> = emptyList(),val nativePurchases:List<NativePurchase> = emptyList(),val nativeStaff:List<NativeStaffRecord> = emptyList(),val nativeAttendance:List<NativeAttendanceRecord> = emptyList(),val nativeCareFollowups:List<NativeCareFollowup> = emptyList(),val nativeCareClosures:List<NativeCareClosure> = emptyList(),val nativeAllocations:List<NativePurchaseAllocation> = emptyList(),val nativeProtocols:List<NativeLabProtocol> = emptyList(),val nativeInputLots:List<NativeInputLot> = emptyList(),val nativeLotMoves:List<NativeLotMove> = emptyList(),val nativeJobs:List<NativeJobRecord> = emptyList(),val nativeApplications:List<NativeApplicationRecord> = emptyList(),val nativeCoachLinks:List<NativeCoachLink> = emptyList(),val nativeStudyPlans:List<NativeStudyPlan> = emptyList(),val nativePurchaseReceipts:List<NativePurchaseReceipt> = emptyList(),val nativePlanAttempts:List<NativePlanAttempt> = emptyList(),val nativeCostAllocations:List<NativeCostAllocation> = emptyList(),val nativeLandDeclarations:List<NativeLandDeclaration> = emptyList(),val nativeVarieties:List<NativeVarietyDeclaration> = emptyList(),val nativeRotations:List<NativeRotation> = emptyList(),val nativeCaptures:List<NativeCapture> = emptyList(),val nativeCaptureCold:List<NativeCaptureCold> = emptyList(),val nativeQuotes:List<NativeQuote> = emptyList(),val nativeDisputes:List<NativeDispute> = emptyList(),val nativeInterventions:List<NativeIntervention> = emptyList(),val nativePosts:List<NativeLocalPost> = emptyList(),val nativeReports:List<NativeLocalReport> = emptyList(),val nativePriceObservations:List<NativePriceObservation> = emptyList(),val nativeLabProposals:List<NativeLabProposal> = emptyList(),val nativeDemands:List<NativeDemand> = emptyList(),val nativeWorkAssignments:List<NativeWorkAssignment> = emptyList(),val nativeRentalQuotes:List<NativeRentalQuote> = emptyList(),val nativeCatalog:List<NativeCatalogEntry> = emptyList(),val nativeContracts:List<NativeContractDraft> = emptyList(),val nativeRatings:List<NativeRating> = emptyList(),val nativeGroupages:List<NativeGroupage> = emptyList(),val nativeBoundaries:List<NativeBoundary> = emptyList(),val nativeLandDocuments:List<NativeLandDocument> = emptyList(),val nativeProductionLinks:List<NativeProductionLink> = emptyList(),val nativeHealthLinks:List<NativeHealthLink> = emptyList(),val nativeCrossWaveLinks:List<NativeCrossWaveLink> = emptyList(),val nativeInputWarehouses:List<NativeInputWarehouse> = emptyList(),val nativeFoodStorage:List<NativeFoodStorage> = emptyList(),val nativeFoodWarehouses:List<NativeFoodWarehouse> = emptyList(),val nativeCollectionRoutes:List<NativeCollectionRoute> = emptyList(),val nativeSurveillance:List<NativeSurveillanceEvent> = emptyList(),val nativeLandLeads:List<NativeLandLead> = emptyList(),val nativeProductionReviews:List<NativeProductionReview> = emptyList(),val nativeProductiveOutputs:List<NativeProductiveOutput> = emptyList(),val nativeOutputEvents:List<NativeOutputEvent> = emptyList(),val nativeLandLeadSteps:List<NativeLandLeadStep> = emptyList(),val nativeProductiveCosts:List<NativeProductiveCost> = emptyList(),val nativeProductiveCommerce:List<NativeProductiveCommerce> = emptyList())
data class FarmResult(val state:FarmState?,val reason:String?=null,val duplicate:Boolean=false)
object Agriculture {
    private val idPattern=Regex("[a-zA-Z0-9_-]{1,100}")
    private val datePattern=Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}")
    private val structures=setOf("individual","family","employer","multisite","cooperative","industry","institution")
    private fun label(v:String)=v.trim().isNotEmpty()&&v.trim().length<=120
    internal fun date(v:String):Boolean {
        if(!datePattern.matches(v))return false
        return runCatching { val fmt=SimpleDateFormat("yyyy-MM-dd",Locale.US).apply{isLenient=false;timeZone=TimeZone.getTimeZone("UTC")};fmt.parse(v)?.let{fmt.format(it)==v}==true }.getOrDefault(false)
    }
    private fun reject(reason:String)=FarmResult(null,reason)
    fun apply(s:FarmState,c:FarmCommand):FarmResult{
        if(s.schema!=1||!listOf(c.id,c.farmId,c.entityId).all{idPattern.matches(it)}||c.expectedVersion<0)return reject("INVALID_COMMAND")
        s.outbox.find{it.id==c.id}?.let{return if(it==c)FarmResult(s,duplicate=true) else reject("EVENT_ID_COLLISION")}
        if(c.kind.startsWith("exchange."))return NativeExchange.apply(s,c)
        if(c.kind=="boundary.set")return NativeProduction.applyBoundary(s,c)
        if(c.kind.startsWith("production."))return NativeProduction.apply(s,c)
        if(c.kind.startsWith("costallocation."))return NativeCycleCosts.apply(s,c)
        if(c.kind.startsWith("inputlot."))return NativeInputLots.apply(s,c)
        if(c.kind.startsWith("employment."))return NativeEmployment.apply(s,c)
        if(c.kind.startsWith("learningflow."))return NativeLearningFlow.apply(s,c)
        if(c.kind.startsWith("labprotocol."))return NativeLabProtocolFlow.apply(s,c)
        if(c.kind.startsWith("workforce."))return NativeWorkforce.apply(s,c)
        if(c.kind.startsWith("careflow."))return NativeCareFlow.apply(s,c)
        if(c.kind.startsWith("stock.")||c.kind.startsWith("procurement."))return NativeProcurement.apply(s,c)
        if(c.kind.startsWith("field."))return NativeField.apply(s,c)
        if(c.kind.startsWith("health."))return NativeHerdSafety.apply(s,c)
        if(c.kind.startsWith("coopvote."))return NativeCoopVote.apply(s,c)
        if(c.kind.startsWith("recall."))return NativeRecall.apply(s,c)
        if(c.kind.startsWith("ledger."))return NativeLedger.apply(s,c)
        if(c.kind.startsWith("logistics."))return NativeLogistics.apply(s,c)
        if(c.kind.startsWith("factory."))return NativeFactory.apply(s,c)
        if(c.kind.startsWith("org."))return NativeOrganization.apply(s,c)
        if(c.kind.startsWith("sector."))return NativeSectors.apply(s,c)
        if(c.kind.startsWith("native."))return NativeStudio.apply(s,c)
        if(c.kind.startsWith("offer.")||c.kind.startsWith("order."))return Commerce.apply(s,c)
        val farm=s.farms.find{it.id==c.farmId}
        val n=when(c.kind){
            "farm.create"->{if(farm!=null||c.entityId!=c.farmId||c.expectedVersion!=0||!label(c.name)||c.structure !in structures)return reject("INVALID_FARM")
                s.copy(farms=s.farms+FarmRecord(c.entityId,c.name.trim(),c.structure))}
            "plot.create"->{if(farm==null||s.plots.any{it.id==c.entityId}||c.expectedVersion!=0||!label(c.name)||c.areaM2 !in 1..9007199254740991L)return reject("INVALID_PLOT")
                s.copy(plots=s.plots+PlotRecord(c.entityId,c.farmId,c.name.trim(),c.areaM2))}
            "cycle.create"->{if(farm==null||s.plots.none{it.id==c.plotId&&it.farmId==c.farmId}||s.cycles.any{it.id==c.entityId}||c.expectedVersion!=0||!label(c.crop)||!date(c.date))return reject("INVALID_CYCLE")
                if(s.cycles.any{it.plotId==c.plotId&&it.end==null})return reject("ACTIVE_CYCLE_EXISTS")
                s.copy(cycles=s.cycles+CycleRecord(c.entityId,c.farmId,c.plotId,c.crop.trim(),c.date))}
            "cycle.close"->{val cycle=s.cycles.find{it.id==c.entityId&&it.farmId==c.farmId&&it.end==null}?:return reject("INVALID_CYCLE")
                if(cycle.version!=c.expectedVersion)return reject("VERSION_CONFLICT")
                if(!date(c.date)||c.date<cycle.start||(s.events.any{it.cycleId==cycle.id&&it.date>c.date}||s.nativeWater.any{it.cycleId==cycle.id&&it.farmId==cycle.farmId&&it.date>c.date}||s.nativeVarieties.any{it.cycleId==cycle.id&&it.farmId==cycle.farmId&&it.date>c.date}||s.nativeCare.any{it.cycleId==cycle.id&&it.farmId==cycle.farmId&&it.date>c.date}||s.nativeNurseries.any{it.farmId==cycle.farmId&&it.moves.any{m->m.cycleId==cycle.id&&m.date>c.date}}))return reject("INVALID_DATE")
                s.copy(cycles=s.cycles.map{if(it.id==cycle.id)it.copy(end=c.date,version=cycle.version+1) else it})}
            "event.record"->{val cycle=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId&&it.end==null}?:return reject("INVALID_EVENT")
                if(s.events.any{it.id==c.entityId}||c.expectedVersion!=0||!date(c.date)||c.date<cycle.start||!label(c.name)||c.type !in setOf("observation","input","harvest","expense"))return reject("INVALID_EVENT")
                val units=mapOf("input" to setOf("g","ml","piece"),"harvest" to setOf("g"),"expense" to setOf("XAF"))
                if(c.type!="observation"&&((c.quantity?:0) !in 1..9007199254740991L||c.unit !in units.getValue(c.type)))return reject("INVALID_QUANTITY")
                s.copy(events=s.events+FarmEvent(c.entityId,c.farmId,cycle.id,c.type,c.date,c.name.trim(),if(c.type=="observation")null else c.quantity,if(c.type=="observation")null else c.unit))}
            else->return reject("UNKNOWN_KIND")
        }
        return FarmResult(n.copy(outbox=n.outbox+c))
    }
}
