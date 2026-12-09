package cm.naxa.duo.offline
// Native lifecycle bridge. The host supplies live authorization and authenticated transport.
class CommandOutboxV2Sync(private val queue:CommandOutboxV2,private val scope:OutboxScope,
 private val authorized:(CommandV2)->Boolean,private val send:suspend (CommandV2)->CommandV2Receipt?){
 suspend fun syncPending():Int {
  var updated=0
  for(row in queue.list()){
   if(row.state !in setOf("pending","retry"))continue
   val command=CommandV2(scope,row.commandId,row.action,row.aggregateId,row.expectedVersion)
   if(!authorized(command))continue
   val receipt=try{send(command)}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){null}
   if(!authorized(command))continue
   if(queue.applyReceipt(command,receipt,row.revision))updated++
  }
  return updated
 }
}
