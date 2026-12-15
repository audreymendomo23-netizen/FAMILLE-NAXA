package cm.naxa.bootik

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.provider.DocumentsContract
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.security.MessageDigest
import kotlin.math.roundToInt

// Optional start folder only. The default keeps the original OpenDocument contract and OS result.
internal val LocalBootikPaperInitialDirectory=staticCompositionLocalOf<Uri?>{null}

private const val paperLimit=192*1024
private fun prepareBootikPaper(resolver:ContentResolver,uri:Uri):String{
 val raw=requireNotNull(resolver.openInputStream(uri)).use{stream->
  val out=ByteArrayOutputStream(); val buf=ByteArray(16384)
  while(true){val n=stream.read(buf);if(n<0)break;require(out.size()+n<=16*1024*1024);out.write(buf,0,n)}
  out.toByteArray()
 }
 val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
 BitmapFactory.decodeByteArray(raw,0,raw.size,bounds)
 require(bounds.outWidth in 1..12000&&bounds.outHeight in 1..12000)
 require(bounds.outMimeType in setOf("image/png","image/jpeg","image/webp"))
 var sample=1
 while(maxOf(bounds.outWidth,bounds.outHeight)/sample>3200)sample*=2
 val image=requireNotNull(BitmapFactory.decodeByteArray(raw,0,raw.size,BitmapFactory.Options().apply{inSampleSize=sample}))
 try{
  var side=minOf(1600,maxOf(image.width,image.height))
  val minimum=minOf(900,side)
  while(side>=minimum){
   val ratio=side.toFloat()/maxOf(image.width,image.height)
   val bitmap=Bitmap.createScaledBitmap(image,(image.width*ratio).roundToInt().coerceAtLeast(1),(image.height*ratio).roundToInt().coerceAtLeast(1),true)
   val out=ByteArrayOutputStream()
   try{check(bitmap.compress(Bitmap.CompressFormat.PNG,100,out))}
   finally{if(bitmap!==image)bitmap.recycle()}
   if(out.size()<=paperLimit)return Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP)
   side=(side*0.85).toInt()
  }
 }finally{image.recycle()}
 error("Scan illisible après réduction")
}

internal fun checkedBootikPaperBytes(record:JSONObject,order:String,no:String,expectedHash:String):ByteArray{
 require(record.getString("order_id")==order&&record.getString("document_no")==no)
 val hash=record.getJSONObject("paper_copy").getString("sha256")
 require(hash.matches(Regex("[0-9a-f]{64}"))&&hash==expectedHash)
 val encoded=record.getString("image_base64")
 require(encoded.length in 1..(paperLimit*4/3))
 val bytes=Base64.decode(encoded,Base64.DEFAULT)
 require(bytes.size in 1..paperLimit)
 val actual=MessageDigest.getInstance("SHA-256").digest(bytes).joinToString(""){"%02x".format(it.toInt() and 255)}
 require(actual==hash)
 val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
 BitmapFactory.decodeByteArray(bytes,0,bytes.size,bounds)
 require(bounds.outMimeType=="image/png"&&bounds.outWidth in 1..1600&&bounds.outHeight in 1..1600)
 return bytes
}

@Composable internal fun BootikPaperEvidence(
 api:BootikApi,session:BootikSession,site:String,activity:String,document:JSONObject,enabled:Boolean,onUploaded:(JSONObject)->Unit
){
 val order=document.getString("order_id");val no=document.getString("document_no")
 val metadata=document.optJSONObject("paper_copy")
 val canUpload=document.opt("can_upload_paper")==true&&metadata==null
 val resolver=LocalContext.current.contentResolver
 val scope=rememberCoroutineScope()
 var pending by remember(no){mutableStateOf<String?>(null)}
 var confirm by remember(no){mutableStateOf(false)}
 var busy by remember(no){mutableStateOf(false)}
 var message by remember(no){mutableStateOf("")}
 var image by remember(no){mutableStateOf<Bitmap?>(null)}
 val canAct=enabled&&!busy
 fun launch(failure:String,action:suspend ()->Unit){
  if(!canAct)return
  busy=true;message=""
  scope.launch{try{action()}catch(e:CancellationException){throw e}catch(_:Exception){message=failure}finally{busy=false}}
 }
 val initialDirectory=LocalBootikPaperInitialDirectory.current
 val pickerContract=remember(initialDirectory){
  if(initialDirectory==null)ActivityResultContracts.OpenDocument()
  else object:ActivityResultContracts.OpenDocument(){
   override fun createIntent(context:Context,input:Array<String>):Intent=
    super.createIntent(context,input).putExtra(DocumentsContract.EXTRA_INITIAL_URI,initialDirectory)
  }
 }
 val picker=rememberLauncherForActivityResult(pickerContract){uri->
  if(uri!=null&&canUpload)launch("Image trop lourde ou incompatible. Choisissez un scan net sur fond clair."){
   pending=null
   pending=withContext(Dispatchers.IO){prepareBootikPaper(resolver,uri)}
  }
 }
 Text("Copie signée sur papier",style=MaterialTheme.typography.titleSmall)
 if(canUpload){
  Text("Déposer une image n’ajoute pas de signature numérique.")
  OutlinedButton(enabled=canAct,onClick={picker.launch(arrayOf("image/png","image/jpeg","image/webp"))},modifier=Modifier.testTag("bootik-paper-pick")){
   Text(if(pending==null)"Choisir une image du bon papier" else "Choisir une autre image")
  }
  if(pending!=null){
   Button(enabled=canAct,onClick={confirm=true},modifier=Modifier.testTag("bootik-paper-upload")){Text("Déposer la copie")}
   TextButton(enabled=canAct,onClick={pending=null}){Text("Annuler la sélection")}
  }
 }
 if(confirm&&canUpload)AlertDialog(onDismissRequest={confirm=false},title={Text("Déposer ce justificatif ?")},
  text={Text("Confirmez que cette image montre ce bon signé sur papier. La copie ne remplace pas les états de commande ou de signature.")},
  confirmButton={TextButton(enabled=canAct,onClick={
   confirm=false
   val encoded=pending
   if(encoded!=null)launch("Dépôt non confirmé. Vérifiez vos droits ou réessayez."){
    val body=JSONObject().put("order_id",order).put("document_no",no).put("image_base64",encoded)
    val result=api.networkDeliveryDocument(session,site,activity,"logistics-paper-upload",body)
    require(result.getString("order_id")==order&&result.getString("document_no")==no&&result.getString("document_type")==document.getString("document_type"))
    val localBytes=Base64.decode(encoded,Base64.DEFAULT)
    val localHash=MessageDigest.getInstance("SHA-256").digest(localBytes).joinToString(""){"%02x".format(it.toInt() and 255)}
    require(result.opt("fiscal")==false&&result.getJSONObject("paper_copy").getString("sha256")==localHash)
    pending=null;onUploaded(result)
   }
  },modifier=Modifier.testTag("bootik-paper-confirm")){Text("Confirmer le dépôt")}},
  dismissButton={TextButton(onClick={confirm=false}){Text("Annuler")}})
 if(metadata==null&&!canUpload)Text("Aucune copie papier déposée.")
 if(metadata!=null){
  Text("Copie papier déposée le "+metadata.optString("deposited_at"),modifier=Modifier.testTag("bootik-paper-received"))
  metadata.optString("depositor_name").takeIf{!metadata.isNull("depositor_name")&&it.isNotBlank()}?.let{Text("Déposée par : "+it)}
  OutlinedButton(enabled=canAct,onClick={
   if(image!=null)image=null else launch("Copie indisponible ou intégrité non vérifiée."){
    val body=JSONObject().put("order_id",order).put("document_no",no)
    val response=api.networkDeliveryDocument(session,site,activity,"logistics-paper-read",body)
    image=withContext(Dispatchers.IO){
     val bytes=checkedBootikPaperBytes(response,order,no,metadata.getString("sha256"))
     requireNotNull(BitmapFactory.decodeByteArray(bytes,0,bytes.size))
    }
   }
  },modifier=Modifier.testTag("bootik-paper-read")){Text(if(image==null)"Consulter la copie papier" else "Masquer la copie")}
  image?.let{Image(it.asImageBitmap(),"Copie papier déposée",Modifier.fillMaxWidth().heightIn(max=480.dp).testTag("bootik-paper-image"))}
 }
 if(message.isNotBlank())Text(message,modifier=Modifier.testTag("bootik-paper-error"))
}
