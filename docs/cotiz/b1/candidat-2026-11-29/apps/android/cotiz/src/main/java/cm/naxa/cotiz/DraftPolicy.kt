package cm.naxa.cotiz
/** Pure COTIZ B1 invariant, shared by enqueue and replay; no remote final actions offline. */
internal object DraftPolicy {
 private val scope=Regex("[A-Za-z0-9_-]{1,100}")
 fun accepts(member:String,device:String,group:String?,action:String,payloadGroup:String?,version:Int?,dossierObject:Boolean):Boolean {
  if(!scope.matches(member)||!scope.matches(device))return false
  return when(action){
   "group_draft"->group==null&&payloadGroup==null
   "group_edit"->group!=null&&group!="new"&&scope.matches(group)&&payloadGroup==group&&version!=null&&version>=1&&dossierObject
   else->false
  }
 }
}
