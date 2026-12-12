package cm.naxa.loyable

/** Screen identity and presentation eligibility; existing server permission checks remain authoritative. */
internal enum class LivingDirectDestination(val id:String,private val ownerOnly:Boolean,private val titles:List<String>){
 NOTIFICATIONS("notifications",false,listOf("Notifications","Notifications","Tintine","الإشعارات")),
 ARCHIVE("archive",false,listOf("Archives documentaires","Document archive","Fiilde","أرشيف المستندات")),
 SUPPORT("support",false,listOf("Assistance","Support","Ballal","الدعم")),
 EXPLORE("explore",false,listOf("Explorer les biens","Explore properties","Yiylo cuudi","استكشاف العقارات")),
 FAQ("faq",false,listOf("FAQ","FAQ","Naamne","الأسئلة الشائعة")),
 BACKUP("backup",true,listOf("Sauvegarde","Backup","Danndugol","النسخ الاحتياطي")),
 SECURITY("security",true,listOf("Vidéosurveillance","Video security","Kisal kamera","المراقبة بالفيديو")),
 SUBSCRIPTION("subscription",true,listOf("Mon abonnement","Subscription","Abonnema","الاشتراك")),
 COLLABORATORS("collaborators",true,listOf("Collaborateurs","Collaborators","Gollodiiɓe","المتعاونون"));
 fun allowed(role:String)=role=="owner"||(role=="tenant"&&!ownerOnly)
 fun title(locale:String)=titles[when(locale){"en"->1;"ff-CM"->2;"ar"->3;else->0}]
 companion object{
  fun available(role:String)=values().filter{it.allowed(role)}
  fun contextual(role:String,root:LivingRootDestination):List<LivingDirectDestination>{
   val candidates=when(root){
    LivingRootDestination.HOME->listOf(EXPLORE,FAQ,SUPPORT)
    LivingRootDestination.PROPERTY->listOf(ARCHIVE)
    LivingRootDestination.FINANCE->listOf(ARCHIVE,SUBSCRIPTION)
    LivingRootDestination.SERVICES->listOf(SUPPORT,SECURITY)
    LivingRootDestination.ACCOUNT->listOf(FAQ,BACKUP,SUBSCRIPTION,COLLABORATORS)
   }
   return candidates.filter{it.allowed(role)}
  }
 }
}
