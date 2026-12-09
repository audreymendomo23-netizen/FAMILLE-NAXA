package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeLandDeclaration(val id:String,val farmId:String,val plotId:String,val status:String,val date:String,val reference:String)
@Serializable data class NativeVarietyDeclaration(val id:String,val farmId:String,val cycleId:String,val crop:String,val variety:String,val supplier:String,val seedLot:String,val expiry:String,val date:String,val reference:String)
@Serializable data class NativeRotation(val id:String,val farmId:String,val plotId:String,val previousCycleId:String,val nextCrop:String,val action:String,val date:String,val reference:String)
@Serializable data class NativeCapture(val id:String,val farmId:String,val zone:String,val species:String,val quantityG:Long,val iceG:Long,val date:String,val reference:String,val authorizationVerified:Boolean=false)
@Serializable data class NativeCaptureCold(val id:String,val farmId:String,val captureId:String,val temperatureDeciC:Long,val date:String,val reference:String)
object NativeProduction{
 private const val MAX=9007199254740991L
 private fun label(x:String)=x.trim().length in 1..120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_PRODUCTION_DECLARATION")
  if(c.expectedVersion!=0||s.farms.none{it.id==c.farmId}||!Agriculture.date(c.date)||!label(c.reference))return no()
  val p=s.plots.find{it.id==c.plotId&&it.farmId==c.farmId};val cy=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId}
  fun duplicate(id:String,farmId:String,ref:String)=id==c.entityId||farmId==c.farmId&&ref.equals(c.reference.trim(),ignoreCase=true)
  val next=when(c.kind){
   "production.land"->{if(p==null||c.type !in setOf("owned","rent","partner","search")||c.structure!="confirmed"||s.nativeLandDeclarations.any{duplicate(it.id,it.farmId,it.reference)||it.farmId==c.farmId&&it.plotId==p.id&&it.date>c.date})return no()
    s.copy(nativeLandDeclarations=s.nativeLandDeclarations+NativeLandDeclaration(c.entityId,c.farmId,p.id,c.type,c.date,c.reference.trim()))}
   "production.variety"->{if(cy==null||cy.end!=null||c.date<cy.start||!label(c.name)||!label(c.buyerAlias)||!label(c.lotId)||!Agriculture.date(c.crop)||c.crop<c.date||s.nativeVarieties.any{duplicate(it.id,it.farmId,it.reference)||it.farmId==c.farmId&&it.cycleId==cy.id&&it.seedLot.equals(c.lotId.trim(),ignoreCase=true)})return no()
    s.copy(nativeVarieties=s.nativeVarieties+NativeVarietyDeclaration(c.entityId,c.farmId,cy.id,cy.crop,c.name.trim(),c.buyerAlias.trim(),c.lotId.trim(),c.crop,c.date,c.reference.trim()))}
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
