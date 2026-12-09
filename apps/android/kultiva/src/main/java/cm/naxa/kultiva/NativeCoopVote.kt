package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class LocalCoopBallot(val memberId:String,val choice:String,val date:String,val reference:String)
@Serializable data class LocalCoopVote(val id:String,val farmId:String,val groupId:String,val title:String,val date:String,val quorum:Long,val electorate:List<String>,val ballots:List<LocalCoopBallot> = emptyList(),val version:Int=1,val closeDate:String?=null,val closeReference:String?=null)
object NativeCoopVote{
 private fun label(x:String)=x.trim().length in 1..120
 fun apply(s:FarmState,c:FarmCommand):FarmResult{
  fun no()=FarmResult(null,"INVALID_COOP_VOTE")
  if(!Agriculture.date(c.date)||!label(c.reference))return no()
  val votes=s.coopVotes
  val next=when(c.kind){
   "coopvote.create"->{val g=s.nativeGroups.find{it.id==c.plotId&&it.farmId==c.farmId}?:return no()
    val members=s.nativeMembers.filter{it.farmId==c.farmId&&it.groupId==g.id&&it.active}.map{it.id}.sorted()
    if(c.expectedVersion!=0||votes.any{it.id==c.entityId}||!label(c.name)||c.studioValue !in 1..members.size.toLong())return no()
    votes+LocalCoopVote(c.entityId,c.farmId,g.id,c.name.trim(),c.date,c.studioValue,members)}
   "coopvote.cast","coopvote.close"->{val v=votes.find{it.id==c.entityId&&it.farmId==c.farmId}?:return no()
    if(v.closeDate!=null||v.version!=c.expectedVersion||v.version==Int.MAX_VALUE||c.date<v.date||v.ballots.any{it.date>c.date})return no()
    val updated=if(c.kind=="coopvote.cast"){
     if(c.plotId !in v.electorate||s.nativeMembers.none{it.id==c.plotId&&it.farmId==c.farmId&&it.groupId==v.groupId&&it.active}||v.ballots.any{it.memberId==c.plotId}||c.type !in setOf("yes","no","abstain"))return no()
     v.copy(ballots=v.ballots+LocalCoopBallot(c.plotId,c.type,c.date,c.reference.trim()),version=v.version+1)
    }else{
     if(v.ballots.size.toLong()<v.quorum)return no()
     v.copy(closeDate=c.date,closeReference=c.reference.trim(),version=v.version+1)
    };votes.map{if(it.id==v.id)updated else it}}
   else->return no()
  }
  return FarmResult(s.copy(coopVotes=next,outbox=s.outbox+c))
 }
}
