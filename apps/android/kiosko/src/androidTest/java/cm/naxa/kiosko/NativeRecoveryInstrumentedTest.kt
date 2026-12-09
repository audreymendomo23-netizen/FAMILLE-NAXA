package cm.naxa.kiosko
import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.security.KeyStore
import java.security.MessageDigest
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class NativeRecoveryInstrumentedTest {
 private fun id()=UUID.randomUUID().toString()
 private fun scope()=TreasuryScope(id(),id(),id(),id())
 private fun deleteKey(s:TreasuryScope,stamp:String){
  val hash=MessageDigest.getInstance("SHA-256").digest(TreasuryEncryption.scopeKey(s,stamp).toByteArray(Charsets.UTF_8)).joinToString(""){"%02x".format(it.toInt() and 255)}
  KeyStore.getInstance("AndroidKeyStore").apply{load(null);deleteEntry("kiosko.treasury.v1."+hash)}
 }
 @Test fun treasuryDiskReopenAndExactReceipt()=runBlocking{
  val ctx=InstrumentationRegistry.getInstrumentation().targetContext
  val s=scope();val stamp=NativeRecoveryPolicy.stamp(s);val name="recipe-"+id();val c=TreasuryCommand(id(),"deposit","OM",500,2)
  fun db()=Room.databaseBuilder(ctx,SecureTreasuryDb::class.java,name).build()
  try{
   val first=db();try{val key=TreasuryKeyStore.key(s,stamp);assertNull(key.encoded);first.queue().insert(TreasuryEncryption.seal(s,stamp,c,key))}finally{first.close()}
   val second=db();try{
    val k=TreasuryKeyStore.key(s,stamp);val slot=TreasuryEncryption.scopeKey(s,stamp);val row=second.queue().list(slot).single()
    assertEquals(c,TreasuryEncryption.open(s,stamp,row,k));assertFalse(row.ciphertext.toString(Charsets.UTF_8).contains("deposit"));assertTrue(second.queue().list(TreasuryEncryption.scopeKey(s.copy(userId=id()),stamp)).isEmpty())
    val q=SecureTreasuryQueue(second.queue(),{_,_,_->true},{_,_->k})
    val good=TreasuryReceipt(s.orgId,s.appId,s.siteId,s.userId,c.eventId,c.kind,c.network,c.amount,c.version,c.version+1,"recorded_unverified",50500,49500,50000,true,null,null)
    try{q.replay(s,stamp){_,_->good.copy(actor=id())};fail("wrong actor accepted")}catch(e:IllegalStateException){}
    assertEquals(1,second.queue().list(slot).size)
    assertEquals(listOf(good),q.replay(s,stamp){_,_->good});assertTrue(second.queue().list(slot).isEmpty());assertTrue(q.replay(s,stamp){_,_->error("duplicate send")}.isEmpty())
   }finally{second.close()}
  }finally{ctx.deleteDatabase(name);deleteKey(s,stamp)}
  Unit
 }
 @Test fun businessDiskReopenAndTamper()=runBlocking{
  val ctx=InstrumentationRegistry.getInstrumentation().targetContext
  val s=scope();val stamp=NativeRecoveryPolicy.stamp(s);val name="recipe-"+id()
  val c=NativeBusinessWritePolicy.prepare("create_supplier",id(),mapOf("p_name" to "Synthetic supplier"))
  fun db()=Room.databaseBuilder(ctx,SecureTreasuryDb::class.java,name).build()
  try{
   val first=db();try{first.queue().insert(BusinessEncryption.seal(s,stamp,c,TreasuryKeyStore.key(s,stamp)))}finally{first.close()}
   val second=db();try{
    val slot=BusinessEncryption.slot(s,stamp);val row=second.queue().list(slot).single();val k=TreasuryKeyStore.key(s,stamp)
    assertEquals(c,BusinessEncryption.open(s,stamp,row,k));assertFalse(row.ciphertext.toString(Charsets.UTF_8).contains("Synthetic supplier"))
    assertTrue(second.queue().list(TreasuryEncryption.scopeKey(s,stamp)).isEmpty())
    try{BusinessEncryption.open(s,stamp,row.copy(ciphertext=row.ciphertext.copyOf().apply{this[0]=(this[0].toInt() xor 1).toByte()}),k);fail("tamper accepted")}catch(e:Exception){}
    assertEquals(0,second.queue().remove(slot,id()));assertEquals(1,second.queue().list(slot).size);assertEquals(1,second.queue().remove(slot,c.id))
   }finally{second.close()}
  }finally{ctx.deleteDatabase(name);deleteKey(s,stamp)}
  Unit
 }
}
