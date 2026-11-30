package cm.naxa.loyable
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.runner.RunWith
import org.junit.Test
import org.junit.Assert.*
import org.json.JSONObject
import org.json.JSONArray
import java.net.URL
import java.net.HttpURLConnection
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.net.URLDecoder

@RunWith(AndroidJUnit4::class)
class OwnerDriveInstrumentedTest {
    internal class Wire(url:URL,private val status:Int,private val answer:ByteArray):HttpURLConnection(url){
        val sent=ByteArrayOutputStream()
        var auth:String?=null
        var mime:String?=null
        var closed=false
        override fun connect(){}
        override fun usingProxy()=false
        override fun disconnect(){closed=true}
        override fun getResponseCode()=status
        override fun getInputStream()=ByteArrayInputStream(answer)
        override fun getOutputStream()=sent
        override fun setRequestProperty(key:String,value:String){if(key=="Authorization")auth=value;if(key=="Content-Type")mime=value}
    }
    internal class Fixture(vararg answers:Pair<Int,ByteArray>){
        val queue=java.util.ArrayDeque(answers.toList())
        val calls=mutableListOf<Wire>()
        val client=OwnerDriveClient{url->val a=queue.removeFirst();Wire(url,a.first,a.second).also{calls.add(it)}}
    }
    private fun ok(s:String)=200 to s.toByteArray()
    private fun failWith(block:()->Unit){try{block();fail("Unexpected acceptance")}catch(_:IllegalArgumentException){}catch(_:IllegalStateException){}catch(_:org.json.JSONException){}}
    private val folder="""{"files":[{"id":"folder_1"}]}"""
    private val empty="""{"files":[]}"""
    private val one="""{"files":[{"id":"file_1","name":"LOYABLE-test.lybackup","size":"20","createdTime":"2026-11-30"}]}"""
    private fun archive():JSONObject{
        val rows=JSONObject();listOf("units","buildings","leases","dues","payments","charges","deposits","receipts","discharges","advance_allocations","advances").forEach{rows.put(it,JSONArray())}
        return JSONObject().put("format",1).put("coverage","core_ledger_only").put("organization","00000000-0000-0000-0000-000000000001").put("digest","a".repeat(64)).put("created_at","2026-11-30").put("records",rows)
    }
    @Test fun emptyAndPaginatedList(){
        val a=Fixture(ok(empty));assertTrue(a.client.list("fixture-token").isEmpty());assertEquals(1,a.calls.size)
        val f=Fixture(ok(folder),ok("""{"files":[{"id":"file_1","name":"first","size":"20"}],"nextPageToken":"page 2"}"""),ok("""{"files":[{"id":"file_2","name":"second","size":"21"}]}"""))
        assertEquals(listOf("file_1","file_2"),f.client.list("fixture-token").map{it.id})
        assertTrue(URLDecoder.decode(f.calls.last().getURL().query,"UTF-8").contains("pageToken=page 2"))
        assertTrue(f.calls.all{it.auth=="Bearer fixture-token"&&it.closed&&!it.instanceFollowRedirects})
    }
    @Test fun folderCreationAndEncryptedUpload(){
        val p="fixture-password-2026";val raw=OwnerArchive.seal(archive(),p)
        val f=Fixture(ok(empty),ok("""{"id":"folder_1"}"""),ok("""{"id":"file_1","name":"saved.lybackup"}"""))
        assertEquals("saved.lybackup",f.client.put("fixture-token",raw))
        assertEquals("POST",f.calls[1].requestMethod);assertTrue(f.calls[1].sent.toString("UTF-8").contains("backup-folder-v1"))
        val body=f.calls[2].sent.toString("UTF-8");assertTrue(body.contains("encrypted-archive-v1"));assertTrue(body.contains(raw.toString(Charsets.UTF_8)));assertFalse(body.contains("core_ledger_only"))
        assertTrue(f.calls[2].mime!!.startsWith("multipart/related"))
        assertEquals(archive().getString("digest"),OwnerArchive.open(raw,p).getString("digest"))
    }
    @Test fun plaintextAndMalformedArchivesRejectedBeforeNetwork(){
        val f=Fixture();failWith{f.client.put("fixture-token",archive().toString().toByteArray())};assertTrue(f.calls.isEmpty())
    }
    @Test fun onlyListedFileAndSizeCanDownload(){
        val f=Fixture(ok(folder),ok(one),ok("encrypted-content"))
        assertEquals("encrypted-content",f.client.get("fixture-token","file_1").toString(Charsets.UTF_8))
        assertTrue(f.calls.last().getURL().path.endsWith("/file_1"))
        val denied=Fixture(ok(folder),ok(one));failWith{denied.client.get("fixture-token","foreign")};assertEquals(2,denied.calls.size)
        val big=Fixture(ok(folder),ok(one.replace("20","15000001")));failWith{big.client.get("fixture-token","file_1")};assertEquals(2,big.calls.size)
    }
    @Test fun repeatedPagesAndDuplicateFoldersFailClosed(){
        val pages="""{"files":[],"nextPageToken":"same"}"""
        val f=Fixture(ok(folder),ok(pages),ok(pages));failWith{f.client.list("fixture-token")}
        val d=Fixture(ok("""{"files":[{"id":"f1"},{"id":"f2"}]}"""));failWith{d.client.list("fixture-token")}
    }
    @Test fun unauthorizedAndRedirectDoNotRetryOrLeak(){
        val f=Fixture(401 to byteArrayOf());try{f.client.list("fixture-token");fail("expired accepted")}catch(_:OwnerDriveExpired){}
        assertEquals(1,f.calls.size);assertTrue(f.calls[0].closed)
        val redirect=Fixture(302 to byteArrayOf());failWith{redirect.client.list("fixture-token")};assertFalse(redirect.calls[0].instanceFollowRedirects)
    }
    @Test fun revokeOnlyReportsSuccessOnConfirmedResponse(){
        val f=Fixture(ok(""));f.client.revoke("fixture-token");assertEquals("POST",f.calls[0].requestMethod);assertEquals("token=fixture-token",f.calls[0].sent.toString("UTF-8"))
        val denied=Fixture(403 to byteArrayOf());failWith{denied.client.revoke("fixture-token")}
    }
    @Test fun wrongPhraseAndTamperFail(){
        val raw=OwnerArchive.seal(archive(),"fixture-password-2026")
        try{OwnerArchive.open(raw,"different-password");fail("wrong phrase accepted")}catch(_:javax.crypto.AEADBadTagException){}
        val a=JSONObject(raw.toString(Charsets.UTF_8));val c=android.util.Base64.decode(a.getString("ciphertext"),android.util.Base64.DEFAULT);c[0]=(c[0].toInt() xor 1).toByte();a.put("ciphertext",android.util.Base64.encodeToString(c,android.util.Base64.NO_WRAP))
        try{OwnerArchive.open(a.toString().toByteArray(),"fixture-password-2026");fail("tamper accepted")}catch(_:javax.crypto.AEADBadTagException){}
    }
}
