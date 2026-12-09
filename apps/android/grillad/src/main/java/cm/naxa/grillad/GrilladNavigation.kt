package cm.naxa.grillad

/** Single destination registry. UI visibility is not a substitute for server authorization. */
internal enum class GrilladDestination(val label:String){
 HOME("Accueil"), SALES("Ventes"), CATALOG("Catalogue"), PREPARATION("Préparations"),
 CASH("Caisse"), EXPENSES("Dépenses"), PURCHASES("Achats"), REPORTS("Rapports"),
 FORECAST("Prévisions"), DAILY("Point journalier"), TEAM("Équipe"), NOTICES("Notifications"),
 SECURITY("Vidéosurveillance"), CONNECT("ZIPPLE Connect"), SUBSCRIPTION("Abonnement"),
 PROFILE("Profil"), SUPPORT("Assistance"), SETTINGS("Paramètres"), BACKUP("Sauvegarde"),
 REFERRAL("Parrainage"), ATTENDANCE("Politique de présence"), SITES("Points de vente"),
 HOURS("Horaires de service");
 companion object {fun from(label:String)=entries.firstOrNull{it.label==label}}
}
internal class GrilladNavigationPolicy(role:String?,solo:Boolean=false){
 private val owner=role=="owner"
 private val manager=owner||role=="manager"
 val groups:Map<String,List<String>> = if(manager)linkedMapOf(
  "Accueil" to listOf("Accueil"),"Vente" to listOf("Ventes","Catalogue"),
  "Préparations" to listOf("Préparations"),"Activité" to listOf("Caisse","Dépenses","Achats","Rapports","Prévisions","Point journalier")
 )else linkedMapOf("Accueil" to listOf("Accueil"),"Vente" to listOf("Ventes"),"Préparations" to listOf("Préparations"),"Équipe" to listOf("Équipe"))
 val drawer:List<String> = if(manager)listOf("Équipe","Notifications","Vidéosurveillance","ZIPPLE Connect","Abonnement","Profil","Assistance","Paramètres").filterNot{owner&&solo&&it=="Vidéosurveillance"} else listOf("Notifications","Profil","Assistance","Paramètres")
 val settings:List<String> = if(owner)listOf("Sauvegarde","Parrainage","Politique de présence","Points de vente","Horaires de service").filterNot{solo&&it=="Politique de présence"}else emptyList()
 val allowed:Set<String> = (groups.values.flatten()+drawer+settings).toSet()
 fun permits(page:String)=page in allowed&&GrilladDestination.from(page)!=null
 fun group(page:String)=groups.entries.firstOrNull{page in it.value}?.key
 fun parent(page:String):String = when(page){
  "Sauvegarde","Parrainage","Politique de présence","Points de vente","Horaires de service"->"Paramètres"
  else->group(page)?.let{groups.getValue(it).first()}?.takeUnless{it==page}?:"Accueil"
 }
}
/** Bounded history, no duplicate adjacent route, no stale privileged destination after role changes. */
internal fun grilladNavigate(history:List<String>,target:String,policy:GrilladNavigationPolicy):List<String>{
 val safe=history.filter(policy::permits).ifEmpty{listOf("Accueil")}
 if(!policy.permits(target)||safe.last()==target)return safe
 if(target=="Accueil")return listOf("Accueil")
 return (safe+target).takeLast(24).let{if(it.first()=="Accueil")it else listOf("Accueil")+it.takeLast(23)}
}
internal fun grilladBack(history:List<String>,policy:GrilladNavigationPolicy):List<String>{
 val safe=history.filter(policy::permits).ifEmpty{listOf("Accueil")}
 return if(safe.size>1)safe.dropLast(1) else listOf("Accueil")
}

/** Keep the bottom bar on narrow windows and at large font scales; no device-type guess. */
internal fun grilladUsesRail(widthDp:Float,fontScale:Float):Boolean=widthDp>=600f&&fontScale<=1.3f
