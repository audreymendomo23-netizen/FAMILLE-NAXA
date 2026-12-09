package cm.naxa.duo.offline
fun main(){
    fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
    val s=OutboxScope("naxa-hotel",id(1),id(2),id(3),id(4))
    val c=CommandV2(s,id(5),"room.transition",id(6),1)
    val ack=CommandV2Receipt(c,"committed",2)
    check(CommandOutboxV2Policy.next(c,ack)=="acknowledged")
    check(CommandOutboxV2Policy.next(c,ack.copy(version=3))=="retry")
    check(CommandOutboxV2Policy.next(c,ack.copy(command=c.copy(scope=s.copy(deviceId=id(9)))))=="retry")
    check(CommandOutboxV2Policy.next(c,ack.copy(command=c.copy(aggregateId=id(9))))=="retry")
    check(CommandOutboxV2Policy.next(c,ack.copy(status="conflict"))=="conflict")
    check(CommandOutboxV2Policy.next(c,ack.copy(status="rejected"))=="review_required")
    check(!CommandOutboxV2Policy.allowed("campus237","room.transition"))
    println("7/7 checks passed")
}
