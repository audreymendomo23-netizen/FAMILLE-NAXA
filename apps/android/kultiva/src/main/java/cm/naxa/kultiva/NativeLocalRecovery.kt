package cm.naxa.kultiva
import kotlinx.serialization.Serializable
@Serializable data class NativeLocalBackup(val format:String="agricolte-native-local-backup-v1",val agriculture:FarmState,val remoteConfirmed:Boolean=false)
object NativeLocalRecovery{
 fun verify(state:FarmState):Boolean{
  if(state.schema!=1||state.outbox.size>10000)return false
  return runCatching{
   var replay=FarmState()
   for(c in state.outbox){val r=Agriculture.apply(replay,c);if(r.duplicate||r.state==null)return false;replay=r.state}
   replay==state
  }.getOrDefault(false)
 }
 fun backup(state:FarmState):NativeLocalBackup?=if(verify(state))NativeLocalBackup(agriculture=state)else null
}
