package cm.naxa.bootik

import kotlinx.coroutines.CancellationException
import org.json.JSONObject

// Persist before sending. The scoped outbox can replay the identical server id.
internal object BootikCashRecovery {
 suspend fun submit(dao:BootikScopedDao,session:BootikSession,site:String,payload:JSONObject,
                    send:suspend (JSONObject)->JSONObject):JSONObject = BootikSync.exclusiveOutbox {
  require(session.permits(site)&&session.scopeStamp.matches(Regex("[0-9a-f]{32}")))
  val action="cash-action"
  val policy=checkNotNull(BootikBusinessDraft.policy(action,payload))
  val draft=JSONObject().put("_bootik_action",action).put("payload",JSONObject(payload.toString())).put("scopeStamp",session.scopeStamp)
  val candidate=BootikScopedEvent(policy.id,session.organization,session.member,site,System.currentTimeMillis(),draft.toString())
  val events=dao.events(session.organization,session.member,site)
  if(events.any{it.eventId!=policy.id&&it.state=="queued"&&JSONObject(it.payload).optString("_bootik_action")==action})
   error("CASH_RECOVERY_PENDING")
  val event=events.firstOrNull{it.eventId==policy.id}?:candidate.also{dao.enqueue(it)}
  require(event.payload==candidate.payload&&event.state in setOf("queued","acknowledged"))
  try{
   require(session.permits(site))
   val reply=send(JSONObject(event.payload).getJSONObject("payload"))
   val state=BootikBusinessDraft.receipt(event,session,site,reply)
   if(event.state=="queued")check(dao.acknowledge(event.eventId,session.organization,session.member,site,state)==1)
   reply.getJSONObject("result")
  }catch(e:CancellationException){throw e}catch(e:Exception){throw IllegalStateException("CASH_RECOVERY_PENDING",e)}
 }
}
