package cm.naxa.loyable
import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.*
private val qrCopy=mapOf("fr" to listOf("QR de mon écosystème locataire","Générer mon QR bailleur","Partager le lien","Renouveler le QR","Désactiver le QR","Confirmer ? Les anciennes affiches ne fonctionneront plus.","Annuler","QR non généré ou désactivé","Demande non aboutie","Imprimer le QR"),"en" to listOf("My tenant ecosystem QR","Generate my landlord QR","Share link","Replace QR","Deactivate QR","Confirm? Previous posters will no longer work.","Cancel","QR not generated or disabled","Request unsuccessful","Print QR"),"ff-CM" to listOf("QR jooɗiiɓe am","Sos QR am","Lollin jokkol","Waylu QR","Ittu QR","Tabbitin? QR ɓooyɗo huuwataa.","Haaytu","QR sosaa walla ittinaama","Gollal ngal timmaaki","Winndit QR"))
@Composable internal fun LandlordQrPanel(api:LoyableAuth,s:NativeSession,locale:String){
 val t=qrCopy.getValue(locale);val context=LocalContext.current;val scope=rememberCoroutineScope()
 var code by remember{mutableStateOf<String?>(null)};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)};var confirm by remember{mutableStateOf("")}
 fun act(action:String){if(busy)return;busy=true;error=false;scope.launch{try{val r=withContext(Dispatchers.IO){api.tenantAction(s,action)};code=if(r.isNull("code"))null else r.getString("code");confirm=""}catch(e:CancellationException){throw e}catch(e:Exception){error=true}finally{busy=false}}}
 LaunchedEffect(Unit){act("landlord_qr_status")}
 Text(t[0],style=MaterialTheme.typography.titleMedium)
 val c=code
 if(c!=null){val link=TenantEntry.landlordLink(c);val bitmap=remember(c){val m=TenantEntry.matrix(link);Bitmap.createBitmap(IntArray(m.width*m.height){i->if(m[i%m.width,i/m.width])android.graphics.Color.BLACK else android.graphics.Color.WHITE},m.width,m.height,Bitmap.Config.ARGB_8888)}
  Image(bitmap.asImageBitmap(),t[0],Modifier.size(240.dp));Text(link)
  Button(onClick={context.startActivity(android.content.Intent.createChooser(android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT,link),t[2]))}){Text(t[2])}
  Button(onClick={printQr(context,bitmap,link,t[0])}){Text(t[9])}
  Button(enabled=!busy,onClick={confirm="landlord_qr_rotate"}){Text(t[3])};Button(enabled=!busy,onClick={confirm="landlord_qr_revoke"}){Text(t[4])}
 }else{Text(t[7]);Button(enabled=!busy,onClick={act("landlord_qr_generate")}){Text(t[1])}}
 if(confirm.isNotEmpty()){Text(t[5]);Button(enabled=!busy,onClick={act(confirm)}){Text(if(confirm.endsWith("rotate"))t[3] else t[4])};TextButton(onClick={confirm=""}){Text(t[6])}}
 if(error)Text(t[8],color=MaterialTheme.colorScheme.error)
}
private fun printQr(context:android.content.Context,bitmap:Bitmap,link:String,title:String){
 val manager=context.getSystemService(android.content.Context.PRINT_SERVICE) as android.print.PrintManager
 manager.print("LOYABLE — QR",object:android.print.PrintDocumentAdapter(){
  override fun onLayout(old:android.print.PrintAttributes?,new:android.print.PrintAttributes?,signal:android.os.CancellationSignal,callback:LayoutResultCallback,extras:android.os.Bundle?){if(signal.isCanceled){callback.onLayoutCancelled();return};callback.onLayoutFinished(android.print.PrintDocumentInfo.Builder("LOYABLE-QR.pdf").setContentType(android.print.PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).setPageCount(1).build(),true)}
  override fun onWrite(pages:Array<out android.print.PageRange>,destination:android.os.ParcelFileDescriptor,signal:android.os.CancellationSignal,callback:WriteResultCallback){
   if(signal.isCanceled){callback.onWriteCancelled();return}
   val doc=android.graphics.pdf.PdfDocument();try{val page=doc.startPage(android.graphics.pdf.PdfDocument.PageInfo.Builder(595,842,1).create());val paint=android.graphics.Paint().apply{color=android.graphics.Color.BLACK;textSize=22f;textAlign=android.graphics.Paint.Align.CENTER};page.canvas.drawText("LOYABLE",297f,95f,paint);paint.textSize=16f;page.canvas.drawText(title,297f,125f,paint);page.canvas.drawBitmap(bitmap,null,android.graphics.RectF(122f,180f,472f,530f),null);paint.textSize=10f;page.canvas.drawText(link,297f,555f,paint);doc.finishPage(page);java.io.FileOutputStream(destination.fileDescriptor).use{doc.writeTo(it)};callback.onWriteFinished(arrayOf(android.print.PageRange.ALL_PAGES))}catch(e:Exception){callback.onWriteFailed("LOYABLE")}finally{doc.close()}
  }
 },android.print.PrintAttributes.Builder().setMediaSize(android.print.PrintAttributes.MediaSize.ISO_A4).build())
}
