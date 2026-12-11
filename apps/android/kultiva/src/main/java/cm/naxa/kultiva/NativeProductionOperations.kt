package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeTrackCheck(val key:String,val ids:List<String>,val latestDate:String)
data class NativeProductionDossier(val track:String,val targetId:String,val name:String,val start:String,val checks:List<NativeTrackCheck>)
@Serializable data class NativeProductionReview(val id:String,val farmId:String,val date:String,val reference:String,val track:String,val targetId:String,val checks:List<NativeTrackCheck>,val decision:String,val note:String,val qualified:Boolean=false)
@Serializable data class NativeLandLead(val id:String,val farmId:String,val date:String,val reference:String,val listingId:String,val city:String,val intent:String,val url:String,val verified:Boolean=false)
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
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_PRODUCTION_REVIEW")
  if(c.expectedVersion!=0||s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference)||c.structure!="confirmed")return no()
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
