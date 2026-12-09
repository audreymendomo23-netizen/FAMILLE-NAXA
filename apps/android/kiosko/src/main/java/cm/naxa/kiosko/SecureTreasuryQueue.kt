package cm.naxa.kiosko

import androidx.room.*
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

// Separate DB from the historical plaintext prototype. Never migrate or send its old payloads implicitly.
@Entity(tableName="secure_treasury", primaryKeys=["scopeKey","eventId"])
data class SecureTreasuryRow(val scopeKey:String,val eventId:String,val iv:ByteArray,val ciphertext:ByteArray)
@Dao interface SecureTreasuryDao {
 @Insert(onConflict=OnConflictStrategy.ABORT) suspend fun insert(row:SecureTreasuryRow)
 @Query("SELECT * FROM secure_treasury WHERE scopeKey=:scope") suspend fun list(scope:String):List<SecureTreasuryRow>
 @Query("DELETE FROM secure_treasury WHERE scopeKey=:scope AND eventId=:eventId") suspend fun remove(scope:String,eventId:String):Int
}
@Database(entities=[SecureTreasuryRow::class],version=1,exportSchema=false)
abstract class SecureTreasuryDb:RoomDatabase(){abstract fun queue():SecureTreasuryDao}

object TreasuryEncryption {
 private val stamp=Regex("^[0-9a-f]{32}$")
 fun scopeKey(s:TreasuryScope,scopeStamp:String):String{
  require(stamp.matches(scopeStamp)&&TreasuryContract.valid(s,TreasuryCommand(s.userId,"open",null,0,0)))
  return listOf(s.orgId,s.appId,s.siteId,s.userId,scopeStamp).joinToString(":")
 }
 private fun aad(scope:String,event:String)="KIOSKO:treasury:v1:$scope:$event".toByteArray(Charsets.UTF_8)
 fun seal(s:TreasuryScope,scopeStamp:String,c:TreasuryCommand,key:SecretKey):SecureTreasuryRow{
  require(TreasuryContract.valid(s,c));val scope=scopeKey(s,scopeStamp)
  val canonical=(listOf(c.eventId,c.kind,c.network?:"",c.amount.toString(),c.version.toString())+listOfNotNull(c.varianceReason)).joinToString("|")
  val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key);cipher.updateAAD(aad(scope,c.eventId))
  return SecureTreasuryRow(scope,c.eventId,cipher.iv,cipher.doFinal(canonical.toByteArray(Charsets.UTF_8)))
 }
 fun open(s:TreasuryScope,scopeStamp:String,row:SecureTreasuryRow,key:SecretKey):TreasuryCommand{
  val scope=scopeKey(s,scopeStamp);require(scope==row.scopeKey&&row.iv.size==12)
  val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,key,GCMParameterSpec(128,row.iv));cipher.updateAAD(aad(scope,row.eventId))
  val v=cipher.doFinal(row.ciphertext).toString(Charsets.UTF_8).split("|")
  require(v.size==5||v.size==6);val c=TreasuryCommand(v[0],v[1],v[2].ifEmpty{null},v[3].toLong(),v[4].toLong(),v.getOrNull(5))
  require(c.eventId==row.eventId&&TreasuryContract.valid(s,c));return c
 }
}
object TreasuryKeyStore {
 // Key is generated only after a verified scope/lease is supplied by the caller; never exported.
 fun key(scope:TreasuryScope,stamp:String):SecretKey{
  val material=TreasuryEncryption.scopeKey(scope,stamp).toByteArray(Charsets.UTF_8)
  val hash=java.security.MessageDigest.getInstance("SHA-256").digest(material).joinToString(""){"%02x".format(it.toInt() and 255)}
  val alias="kiosko.treasury.v1."+hash
  val store=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
  (store.getKey(alias,null) as? SecretKey)?.let{return it}
  val gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore")
  gen.init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).setRandomizedEncryptionRequired(true).build())
  return gen.generateKey()
 }
}
class SecureTreasuryQueue(private val dao:SecureTreasuryDao,private val lease:suspend (TreasuryScope,String,Boolean)->Boolean,private val key:(TreasuryScope,String)->SecretKey){
 suspend fun enqueue(scope:TreasuryScope,stamp:String,c:TreasuryCommand){
  check(lease(scope,stamp,false)){"LEASE_DENIED"};dao.insert(TreasuryEncryption.seal(scope,stamp,c,key(scope,stamp)))
 }
 suspend fun replay(scope:TreasuryScope,stamp:String,invoke:suspend (TreasuryScope,TreasuryCommand)->TreasuryReceipt):List<TreasuryReceipt>{
  check(lease(scope,stamp,true)){"LEASE_DENIED"}
  val k=key(scope,stamp);val commands=dao.list(TreasuryEncryption.scopeKey(scope,stamp)).map{it to TreasuryEncryption.open(scope,stamp,it,k)}.sortedWith(compareBy({it.second.version},{it.second.eventId}))
  val result=mutableListOf<TreasuryReceipt>()
  for((row,c) in commands){
   check(lease(scope,stamp,true)){"LEASE_DENIED"};val r=invoke(scope,c)
   check(TreasuryContract.accepts(scope,c,r)){"RECEIPT_MISMATCH"}
   dao.remove(row.scopeKey,row.eventId);result.add(r)
  }
  return result
 }
}
