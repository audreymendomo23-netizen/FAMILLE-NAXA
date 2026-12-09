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
 MAINTENANCE("maintenance",LivingRootDestination.SERVICES,"tenant");
 companion object{
  fun fromId(id:String)=values().singleOrNull{it.id==id}
  fun available(role:String)=values().filter{it.role==role}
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
