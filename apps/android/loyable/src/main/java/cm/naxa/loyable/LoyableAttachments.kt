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
 val body=withContext(Dispatchers.IO){val mime=context.contentResolver.getType(uri)?:throw IllegalArgumentException("mime");require(mime in setOf("image/jpeg","image/png","application/pdf")&&(kind!="listing_photo"||mime!="application/pdf"));val bytes=context.contentResolver.openInputStream(uri)?.use{stream->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(8192);while(true){val n=stream.read(buf);if(n<0)break;require(out.size()+n<=2097152);out.write(buf,0,n)};out.toByteArray()}?:throw IllegalArgumentException("file");val safe=if(kind=="listing_photo"){val opts=android.graphics.BitmapFactory.Options().apply{inJustDecodeBounds=true};android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.size,opts);require(opts.outWidth in 1..16000&&opts.outHeight in 1..16000);var sample=1;while(maxOf(opts.outWidth,opts.outHeight)/sample>1800)sample*=2;val image=requireNotNull(android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.size,android.graphics.BitmapFactory.Options().apply{inSampleSize=sample}));try{java.io.ByteArrayOutputStream().use{out->require(image.compress(android.graphics.Bitmap.CompressFormat.JPEG,85,out));out.toByteArray().also{require(it.size<=2097152)}}}finally{image.recycle()}}else bytes;JSONObject().put("attachment_id",UUID.randomUUID().toString()).put("mime",if(kind=="listing_photo")"image/jpeg" else mime).put("content",Base64.encodeToString(safe,Base64.NO_WRAP))}
 call("n6_attachment_put",body);load()
 }}
 LaunchedEffect(kind,objectId){run{load()}}
 TextButton(enabled=!busy,onClick={pick.launch(if(kind=="listing_photo")arrayOf("image/jpeg","image/png") else arrayOf("image/jpeg","image/png","application/pdf"))}){Text(if(locale=="ar")"إضافة مرفق" else if(locale=="en")"Add attachment" else "Ajouter une pièce")}
 rows.forEach{x->Text(x.optString("mime"));if(kind=="listing_photo"){val published=x.optBoolean("published");Text(if(published){if(locale=="ar")"منشورة" else if(locale=="en")"Published" else "Publiée"}else{if(locale=="ar")"خاصة" else if(locale=="en")"Private" else "Privée"});TextButton(enabled=!busy,onClick={run{withContext(Dispatchers.IO){api.transverse(s,"n6_photo_publish",JSONObject().put("listing_id",objectId).put("photo_id",x.getString("id")).put("published",!published))};load()}}){Text(if(published){if(locale=="ar")"إلغاء النشر" else if(locale=="en")"Unpublish" else "Retirer de la publication"}else{if(locale=="ar")"نشر" else if(locale=="en")"Publish" else "Publier"})}}}
 if(error)Text(if(locale=="ar")"العملية غير متاحة" else if(locale=="en")"Operation unavailable" else "Opération indisponible")
}
