package cm.naxa.loyable

/** Stable route identities. The indices remain a compatibility adapter for existing UI/test tags. */
internal enum class LivingRootDestination(val index:Int){
 HOME(0), PROPERTY(1), FINANCE(2), SERVICES(3), ACCOUNT(4);
 companion object{
  fun fromIndex(index:Int)=values().singleOrNull{it.index==index}
 }
}
internal enum class LivingShortcut(val id:String,val destination:LivingRootDestination,val role:String){
 RECEIPT("receipt",LivingRootDestination.FINANCE,"owner"),
 UNIT("unit",LivingRootDestination.PROPERTY,"owner"),
 EXPENSE("expense",LivingRootDestination.FINANCE,"owner"),
 RENT("rent",LivingRootDestination.FINANCE,"tenant"),
 HOME("home",LivingRootDestination.PROPERTY,"tenant"),
 MAINTENANCE("maintenance",LivingRootDestination.SERVICES,"tenant"),
 DECLARATION("declaration",LivingRootDestination.FINANCE,"tenant");
 fun title(locale:String):String {
  val labels=when(this){
   RECEIPT->listOf("Quittances","Rent receipts","Seedeeji","إيصالات الإيجار")
   UNIT->listOf("Ajouter un bien","Add a property","Ɓeydu suudu","إضافة عقار")
   EXPENSE->listOf("Enregistrer une dépense","Record an expense","Winndu ceede jaltuɗe","تسجيل مصروف")
   DECLARATION->listOf("Déclarer un paiement","Report a payment","Hollit joɓdi","التصريح بالدفع")
   RENT->listOf("Mes loyers","Rent","Njoɓdi","الإيجار")
   HOME->listOf("Mon logement","My home","Suudu am","مسكني")
   MAINTENANCE->listOf("Signalement","Report a problem","Ɗaɓɓitanɗe","الإبلاغ عن مشكلة")
  }
  return labels[when(locale){"en"->1;"ff-CM"->2;"ar"->3;else->0}]
 }
 companion object{
  fun fromId(id:String)=values().singleOrNull{it.id==id}
  fun available(role:String)=values().filter{it.role==role}
  fun contextual(role:String,root:LivingRootDestination)=available(role).filter{root==LivingRootDestination.HOME||it.destination==root}
  fun allowed(id:String,target:Int,role:String)=fromId(id)?.let{it.destination.index==target&&it.role==role}==true
 }
}

/** Single session-local reducer: a route, shortcut, direct stack and revision commit together.
 * A stale gesture cannot replace a newer tap, nor pop a newer direct destination.
 * No credentials, business data or saved-instance-state persistence.
 */
internal data class LivingRootNavigation(
 val root:LivingRootDestination=LivingRootDestination.HOME,
 val origin:LivingRootDestination=LivingRootDestination.HOME,
 val pending:LivingShortcut?=null,
 val serial:Int=0,
 val revision:Long=0,
 val scrollResetSerial:Long=0,
 val directStack:List<LivingDirectDestination> = emptyList()
){
 val selected:Int get()=root.index
 val previous:Int get()=origin.index
 val request:Pair<String,Int>? get()=pending?.let{it.id to serial}
 val history:List<LivingRootDestination> get()=if(root==LivingRootDestination.HOME)listOf(root) else if(origin==LivingRootDestination.HOME)listOf(origin,root) else listOf(LivingRootDestination.HOME,origin,root)
 fun navigate(target:Int,shortcut:String?=null):LivingRootNavigation{
  val next=LivingRootDestination.fromIndex(target)?:return this
  val focus=shortcut?.let{LivingShortcut.fromId(it)}
  if(shortcut!=null&&(focus==null||focus.destination!=next))return this
  return copy(root=next,origin=when{
   next==root->origin
   next==LivingRootDestination.ACCOUNT&&root!=LivingRootDestination.ACCOUNT->root
   else->LivingRootDestination.HOME
  },pending=focus,serial=if(focus==null)serial else serial+1,revision=revision+1,scrollResetSerial=scrollResetSerial+1,directStack=emptyList())
 }
 fun clearRequest()=copy(pending=null,revision=revision+1)
 fun openDirect(destination:LivingDirectDestination,role:String):LivingRootNavigation{
  if(!destination.allowed(role))return this
  val index=directStack.indexOf(destination)
  val next=if(index>=0)directStack.take(index+1) else directStack+destination
  return copy(pending=null,directStack=next,revision=revision+1)
 }
 fun closeDirect(expectedRevision:Long):LivingRootNavigation=
  if(expectedRevision!=revision||directStack.isEmpty())this else copy(directStack=directStack.dropLast(1),revision=revision+1)
 fun back(expectedRevision:Long):LivingRootNavigation=
  if(expectedRevision!=revision||directStack.isNotEmpty()||root==LivingRootDestination.HOME)this
  else copy(root=origin,origin=LivingRootDestination.HOME,pending=null,revision=revision+1)
}
