package cm.naxa.zipple

import java.time.Instant
import java.time.ZoneId
import java.util.UUID

// Manual ALPHA only. No payment SDK, USSD call, network, PIN, or real receipt.
internal class ZippleDemoBilling {
 enum class Status { QUOTED, PENDING, MATCHED, CONFIRMED, FAILED, CANCELLED }
 enum class Access { NONE, ACTIVE, GRACE, EXPIRED }
 data class Intent(val id:String,val plan:String,val period:String,val provider:String,val amount:Long,val created:Instant,val status:Status=Status.QUOTED,val matched:Instant?=null)
 data class Subscription(val plan:String,val period:String,val paidAt:Instant,val ends:Instant,val receipt:String)
 private val zone=ZoneId.of("Africa/Douala")
 var now:Instant=Instant.now(); private set
 var intent:Intent?=null; private set
 var subscription:Subscription?=null; private set
 var history:List<Intent> = emptyList(); private set
 fun access():Access=subscription?.let{when{
  now.isBefore(it.ends)->Access.ACTIVE
  now.isBefore(it.ends.plusSeconds(72*3600L))->Access.GRACE
  else->Access.EXPIRED
 }}?:Access.NONE
 fun amount(plan:String,period:String):Long=ZippleDemoPrices.amount(plan,period)
 fun quote(plan:String,period:String,provider:String){
  require(provider in setOf("orange_money","mtn_momo"))
  require(intent?.status !in setOf(Status.PENDING,Status.MATCHED,Status.QUOTED))
  intent=Intent(UUID.randomUUID().toString(),plan,period,provider,amount(plan,period),now)
 }
 fun launch(){val i=requireNotNull(intent);require(i.status==Status.QUOTED);intent=i.copy(status=Status.PENDING)}
 fun reconcile(outcome:String){
  val i=requireNotNull(intent);require(i.status==Status.PENDING)
  when(outcome){
   "pending"->return
   "success"->intent=i.copy(status=Status.MATCHED,matched=now)
   "failed"->finish(i.copy(status=Status.FAILED))
   "cancelled"->finish(i.copy(status=Status.CANCELLED))
   else->error("invalid outcome")
  }
 }
 fun cancel(){val i=requireNotNull(intent);require(i.status in setOf(Status.QUOTED,Status.PENDING));finish(i.copy(status=Status.CANCELLED))}
 fun confirm(){
  val i=requireNotNull(intent);require(i.status==Status.MATCHED&&i.matched!=null)
  require(i.amount==amount(i.plan,i.period))
  val previous=subscription
  // Extend from the current paid expiry if still active, otherwise from the simulated payment time.
  val start=previous?.ends?.takeIf{it.isAfter(now)}?:now
  val end=start.atZone(zone).plusMonths(if(i.period=="annual")12 else 1).toInstant()
  subscription=Subscription(i.plan,i.period,now,end,"DEMO-"+i.id.take(8))
  finish(i.copy(status=Status.CONFIRMED))
 }
 private fun finish(i:Intent){intent=i;history=history+i}
 fun advanceToGrace(){val s=requireNotNull(subscription);require(access()==Access.ACTIVE);now=s.ends.plusSeconds(1)}
 fun advanceToExpired(){val s=requireNotNull(subscription);require(access()==Access.GRACE);now=s.ends.plusSeconds(72*3600L)}
 companion object { val shared=ZippleDemoBilling() }
}
