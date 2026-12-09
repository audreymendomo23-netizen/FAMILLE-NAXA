package cm.naxa.loyable

/** Atomic primary route transition; never let an older gesture overwrite a newer click. */
internal data class LivingRootNavigation(val selected:Int=0,val previous:Int=0,val request:Pair<String,Int>?=null,val serial:Int=0,val revision:Long=0){
 fun navigate(target:Int,shortcut:String?=null):LivingRootNavigation{
  require(target in 0..4)
  val nextSerial=if(shortcut==null)serial else serial+1
  return copy(selected=target,previous=if(target==selected)previous else if(target==4)selected.coerceIn(0,3) else 0,request=shortcut?.let{it to nextSerial},serial=nextSerial,revision=revision+1)
 }
 fun clearRequest()=copy(request=null,revision=revision+1)
 fun back(expectedRevision:Long)=if(expectedRevision!=revision)this else copy(selected=previous,previous=0,request=null,revision=revision+1)
}
