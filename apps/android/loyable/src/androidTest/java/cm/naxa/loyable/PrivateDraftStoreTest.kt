package cm.naxa.loyable
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith
import java.util.UUID
@RunWith(AndroidJUnit4::class)
class PrivateDraftStoreTest{
 @Test fun privateAttachmentPersistenceIsolationAndDeletion(){
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  val store=PrivateDraftStore(context)
  val s=NativeSession(UUID.randomUUID().toString(),UUID.randomUUID().toString(),"tenant",Long.MAX_VALUE,"fixture",null,UUID.randomUUID().toString(),false,true,true,true)
  val other=s.copy(member=UUID.randomUUID().toString())
  val ready=s.copy(legalAccepted=false)
  val attachment=DraftAttachment("private-fixture.pdf","application/pdf","%PDF-1.4 synthetic bytes".toByteArray())
  try{
   assertEquals("",store.load(ready).text);store.save(ready,TenantDraft("Private synthetic draft",attachment))
   for(blocked in listOf(ready.copy(mustChange=true),ready.copy(discoveryCompleted=false),ready.copy(tourCompleted=false),ready.copy(expiresAt=0L))){try{store.load(blocked);fail("Invalid session accepted")}catch(_:IllegalArgumentException){}}
   val saved=PrivateDraftStore(context).load(s);assertEquals("Private synthetic draft",saved.text);assertArrayEquals(attachment.bytes,saved.attachment!!.bytes)
   assertEquals("",store.load(other).text);assertNull(store.load(other).attachment)
   try{store.load(s.copy(role="owner"));fail("foreign role")}catch(_:IllegalArgumentException){}
   try{store.save(s,TenantDraft("bad",attachment.copy(type="application/octet-stream")));fail("invalid file")}catch(_:IllegalArgumentException){}
   assertEquals("Private synthetic draft",store.load(s).text)
   store.save(s,TenantDraft("updated"));assertNull(store.load(s).attachment)
   store.delete(s);assertEquals("",store.load(s).text);assertNull(store.load(s).attachment)
  }finally{store.delete(s);store.delete(other)}
 }
}
