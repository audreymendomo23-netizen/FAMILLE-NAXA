package cm.naxa.duo.offline

// Reference-only queue contract. Receipts must come from authenticated transport.
data class CommandV2(val scope:OutboxScope,val commandId:String,val action:String,val aggregateId:String,val expectedVersion:Long){
    init { require(listOf(commandId,aggregateId).all(ScopedOutboxPolicy::canonicalId)); require(expectedVersion in 0..9007199254740990L); require(CommandOutboxV2Policy.allowed(scope.appId,action)) }
}
data class CommandV2Receipt(val command:CommandV2,val status:String,val version:Long?=null)
object CommandOutboxV2Policy {
    fun allowed(app:String,action:String):Boolean=when(app){
        "naxa-hotel" -> action in setOf("linen.transfer","room.transition")
        "campus237" -> action in setOf("teacher.transition","library.return")
        else -> false
    }
    fun next(command:CommandV2,receipt:CommandV2Receipt?):String=when {
        receipt==null || receipt.command!=command -> "retry"
        receipt.status=="committed" && receipt.version==command.expectedVersion+1 -> "acknowledged"
        receipt.status=="conflict" -> "conflict"
        receipt.status=="rejected" -> "review_required"
        else -> "retry"
    }
}
