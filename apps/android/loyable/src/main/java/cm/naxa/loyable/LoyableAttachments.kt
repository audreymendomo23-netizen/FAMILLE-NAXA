package cm.naxa.loyable
import android.content.Intent
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID
@Composable internal fun LoyableAttachments(api:LoyableAuth,s:NativeSession,locale:String,kind:String,objectId:String){
 val context=LocalContext.current;val scope=rememberCoroutineScope();var busy by remember{mutableStateOf(false)};var rows by remember{mutableStateOf(emptyList<JSONObject>())};var error by remember{mutableStateOf(false)}
 suspend fun call(op:String,body:JSONObject)=withContext(Dispatchers.IO){api.transverse(s,op,body.put("kind",kind).put("object_id",objectId))}
 suspend fun load(){val a=call("n6_attachment_list",JSONObject()).getJSONArray("rows");rows=(0 until a.length()).map{a.getJSONObject(it)}}
 fun run(block:suspend ()->Unit){if(busy)return;busy=true;error=false;scope.launch{try{block()}catch(e:CancellationException){throw e}catch(e:Exception){error=true}finally{busy=false}}}
 val pick=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->if(uri!=null)run{
 val body=withContext(Dispatchers.IO){val mime=context.contentResolver.getType(uri)?:throw IllegalArgumentException("mime");require(mime in setOf("image/jpeg","image/png","application/pdf")&&(kind!="listing_photo"||mime!="application/pdf"));val bytes=context.contentResolver.openInputStream(uri)?.use{stream->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(8192);while(true){val n=stream.read(buf);if(n<0)break;require(out.size()+n<=2097152);out.write(buf,0,n)};out.toByteArray()}?:throw IllegalArgumentException("file");JSONObject().put("attachment_id",UUID.randomUUID().toString()).put("mime",mime).put("content",Base64.encodeToString(bytes,Base64.NO_WRAP))}
 call("n6_attachment_put",body);load()
 }}
 LaunchedEffect(kind,objectId){run{load()}}
 TextButton(enabled=!busy,onClick={pick.launch(if(kind=="listing_photo")arrayOf("image/jpeg","image/png") else arrayOf("image/jpeg","image/png","application/pdf"))}){Text(if(locale=="ar")"إضافة مرفق" else if(locale=="en")"Add attachment" else "Ajouter une pièce")}
 rows.forEach{x->Text(x.optString("mime"));if(kind=="listing_photo")TextButton(enabled=!busy,onClick={run{withContext(Dispatchers.IO){api.transverse(s,"n6_photo_publish",JSONObject().put("listing_id",objectId).put("photo_id",x.getString("id")).put("published",true))};load()}}){Text(if(locale=="ar")"نشر" else if(locale=="en")"Publish" else "Publier")}}
 if(error)Text(if(locale=="ar")"العملية غير متاحة" else if(locale=="en")"Operation unavailable" else "Opération indisponible")
}
