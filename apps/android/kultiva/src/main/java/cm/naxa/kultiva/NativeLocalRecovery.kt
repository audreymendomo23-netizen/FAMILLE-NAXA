package cm.naxa.kultiva

import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.nio.ByteBuffer
import java.nio.charset.CodingErrorAction

@Serializable data class NativeLocalBackup(val format:String="agricolte-native-local-backup-v1",val agriculture:FarmState,val remoteConfirmed:Boolean=false)
object NativeLocalRecovery {
 const val MAX_BYTES=8_500_000
 private val codec=Json { encodeDefaults=true; ignoreUnknownKeys=false }
 fun verify(state:FarmState):Boolean{
  if(state.schema!=1||state.outbox.size>10000)return false
  return runCatching{
   var replay=FarmState()
   for(c in state.outbox){val r=Agriculture.apply(replay,c);if(r.duplicate||r.state==null)return false;replay=r.state}
   replay==state
  }.getOrDefault(false)
 }
 fun backup(state:FarmState):NativeLocalBackup?=if(verify(state))NativeLocalBackup(agriculture=state)else null
 fun encode(state:FarmState):ByteArray?=runCatching {
  val value=backup(state)?:return null
  codec.encodeToString(value).toByteArray(Charsets.UTF_8).takeIf{it.size<=MAX_BYTES}
 }.getOrNull()
 fun decode(bytes:ByteArray):NativeLocalBackup?=runCatching {
  if(bytes.isEmpty()||bytes.size>MAX_BYTES)return null
  val raw=Charsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(bytes)).toString()
  val obj=codec.parseToJsonElement(raw) as? JsonObject?:return null
  if(obj.keys!=setOf("format","agriculture","remoteConfirmed"))return null
  val value=codec.decodeFromString<NativeLocalBackup>(raw)
  value.takeIf{it.format=="agricolte-native-local-backup-v1"&&!it.remoteConfirmed&&verify(it.agriculture)}
 }.getOrNull()
 // Do not trust document provider length metadata. Bound bytes before parsing.
 fun readBounded(input:InputStream):ByteArray? {
  val out=ByteArrayOutputStream()
  val chunk=ByteArray(8192)
  while(true){
   val n=input.read(chunk)
   if(n<0)break
   if(n==0)continue
   if(out.size()>MAX_BYTES-n)return null
   out.write(chunk,0,n)
  }
  return out.toByteArray()
 }
}
