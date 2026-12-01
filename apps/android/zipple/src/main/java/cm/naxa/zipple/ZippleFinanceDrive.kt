package cm.naxa.zipple

import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.tasks.Task
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import org.json.JSONObject
import org.json.JSONArray
import java.io.InputStream
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.UUID

// Only an app-scoped, short-lived Google authorization; never a ZIPPLE login.
internal const val zippleFinanceDriveScope="https://www.googleapis.com/auth/drive.file"
internal suspend fun <T> Task<T>.zippleDriveAwait():T = suspendCancellableCoroutine { c ->
    addOnCompleteListener { result ->
        if(c.isActive) {
            if(result.isSuccessful) c.resume(result.result)
            else if(result.isCanceled) c.cancel()
            else c.resumeWithException(result.exception ?: IllegalStateException("Authorization"))
        }
    }
}
internal fun zippleFinanceDriveToken(result:AuthorizationResult):String {
    require(!result.hasResolution() && result.grantedScopes.contains(zippleFinanceDriveScope))
    return requireNotNull(result.accessToken).also { require(it.isNotBlank()&&it.length<=8192&&!it.any{ch->ch.isWhitespace()}) }
}
internal data class ZippleFinanceDriveFile(val id:String,val name:String,val size:Long,val created:String)
internal class ZippleFinanceDriveExpired:IllegalStateException("Google authorization expired")
internal object ZippleFinanceDrive : ZippleFinanceDriveClient()
internal open class ZippleFinanceDriveClient(private val connection:(URL)->HttpURLConnection={it.openConnection() as HttpURLConnection}) {
    private val base="https://www.googleapis.com/drive/v3/files"
    private val upload="https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime"
    private val limit=9000000
    private val folderQuery="trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='zipple_finance' and value='finance-backup-folder-v1' }"
    internal fun safeId(id:String):String { require(id.matches(Regex("[A-Za-z0-9_-]{1,200}")));return id }
    private fun enc(s:String)=URLEncoder.encode(s,"UTF-8")
    internal fun bounded(input:InputStream,max:Int):ByteArray=input.use { stream ->
        require(max>0)
        val out=ByteArrayOutputStream();val buf=ByteArray(8192)
        while(true){val n=stream.read(buf);if(n<0)break;require(out.size()+n<=max);out.write(buf,0,n)}
        out.toByteArray()
    }
    private fun request(token:String,url:String,method:String="GET",type:String?=null,body:ByteArray?=null,max:Int=2*1024*1024):ByteArray {
        require(token.isNotBlank()&&token.length<=8192&&!token.any{it.isWhitespace()})
        val c=connection(URL(url))
        try {
            c.instanceFollowRedirects=false;c.connectTimeout=15000;c.readTimeout=30000;c.requestMethod=method
            c.setRequestProperty("Authorization","Bearer "+token)
            if(body!=null){c.doOutput=true;c.setRequestProperty("Content-Type",requireNotNull(type));c.setFixedLengthStreamingMode(body.size);c.outputStream.use{it.write(body)}}
            val status=c.responseCode
            if(status==401)throw ZippleFinanceDriveExpired()
            require(status in 200..299)
            return bounded(c.inputStream,max)
        }finally{c.disconnect()}
    }
    private fun json(token:String,url:String,method:String="GET",type:String?=null,body:ByteArray?=null)=JSONObject(request(token,url,method,type,body).toString(Charsets.UTF_8))
    private fun query(token:String,q:String):List<JSONObject>{
        var page="";val all=mutableListOf<JSONObject>();val seen=mutableSetOf<String>()
        do {
            val url=base+"?q="+enc(q)+"&fields="+enc("nextPageToken,files(id,name,createdTime,size,mimeType,appProperties)")+"&pageSize=100&spaces=drive&orderBy="+enc("createdTime desc")+(if(page.isEmpty())"" else "&pageToken="+enc(page))
            val j=json(token,url)
            val rows=if(j.has("files")) j.getJSONArray("files") else JSONArray()
            for(i in 0 until rows.length()){all.add(rows.getJSONObject(i));require(all.size<=2000)}
            page=j.optString("nextPageToken","");require(page.isEmpty()||seen.add(page));require(seen.size<=20)
        }while(page.isNotEmpty())
        return all
    }
    private fun folder(token:String,create:Boolean):String?{
        val rows=query(token,folderQuery);require(rows.size<=1)
        if(rows.isNotEmpty())return safeId(rows[0].getString("id"))
        if(!create)return null
        val meta=JSONObject().put("name","ZIPPLE — Sauvegardes").put("mimeType","application/vnd.google-apps.folder").put("appProperties",JSONObject().put("zipple_finance","finance-backup-folder-v1"))
        return safeId(json(token,base+"?fields=id","POST","application/json",meta.toString().toByteArray()).getString("id"))
    }
    fun list(token:String):List<ZippleFinanceDriveFile>{
        val parent=folder(token,false)?:return emptyList()
        return query(token,"trashed = false and '"+safeId(parent)+"' in parents and appProperties has { key='zipple_finance' and value='finance-encrypted-archive-v1' }").map {
            ZippleFinanceDriveFile(safeId(it.getString("id")),it.getString("name"),it.optLong("size",-1),it.optString("createdTime"))
        }
    }
    fun put(token:String,archive:ByteArray):String {
        require(archive.size in 1..limit)
        val a=JSONObject(archive.toString(Charsets.UTF_8));require(a.keys().asSequence().toSet()==setOf("format","kdf","iterations","salt","iv","ciphertext"));require(a.getString("format")=="ZIPPLE-FINANCE-DOCUMENTS-1"&&a.getString("ciphertext").isNotBlank()&&a.getString("kdf")=="PBKDF2-SHA256"&&a.getInt("iterations")==600000&&android.util.Base64.decode(a.getString("salt"),android.util.Base64.DEFAULT).size==16&&android.util.Base64.decode(a.getString("iv"),android.util.Base64.DEFAULT).size==12&&android.util.Base64.decode(a.getString("ciphertext"),android.util.Base64.DEFAULT).size>=16)
        val parent=requireNotNull(folder(token,true));val boundary="zipple_finance_"+UUID.randomUUID()
        val name="ZIPPLE-"+java.time.Instant.now().toString().replace(':','-').replace('.','-')+".zipple.json"
        val meta=JSONObject().put("name",name).put("parents",org.json.JSONArray().put(parent)).put("mimeType","application/json").put("appProperties",JSONObject().put("zipple_finance","finance-encrypted-archive-v1"))
        val out=ByteArrayOutputStream()
        out.write(("--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+meta+"\r\n--"+boundary+"\r\nContent-Type: application/json\r\n\r\n").toByteArray())
        out.write(archive);out.write(("\r\n--"+boundary+"--\r\n").toByteArray())
        val j=json(token,upload,"POST","multipart/related; boundary="+boundary,out.toByteArray())
        safeId(j.getString("id"));return j.optString("name",name)
    }
    fun get(token:String,id:String):ByteArray{
        val f=list(token).singleOrNull{it.id==safeId(id)}?:error("Archive")
        require(f.size in 1..limit.toLong())
        return request(token,base+"/"+safeId(id)+"?alt=media",max=f.size.toInt()).also{require(it.size.toLong()==f.size)}
    }
    // Token revocation does not require expanding scopes to obtain a Google account identity.
    fun revoke(token:String){
        require(token.isNotBlank())
        val c=connection(URL("https://oauth2.googleapis.com/revoke"))
        try{
            c.instanceFollowRedirects=false;c.connectTimeout=15000;c.readTimeout=15000;c.requestMethod="POST";c.doOutput=true
            c.setRequestProperty("Content-Type","application/x-www-form-urlencoded")
            val data=("token="+enc(token)).toByteArray();c.setFixedLengthStreamingMode(data.size);c.outputStream.use{it.write(data)}
            require(c.responseCode==200)
        }finally{c.disconnect()}
    }
}
