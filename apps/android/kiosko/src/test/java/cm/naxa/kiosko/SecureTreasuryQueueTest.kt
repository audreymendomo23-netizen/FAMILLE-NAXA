package cm.naxa.kiosko
import org.junit.Assert.*
import org.junit.Test
import javax.crypto.KeyGenerator
class SecureTreasuryQueueTest {
 private fun u(n:Int)="11111111-1111-4111-8111-"+n.toString().padStart(12,'0')
 @Test fun encryptedScopeAndTamper(){
  val s=TreasuryScope(u(1),u(2),u(3),u(4));val stamp="a".repeat(32);val c=TreasuryCommand(u(5),"deposit","OM",5000,1)
  val key=KeyGenerator.getInstance("AES").apply{init(256)}.generateKey()
  val row=TreasuryEncryption.seal(s,stamp,c,key)
  assertEquals(c,TreasuryEncryption.open(s,stamp,row,key));assertEquals(12,row.iv.size)
  assertFalse(row.ciphertext.toString(Charsets.UTF_8).contains("deposit"))
  for(bad in listOf(row.copy(eventId=u(9)),row.copy(ciphertext=row.ciphertext.copyOf().apply{this[0]=(this[0].toInt() xor 1).toByte()}))){
   try{TreasuryEncryption.open(s,stamp,bad,key);fail("tamper accepted")}catch(e:Exception){}
  }
  try{TreasuryEncryption.open(s.copy(siteId=u(9)),stamp,row,key);fail("foreign scope accepted")}catch(e:Exception){}
 }
 @Test fun closeReasonSurvivesEncryption(){val s=TreasuryScope(u(1),u(2),u(3),u(4));val c=TreasuryCommand(u(5),"close",null,54900,1,"investigation_pending");val key=KeyGenerator.getInstance("AES").apply{init(256)}.generateKey();val stamp="a".repeat(32);assertEquals(c,TreasuryEncryption.open(s,stamp,TreasuryEncryption.seal(s,stamp,c,key),key))}
}
