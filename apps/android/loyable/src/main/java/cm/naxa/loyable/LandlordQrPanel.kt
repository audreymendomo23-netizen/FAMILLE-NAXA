package cm.naxa.loyable
import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.Alignment
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.*
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
private val qrCopy=mapOf("fr" to listOf("QR de mon écosystème locataire","Générer mon QR bailleur","Partager le lien","Renouveler le QR","Désactiver le QR","Confirmer ? Les anciennes affiches ne fonctionneront plus.","Annuler","QR non généré ou désactivé","Demande non aboutie","Imprimer le QR"),"en" to listOf("My tenant ecosystem QR","Generate my landlord QR","Share link","Replace QR","Deactivate QR","Confirm? Previous posters will no longer work.","Cancel","QR not generated or disabled","Request unsuccessful","Print QR"),"ff-CM" to listOf("QR jooɗiiɓe am","Sos QR am","Lollin jokkol","Waylu QR","Ittu QR","Tabbitin? QR ɓooyɗo huuwataa.","Haaytu","QR sosaa walla ittinaama","Gollal ngal timmaaki","Winndit QR"))
@Composable internal fun LandlordQrPanel(api:LoyableAuth,s:NativeSession,locale:String){
 val t=(qrCopy[locale]?:qrCopy.getValue("fr"));val context=LocalContext.current;val scope=rememberCoroutineScope()
 var loaded by remember(s.member){mutableStateOf(false)}
 var showPoster by remember(s.member){mutableStateOf(false)}
 val labels=when(locale){
  "en"->listOf("Checking your QR…","Status unavailable","Refresh","QR active","Poster and downloads","Hide poster options")
  "ar"->listOf("جارٍ التحقق من الرمز…","الحالة غير متاحة","تحديث","الرمز نشط","الملصق والتنزيل","إخفاء خيارات الملصق")
  "ff-CM"->listOf("Ƴeewtagol QR…","Ngonka heɓaaka","Hesɗitin","QR ena huuwa","Ɗerewol e aawtagol","Suuɗ cuɓe ɗerewol")
  else->listOf("Vérification du QR…","État indisponible","Actualiser","QR actif","Sticker et téléchargements","Masquer les options du sticker")
 }
 var code by remember{mutableStateOf<String?>(null)};var mode by remember{mutableStateOf("unconfirmed")};var stickerName by remember{mutableStateOf<String?>(null)};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)};var confirm by remember{mutableStateOf("")}
 fun act(action:String){if(busy)return;busy=true;error=false;scope.launch(Dispatchers.Main.immediate){try{val r=withContext(Dispatchers.IO){api.tenantAction(s,action)};code=if(r.isNull("code"))null else r.getString("code");mode=r.getString("funding_mode");stickerName=if(r.isNull("sticker_name"))null else r.getString("sticker_name");loaded=true;confirm=""}catch(e:CancellationException){throw e}catch(e:Exception){error=true;confirm=""}finally{busy=false}}}
 LaunchedEffect(s.org,s.member,s.device){act("landlord_qr_status")}
 Text(t[0],style=MaterialTheme.typography.titleMedium)
 val c=code
 var poster by remember(c,mode,stickerName,showPoster){mutableStateOf<Bitmap?>(null)};var posterFailed by remember(c,mode,stickerName,showPoster){mutableStateOf(false)}
 LaunchedEffect(c,mode,stickerName,showPoster){withContext(Dispatchers.Main.immediate){if(c!=null&&showPoster)try{poster=withContext(Dispatchers.IO){LandlordSticker.compose(context,TenantEntry.landlordLink(c),mode,stickerName)}}catch(e:CancellationException){throw e}catch(e:Exception){posterFailed=true}}}
 suspend fun verifyCurrent():Boolean{
  val r=withContext(Dispatchers.IO){api.tenantAction(s,"landlord_qr_status")}
  val latestCode=if(r.isNull("code"))null else r.getString("code");val latestMode=r.getString("funding_mode");val latestName=if(r.isNull("sticker_name"))null else r.getString("sticker_name")
  val same=latestCode==code&&latestMode==mode&&latestName==stickerName
  if(!same){code=latestCode;mode=latestMode;stickerName=latestName;error=true}
  return same
 }
 val pngPicker=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("image/png")){uri->val img=poster;if(uri!=null&&img!=null)scope.launch(Dispatchers.Main.immediate){try{if(verifyCurrent())withContext(Dispatchers.IO){requireNotNull(context.contentResolver.openOutputStream(uri)).use{LandlordSticker.png(img,it)}}}catch(e:CancellationException){throw e}catch(e:Exception){error=true}}}
 val pdfPicker=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")){uri->val img=poster;if(uri!=null&&img!=null)scope.launch(Dispatchers.Main.immediate){try{if(verifyCurrent())withContext(Dispatchers.IO){requireNotNull(context.contentResolver.openOutputStream(uri)).use{LandlordSticker.pdf(img,it)}}}catch(e:CancellationException){throw e}catch(e:Exception){error=true}}}

 if(!loaded||error){
  if(error)LivingRecord(Modifier.testTag("landlord-qr-status-error")){
   Text(labels[1],color=MaterialTheme.colorScheme.error)
   TextButton(enabled=!busy,onClick={act("landlord_qr_status")},modifier=Modifier.heightIn(min=48.dp)){Text(labels[2])}
  }else{
   Text(labels[0],Modifier.testTag("landlord-qr-loading"))
   LinearProgressIndicator(Modifier.fillMaxWidth())
  }
 }else if(c!=null){
  val link=TenantEntry.landlordLink(c)
  val bitmap=remember(c){val m=TenantEntry.matrix(link);Bitmap.createBitmap(IntArray(m.width*m.height){i->if(m[i%m.width,i/m.width])android.graphics.Color.BLACK else android.graphics.Color.WHITE},m.width,m.height,Bitmap.Config.ARGB_8888)}
  Surface(Modifier.fillMaxWidth().testTag("landlord-qr-active"),shape=MaterialTheme.shapes.large,color=MaterialTheme.colorScheme.surfaceContainerLow){
   Column(Modifier.padding(14.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(8.dp)){
    Text(labels[3],style=MaterialTheme.typography.titleMedium,color=MaterialTheme.colorScheme.primary)
    Surface(color=androidx.compose.ui.graphics.Color.White,shape=MaterialTheme.shapes.medium){
     Image(bitmap.asImageBitmap(),t[0],Modifier.size(160.dp).padding(10.dp))
    }
    Button(enabled=!busy,onClick={busy=true;scope.launch(Dispatchers.Main.immediate){
     try{if(verifyCurrent())context.startActivity(android.content.Intent.createChooser(android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT,link),t[2]))}
     catch(e:CancellationException){throw e}catch(_:Exception){error=true}finally{busy=false}
    }},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("landlord-qr-share")){Text(t[2])}
   }
  }
  TextButton(enabled=!busy,onClick={showPoster=!showPoster},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("landlord-qr-poster-toggle")){Text(if(showPoster)labels[5] else labels[4])}
  if(showPoster){
   val image=poster
   if(image!=null){
    Box(Modifier.fillMaxWidth(),contentAlignment=Alignment.Center){Image(image.asImageBitmap(),t[0],Modifier.widthIn(max=260.dp).fillMaxWidth().aspectRatio(1055f/1491f))}
    OutlinedButton(enabled=!busy,onClick={pdfPicker.launch("LOYABLE-sticker-bailleur.pdf")},modifier=Modifier.heightIn(min=48.dp)){Text("PDF")}
    OutlinedButton(enabled=!busy,onClick={pngPicker.launch("LOYABLE-sticker-bailleur.png")},modifier=Modifier.heightIn(min=48.dp)){Text("PNG")}
    TextButton(enabled=!busy,onClick={scope.launch(Dispatchers.Main.immediate){try{if(verifyCurrent())printQr(context,image)}catch(e:CancellationException){throw e}catch(_:Exception){error=true}}},modifier=Modifier.heightIn(min=48.dp)){Text(t[9])}
   }else if(posterFailed)Text(t[8],color=MaterialTheme.colorScheme.error)
   else LinearProgressIndicator(Modifier.fillMaxWidth())
  }
  TextButton(enabled=!busy,onClick={act("landlord_qr_status")},modifier=Modifier.heightIn(min=48.dp)){Text(labels[2])}
  TextButton(enabled=!busy,onClick={confirm="landlord_qr_rotate"},modifier=Modifier.heightIn(min=48.dp)){Text(t[3])}
  TextButton(enabled=!busy,onClick={confirm="landlord_qr_revoke"},modifier=Modifier.heightIn(min=48.dp)){Text(t[4],color=MaterialTheme.colorScheme.error)}
 }else LivingRecord(Modifier.testTag("landlord-qr-inactive")){
  Text(t[7],style=MaterialTheme.typography.bodyMedium)
  Button(enabled=!busy,onClick={act("landlord_qr_generate")},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){Text(t[1])}
 }
 if(confirm.isNotEmpty()){
  val label=t[if(confirm.endsWith("rotate"))3 else 4]
  AlertDialog(onDismissRequest={if(!busy)confirm=""},title={Text(label)},text={Text(t[5])},
   confirmButton={TextButton(enabled=!busy,onClick={act(confirm)}){Text(label)}},
   dismissButton={TextButton(enabled=!busy,onClick={confirm=""}){Text(t[6])}})
 }
}
private fun printQr(context:android.content.Context,bitmap:Bitmap){
 val manager=context.getSystemService(android.content.Context.PRINT_SERVICE) as android.print.PrintManager
 manager.print("LOYABLE — QR",object:android.print.PrintDocumentAdapter(){
  override fun onLayout(old:android.print.PrintAttributes?,new:android.print.PrintAttributes?,signal:android.os.CancellationSignal,callback:LayoutResultCallback,extras:android.os.Bundle?){if(signal.isCanceled){callback.onLayoutCancelled();return};callback.onLayoutFinished(android.print.PrintDocumentInfo.Builder("LOYABLE-QR.pdf").setContentType(android.print.PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).setPageCount(1).build(),true)}
  override fun onWrite(pages:Array<out android.print.PageRange>,destination:android.os.ParcelFileDescriptor,signal:android.os.CancellationSignal,callback:WriteResultCallback){
   if(signal.isCanceled){callback.onWriteCancelled();return}
   try{java.io.FileOutputStream(destination.fileDescriptor).use{LandlordSticker.pdf(bitmap,it)};callback.onWriteFinished(arrayOf(android.print.PageRange.ALL_PAGES))}catch(e:Exception){callback.onWriteFailed("LOYABLE")}
  }
 },android.print.PrintAttributes.Builder().setMediaSize(android.print.PrintAttributes.MediaSize.ISO_A4).build())
}
