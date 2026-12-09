package cm.naxa.kultiva
import java.text.Normalizer
import java.util.Locale
data class LocalJobMatch(val id:String,val title:String,val location:String,val remaining:Long,val reasons:List<String>)
data class LocalJobMatches(val status:String,val rows:List<LocalJobMatch>,val externalAction:Boolean=false)
object NativeJobMatching{
 private fun label(x:String)=x.trim().length in 1..120
 private fun key(x:String)=Normalizer.normalize(x.trim(),Normalizer.Form.NFC).lowercase(Locale.ROOT)
 fun search(s:FarmState,farmId:String,skill:String,location:String,available:String,consent:Boolean):LocalJobMatches{
  if(!consent)return LocalJobMatches("consent_required",emptyList())
  if(s.farms.none{it.id==farmId}||!label(skill)||!label(location)||!Agriculture.date(available))return LocalJobMatches("invalid",emptyList())
  val rows=s.nativeJobs.filter{it.farmId==farmId&&!it.closed}.mapNotNull{j->
   val remaining=j.slots-s.nativeApplications.count{it.farmId==farmId&&it.jobId==j.id&&it.status=="shortlisted"}.toLong()
   if(remaining<=0||available>j.start||!key(j.title).contains(key(skill))||key(j.location)!=key(location))null
   else LocalJobMatch(j.id,j.title,j.location,remaining,listOf("Compétence présente dans l’intitulé","Localité identique","Disponibilité avant ou au début","Places non présélectionnées"))
  }.sortedBy{it.id}
  return LocalJobMatches("local_only",rows)
 }
}
