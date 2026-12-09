package cm.naxa.kiosko
import androidx.room.withTransaction
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject

// Reuses Room and Keystore; independent namespace and authenticated associated data.
object BusinessEncryption {
 fun slot(s:TreasuryScope,stamp:String)="business:"+TreasuryEncryption.scopeKey(s,stamp)
 private fun aad(slot:String,id:String)="KIOSKO:business:v1:$slot:$id".toByteArray(Charsets.UTF_8)
 fun seal(s:TreasuryScope,stamp:String,c:BusinessWrite,key:SecretKey):SecureTreasuryRow{
  val checked=NativeBusinessWritePolicy.prepare(c.op,c.id,c.fields.mapValues{it.value.toString()});require(checked==c)
  val slot=slot(s,stamp);val payload=JSONObject().put("op",c.op).put("id",c.id).put("fields",JSONObject(c.fields)).toString()
  val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key);cipher.updateAAD(aad(slot,c.id))
  return SecureTreasuryRow(slot,c.id,cipher.iv,cipher.doFinal(payload.toByteArray(Charsets.UTF_8)))
 }
 fun open(s:TreasuryScope,stamp:String,row:SecureTreasuryRow,key:SecretKey):BusinessWrite{
  val slot=slot(s,stamp);require(row.scopeKey==slot&&row.iv.size==12)
  val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,key,GCMParameterSpec(128,row.iv));cipher.updateAAD(aad(slot,row.eventId))
  val j=JSONObject(cipher.doFinal(row.ciphertext).toString(Charsets.UTF_8));val f=j.getJSONObject("fields")
  require(j.getString("id")==row.eventId)
  return NativeBusinessWritePolicy.prepare(j.getString("op"),row.eventId,f.keys().asSequence().associateWith{f.get(it).toString()})
 }
}
class NativeDurableBusiness(private val s:TreasuryScope,private val gateway:NativeTreasuryGateway,private val db:SecureTreasuryDb){
 private val stamp=NativeRecoveryPolicy.stamp(s);private val slot=BusinessEncryption.slot(s,stamp);private val dao=db.queue()
 private suspend fun pending():BusinessWrite?=withContext(Dispatchers.IO){val rows=dao.list(slot);check(rows.size<=1);rows.singleOrNull()?.let{BusinessEncryption.open(s,stamp,it,TreasuryKeyStore.key(s,stamp))}}
 suspend fun restore():BusinessWrite?{gateway.read(s);return pending()}
 suspend fun stage(c:BusinessWrite){gateway.read(s);withContext(Dispatchers.IO){db.withTransaction{check(dao.list(slot).isEmpty());dao.insert(BusinessEncryption.seal(s,stamp,c,TreasuryKeyStore.key(s,stamp)))}}}
 suspend fun send(id:String){gateway.read(s);val c=pending();check(c!=null&&c.id==id);gateway.writeBusiness(s,c);check(dao.remove(slot,id)==1)}
}
