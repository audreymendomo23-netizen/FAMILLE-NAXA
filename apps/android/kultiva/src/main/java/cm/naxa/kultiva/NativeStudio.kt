package cm.naxa.kultiva

import kotlinx.serialization.Serializable
import java.math.BigInteger

@Serializable data class NativeTrial(val id:String,val farmId:String,val title:String,val seeds:Long,val germinated:Long,val rateBp:Int)
@Serializable data class NativeCoach(val id:String,val goal:String,val budgetXaf:Long,val stage:Int=0,val version:Int=1,val evidence:List<String> = emptyList())
@Serializable data class NativeWater(val id:String,val farmId:String,val cycleId:String,val date:String,val ml:Long,val reference:String)
@Serializable data class NativeCare(val id:String,val farmId:String,val cycleId:String,val subject:String,val symptoms:String,val severity:Int,val date:String,val diagnosis:String?=null,val spread:String="unknown",val onset:String="unknown",val waterChange:String="unknown")
@Serializable data class NativeQuizAttempt(val id:String,val topic:String,val answer:Int,val correct:Boolean,val date:String,val credential:Boolean=false)
@Serializable data class NativeNurseryMove(val date:String,val count:Long,val reason:String,val reference:String,val cycleId:String?=null)
@Serializable data class NativeNursery(val id:String,val farmId:String,val crop:String,val seedLot:String,val date:String,val initial:Long,val remaining:Long,val version:Int=1,val moves:List<NativeNurseryMove> = emptyList())
object NativeStudio{
    fun carePriority(severity:Int,spread:String):String=if(severity>=4||spread=="widespread")"prompt_review" else "observe"
    fun validCareContext(spread:String,onset:String,waterChange:String):Boolean=spread in setOf("unknown","one","several","widespread")&&onset in setOf("unknown","recent","ongoing")&&waterChange in setOf("unknown","yes","no")
    val stages=listOf("Orientation","Marché","Terrain et vérifications","Sol et eau","Choix de filière","Budget","Préparation","Installation","Suivi","Récolte","Commercialisation","Bilan")
    fun rateBp(seeds:Long,germinated:Long):Int?{
        if(seeds<=0||germinated<0||germinated>seeds)return null
        return BigInteger.valueOf(germinated).multiply(BigInteger.valueOf(10000)).divide(BigInteger.valueOf(seeds)).toInt()
    }
    // Entry only from Agriculture.apply, which validates identifiers and idempotence.
    fun apply(s:FarmState,c:FarmCommand):FarmResult{
        fun reject()=FarmResult(null,"INVALID_NATIVE_STUDIO")
        fun label(v:String)=v.trim().isNotEmpty()&&v.trim().length<=120
        val next=when(c.kind){
            "native.nursery"->{
                if(c.expectedVersion!=0||s.farms.none{it.id==c.farmId}||s.nativeNurseries.any{it.id==c.entityId}||!label(c.crop)||!label(c.reference)||!Agriculture.date(c.date)||c.studioValue !in 1..9007199254740991L)return reject()
                s.copy(nativeNurseries=s.nativeNurseries+NativeNursery(c.entityId,c.farmId,c.crop.trim(),c.reference.trim(),c.date,c.studioValue,c.studioValue))
            }
            "native.nursery.loss","native.nursery.move"->{
                val x=s.nativeNurseries.find{it.id==c.entityId&&it.farmId==c.farmId}?:return reject()
                if(x.version!=c.expectedVersion||x.version==Int.MAX_VALUE||c.studioValue !in 1..x.remaining||!Agriculture.date(c.date)||c.date<x.date||x.moves.any{it.date>c.date}||!label(c.reference))return reject()
                val move=c.kind=="native.nursery.move"
                val cy=if(move)s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId&&it.end==null&&it.crop.trim().equals(x.crop,ignoreCase=true)&&it.start<=c.date}?:return reject() else null
                if(!move&&c.type !in setOf("mortality","damage","other"))return reject()
                s.copy(nativeNurseries=s.nativeNurseries.map{if(it.id==x.id&&it.farmId==x.farmId)it.copy(remaining=x.remaining-c.studioValue,version=x.version+1,moves=x.moves+NativeNurseryMove(c.date,c.studioValue,if(move)"transfer" else c.type,c.reference.trim(),cy?.id))else it})
            }
            "native.quiz"->{
                val correct=NativeAcademy.grade(c.name,c.studioValue)?:return reject()
                if(c.farmId!="personal"||c.expectedVersion!=0||!Agriculture.date(c.date)||s.academyAttempts.any{it.id==c.entityId})return reject()
                s.copy(academyAttempts=s.academyAttempts+NativeQuizAttempt(c.entityId,c.name,c.studioValue.toInt(),correct,c.date))
            }
            "native.germination"->{
                val rate=rateBp(c.studioValue,c.studioSecond)?:return reject()
                if(c.expectedVersion!=0||!label(c.name)||s.farms.none{it.id==c.farmId}||s.nativeTrials.any{it.id==c.entityId})return reject()
                s.copy(nativeTrials=s.nativeTrials+NativeTrial(c.entityId,c.farmId,c.name.trim(),c.studioValue,c.studioSecond,rate))
            }
            "native.irrigation"->{
                val cycle=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId&&it.end==null}?:return reject()
                if(!Agriculture.date(c.date)||c.date<cycle.start||c.expectedVersion!=0||c.studioValue !in 1..9007199254740991L||!label(c.reference)||s.nativeWater.any{it.id==c.entityId})return reject()
                s.copy(nativeWater=s.nativeWater+NativeWater(c.entityId,c.farmId,cycle.id,c.date,c.studioValue,c.reference.trim()))
            }
            "native.care"->{
                val cycle=s.cycles.find{it.id==c.cycleId&&it.farmId==c.farmId&&it.end==null}?:return reject()
                if(c.expectedVersion!=0||!label(c.name)||!label(c.reference)||c.studioValue !in 0..5L||!validCareContext(c.careSpread,c.careOnset,c.careWaterChange)||!Agriculture.date(c.date)||c.date<cycle.start||s.nativeCare.any{it.id==c.entityId})return reject()
                s.copy(nativeCare=s.nativeCare+NativeCare(c.entityId,c.farmId,cycle.id,c.name.trim(),c.reference.trim(),c.studioValue.toInt(),c.date,spread=c.careSpread,onset=c.careOnset,waterChange=c.careWaterChange))
            }
            "native.coach.create"->{
                if(c.farmId!="personal"||c.expectedVersion!=0||!label(c.name)||c.studioValue<0||s.nativeCoaches.any{it.id==c.entityId})return reject()
                s.copy(nativeCoaches=s.nativeCoaches+NativeCoach(c.entityId,c.name.trim(),c.studioValue))
            }
            "native.coach.advance"->{
                val x=s.nativeCoaches.find{it.id==c.entityId}?:return reject()
                if(c.farmId!="personal"||x.version!=c.expectedVersion||x.stage>=stages.size||!label(c.reference)||x.stage==2&&c.type!="land_checked")return reject()
                s.copy(nativeCoaches=s.nativeCoaches.map{if(it.id==x.id)it.copy(stage=x.stage+1,version=x.version+1,evidence=x.evidence+c.reference.trim())else it})
            }
            else->return reject()
        }
        return FarmResult(next.copy(outbox=next.outbox+c))
    }
}
