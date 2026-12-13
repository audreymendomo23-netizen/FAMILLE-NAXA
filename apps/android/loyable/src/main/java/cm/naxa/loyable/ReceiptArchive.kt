package cm.naxa.loyable

import android.content.Context
import android.content.Intent
import android.graphics.*
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.BinaryBitmap
import com.google.zxing.MultiFormatReader
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.ReaderException
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeWriter
import kotlinx.coroutines.*
import org.json.JSONObject
import java.io.File
import java.text.NumberFormat
import java.util.Locale
import java.util.UUID

internal object ReceiptRender{
 // Preserve the exact document geometry and archival URL. A clean QR may
 // have a payload-dependent mask that a normal detector fails to locate.
 // Select only a mask which round-trips through the standard detector.
 private fun archiveQrPixels(link:String):IntArray{
  val size=255
  for(mask in -1..7){
   val hints=mutableMapOf<EncodeHintType,Any>(EncodeHintType.MARGIN to 4,EncodeHintType.ERROR_CORRECTION to com.google.zxing.qrcode.decoder.ErrorCorrectionLevel.M)
   if(mask>=0)hints[EncodeHintType.QR_MASK_PATTERN]=mask
   val qr=QRCodeWriter().encode(link,BarcodeFormat.QR_CODE,size,size,hints)
   check(qr.width==size&&qr.height==size)
   val pixels=IntArray(size*size){i->if(qr[i%size,i/size])Color.BLACK else Color.WHITE}
   val decoded=try{MultiFormatReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(size,size,pixels)))).text}catch(_:ReaderException){null}
   if(decoded==link)return pixels
  }
  error("Archive QR could not be verified")
 }
 fun link(r:JSONObject):String{val id=r.getString("lookup_id");require(UUID.fromString(id).toString()==id);return "https://loyable.naxa.cm/?receipt="+id}
 fun filename(r:JSONObject,ext:String):String{
  require(ext in setOf("png","pdf"));require(r.getString("number").matches(Regex("(LY-RCP|LY-QT|LY-CAU|LY-AVC|LY-RAV|LY-CHG)-[a-f0-9]{32}")))
  fun clean(v:String)=java.text.Normalizer.normalize(v,java.text.Normalizer.Form.NFD).replace(Regex("[\\p{M}]"),"").replace(Regex("[^A-Za-z0-9]+"),"-").trim('-').take(36).ifBlank{"Document"}
  val kind=when(r.optString("document_kind")){"deposit"->"Caution";"quittance"->"Quittance";"advance"->"Avance";"advance_refund"->"Remboursement_Avance";"rebill"->"Charge";else->"Recu"}
  val date=when(kind){"Caution"->r.getString("due_on");"Quittance"->r.getString("period");else->java.time.OffsetDateTime.parse(r.getString("confirmed_at")).atZoneSameInstant(java.time.ZoneId.of("Africa/Douala")).toLocalDate().toString()}
  return listOf("LOYABLE",kind,clean(r.getString("tenant")),clean(r.getString("unit")),clean(date),r.getString("number").removePrefix("LY-")).joinToString("_")+"."+ext
 }
 fun compose(context:Context,r:JSONObject):Bitmap{
  val link=link(r);require(r.getInt("template_version")==1&&r.getString("number").matches(Regex("(LY-RCP|LY-QT|LY-CAU|LY-AVC|LY-RAV|LY-CHG)-[a-f0-9]{32}")))
  val arrears=r.getLong("arrears");val due=r.getLong("due_balance_before");val total=r.getLong("total_before");val paid=r.getLong("paid");val remaining=r.getLong("remaining");require(arrears>=0&&due>=0&&paid>0&&(if(r.optString("document_kind")=="deposit")total==paid&&due==0L else total==arrears+due)&&remaining==total-paid&&remaining>=0)
  val dep=r.optString("document_kind")=="deposit";val finance=r.optString("document_kind") in setOf("advance","advance_refund","rebill");val adv=r.optString("document_kind")=="advance";val refund=r.optString("document_kind")=="advance_refund";if(finance)require(r.getLong("balance_before")>=0&&r.getLong("balance_after")>=0&&r.getLong("balance_after")==if(adv)r.getLong("balance_before")+paid else r.getLong("balance_before")-paid);if(dep)require(r.getLong("deposit_before")>=0&&r.getLong("deposit_after")==r.getLong("deposit_before")+paid)
  val out=Bitmap.createBitmap(1055,1491,Bitmap.Config.ARGB_8888);val x=Canvas(out);val p=Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG);val yellow=Color.rgb(255,204,0)
  fun rect(a:Int,b:Int,w:Int,h:Int,color:Int){p.color=color;x.drawRect(a.toFloat(),b.toFloat(),(a+w).toFloat(),(b+h).toFloat(),p)}
  fun text(v:String,a:Int,b:Int,size:Int=28,bold:Boolean=false,max:Int=900){p.color=Color.rgb(20,20,20);p.textSize=size.toFloat();p.typeface=Typeface.create("sans-serif",if(bold)Typeface.BOLD else Typeface.NORMAL);var s=v;if(p.measureText(s)>max){while(s.length>1&&p.measureText(s+"…")>max)s=s.dropLast(1);s+="…"};x.drawText(s,a.toFloat(),b.toFloat(),p)}
  fun money(v:Long)=NumberFormat.getIntegerInstance(Locale.FRANCE).format(v)+" FCFA"
  fun lineText(label:String,v:String,y:Int){text(label,84,y,27,true,480);p.textSize=29f;p.typeface=Typeface.create("sans-serif",Typeface.BOLD);text(v,965-p.measureText(v).toInt(),y,29,true,450)}
  fun line(label:String,value:Long,y:Int)=lineText(label,money(value),y)
  fun section(s:String,y:Int){rect(55,y,945,4,yellow);rect(55,y,430,36,yellow);text(s,69,y+27,23,true,410)}
  fun at(k:String)=java.time.Instant.parse(r.getString(k)).atZone(java.time.ZoneId.of("Africa/Douala")).format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"))
  rect(0,0,1055,1491,Color.WHITE);rect(50,46,12,128,yellow)
  val logo=context.assets.open("loyable-logo.jpg").use{requireNotNull(BitmapFactory.decodeStream(it))};val naxa=context.assets.open("naxa-sticker-logo.png").use{requireNotNull(BitmapFactory.decodeStream(it))};require(logo.width==1920&&logo.height==1280&&naxa.width==680&&naxa.height==172)
  p.color=Color.WHITE;x.drawBitmap(logo,Rect(610,115,1310,840),RectF(78f,50f,178f,154f),p);x.drawBitmap(logo,Rect(405,875,1525,1200),RectF(190f,54f,520f,150f),p);text("by",190,178,20);x.drawBitmap(naxa,null,RectF(225f,154f,345f,184f),p);logo.recycle();naxa.recycle()
  text(if(finance){if(adv)"REÇU D’AVANCE" else if(refund)"REÇU DE REMBOURSEMENT" else "REÇU DE CHARGE"} else if(dep)"REÇU DE CAUTION" else if(r.optString("document_kind")=="quittance")"QUITTANCE DE LOYER" else "REÇU DE PAIEMENT",55,246,55,true);rect(55,263,945,6,yellow);rect(55,285,945,130,Color.rgb(243,243,243));text(r.getString("number"),82,326,25,true,880);text(if(finance){if(adv)"Avance non affectée reçue" else if(refund)"Remboursement effectué" else "Règlement de charge confirmé"} else if(dep)"Versement de caution confirmé" else if(r.optString("document_kind")=="quittance")"Période intégralement réglée" else if(remaining==0L)"Paiement soldé confirmé" else "Paiement confirmé — solde restant",82,369,30,true);text("Émis : "+at("issued_at"),82,400,21)
  section("PARTIES ET LOGEMENT",451);text("Bailleur : "+r.getString("landlord"),70,525,25,true,455);text("Locataire : "+r.getString("tenant"),70,563,25,true,455);text("Site : "+r.getString("site"),535,525,25,true,450);text("Logement : "+r.getString("unit"),535,563,25,true,450);text("Période : "+r.getString("period"),535,601,25,false,450);text((if(finance)"Date de l’opération : " else if(dep)"Date du versement : " else "Échéance : ")+r.getString("due_on"),535,639,25,false,450)
  section("DÉTAIL DES MONTANTS",676);rect(55,716,945,308,Color.rgb(255,249,230));if(finance){line(if(adv||refund)"Avance disponible avant" else "Charge restant due avant",r.getLong("balance_before"),763);line(if(adv)"Avance reçue" else if(refund)"Montant remboursé" else "Montant réglé",paid,857);rect(70,966,915,48,yellow);line(if(adv||refund)"Avance disponible après" else "Charge restant due après",r.getLong("balance_after"),1002)}else if(dep){line("Caution détenue avant versement",r.getLong("deposit_before"),763);line("Versement reçu",paid,857);rect(70,966,915,48,yellow);line("Caution détenue après versement",r.getLong("deposit_after"),1002)}else{if(r.optString("document_kind")=="quittance")lineText("Arriérés hors période","Non couverts",763) else line("Arriérés antérieurs",arrears,763);line("Loyer du mois",r.getLong("rent"),810);line(if(r.optString("due_kind")=="opening_arrears")"Arriéré repris avant paiement" else "Solde du mois avant paiement",due,857);line("Total dû avant paiement",total,904);line(if(r.optString("document_kind")=="quittance")"Total payé pour la période" else "Montant payé",paid,951);rect(70,966,915,48,yellow);line(if(r.optString("document_kind")=="quittance")"Reste dû pour la période" else "Reste à payer",remaining,1002)}
  section("DÉTAILS DU PAIEMENT",1056);text(if(finance)(if(refund)"Sortie : " else "Mode : ")+when(r.getString("channel")){"cash"->"Espèces";"mtn_momo"->"MTN MoMo";"orange_money"->"Orange Money";else->error("channel")} else if(dep)"Dépôt de garantie — hors loyer" else if(r.optString("payment_source")=="advance_allocation")"Affectation d’avance — aucun nouvel encaissement" else (if(r.optString("document_kind")=="quittance")"Dernier règlement : " else "Mode : ")+when(r.getString("channel")){"cash"->"Espèces";"mtn_momo"->"MTN MoMo";"orange_money"->"Orange Money";else->error("channel")},70,1128,25,true,490);text("Référence :",70,1172,25,true);text(if(r.optString("payment_source")=="advance_allocation")r.getString("advance_reference") else r.getString("reference"),70,1208,25,false,490);text("Confirmé par : "+r.getString("confirmed_by"),70,1250,25,true,490);text(at("confirmed_at"),70,1288,24);text("QR D’ARCHIVAGE",660,1100,23,true,330)
  out.setPixels(archiveQrPixels(link),0,255,705,1120,255,255)
  text("Scan : connexion requise",670,1395,19,false,315);rect(55,1421,945,42,Color.rgb(243,243,243));text(if(finance)"Archive hors quittance de loyer — données privées." else if(dep)"Archive du versement de caution — référence stable, données privées." else "Archive du paiement confirmé — référence stable, données privées.",70,1450,22,false,915);return out
 }
}
@Composable internal fun ReceiptArchive(api:LoyableAuth,s:NativeSession,locale:String,initialId:String="",quittance:Boolean=false,deposit:Boolean=false,kind:String="",autoOpen:Boolean=false,visualDetail:Boolean=false,dockedDetail:Boolean=false){
 val context=LocalContext.current;val scope=rememberCoroutineScope()
 val base=when(locale){"en"->listOf("Payment receipt","Receipt ID or link","Retrieve receipt","Download PNG","Download PDF","Share PNG","Share PDF","Receipt unavailable");"ff-CM"->listOf("Ɗerewol joɓdi","Innol walla jokkol","Heɓtu ɗerewol","Aawto PNG","Aawto PDF","Lollin PNG","Lollin PDF","Heɓotaako");else->listOf("Reçu de paiement","Identifiant ou lien du reçu","Retrouver le reçu","Télécharger le reçu (PNG)","Télécharger le reçu (PDF)","Partager le reçu (PNG)","Partager le reçu (PDF)","Reçu indisponible")}
 var id by remember(initialId){mutableStateOf(initialId)};var record by remember{mutableStateOf<JSONObject?>(null)};var image by remember{mutableStateOf<Bitmap?>(null)};var busy by remember{mutableStateOf(false)};var failed by remember{mutableStateOf(false)}
 var exportBusy by remember(s.access,initialId){mutableStateOf(false)}
 var exportResult by remember(s.access,initialId){mutableIntStateOf(0)}
 val exportText=when(locale){
  "en"->listOf("Preparing document…","Document saved","Couldn’t export the document. Try again.")
  "ar"->listOf("جارٍ إعداد المستند…","تم حفظ المستند","تعذّر تصدير المستند. حاول مرة أخرى.")
  "ff-CM"->listOf("Heblira ɗerewol…","Ɗerewol danndaama","Ɗerewol aawtaaka. Eto kadi.")
  else->listOf("Préparation du document…","Document enregistré","Impossible d’exporter le document. Réessayer.")
 }
 val financeLabel=when(record?.optString("document_kind")?:kind){"advance"->when(locale){"en"->"Advance receipt";"ff-CM"->"Ɗerewol njoɓdi yeeso";else->"Reçu d’avance"};"advance_refund"->when(locale){"en"->"Advance refund receipt";"ff-CM"->"Ɗerewol ruttagol";else->"Reçu de remboursement"};"rebill"->when(locale){"en"->"Charge receipt";"ff-CM"->"Ɗerewol ceede";else->"Reçu de charge"};else->null}
 val t=if(financeLabel!=null)base.mapIndexed{i,v->if(i==0)financeLabel else v}else if(deposit||record?.optString("document_kind")=="deposit")base.map{it.replace("Reçu de paiement","Reçu de caution").replace("Payment receipt","Deposit receipt")}else if(quittance||record?.optString("document_kind")=="quittance")base.map{it.replace("Reçu de paiement","Quittance de loyer").replace("le reçu","la quittance").replace("du reçu","de la quittance").replace("reçu","quittance").replace("Payment receipt","Rent discharge").replace("receipt","discharge")}else base
 val mail=when(locale){"en"->listOf("Request PDF receipt by email","Confirm email request?","Email request queued — not sent yet");"ff-CM"->listOf("Ɗaɓɓu ɗerewol PDF e iimeel","Tabbitin ɗaɓɓitannde?","Ɗaɓɓitannde ina sabbii — neldaaka tawo");else->listOf("Demander l’envoi du reçu PDF par email","Confirmer la demande d’envoi email ?","Demande en attente — email pas encore envoyé")}
 var mailConfirm by remember{mutableStateOf(false)};var mailQueued by remember{mutableStateOf(false)};var mailEvent by remember{mutableStateOf<Pair<String,String>?>(null)}
 fun queueMail(){val r=record?:return;if(busy)return;busy=true;failed=false;mailConfirm=false;scope.launch{try{val lookup=r.getString("lookup_id");val e=mailEvent?.takeIf{it.first==lookup}?: (lookup to UUID.randomUUID().toString());mailEvent=e;withContext(Dispatchers.IO){api.property(s,"queue_manual_receipt_email",JSONObject().put("lookup_id",lookup).put("event_id",e.second).put("confirmed",true))};mailQueued=true;mailEvent=null}catch(e:CancellationException){throw e}catch(_:Exception){failed=true}finally{busy=false}}}
 fun key()=id.trim().removePrefix("https://loyable.naxa.cm/?receipt=")
 fun load(){if(busy||exportBusy)return;busy=true;failed=false;exportResult=0;record=null;image=null;mailQueued=false;mailConfirm=false;scope.launch{try{val r=withContext(Dispatchers.IO){api.receipt(s,key())};val bmp=withContext(Dispatchers.IO){ReceiptRender.compose(context,r)};record=r;image=bmp}catch(e:CancellationException){throw e}catch(_:Exception){failed=true}finally{busy=false}}}
 fun save(uri:android.net.Uri?,pdf:Boolean){
  if(uri==null||busy||exportBusy)return
  val r=record?:return
  val bmp=image?:return
  exportBusy=true;exportResult=0
  scope.launch{
   try{
    withContext(Dispatchers.IO){
     api.receipt(s,r.getString("lookup_id"))
     requireNotNull(context.contentResolver.openOutputStream(uri)).use{if(pdf)LandlordSticker.pdf(bmp,it) else LandlordSticker.png(bmp,it)}
    }
    exportResult=1
   }catch(e:CancellationException){throw e}catch(_:Exception){exportResult=2}finally{exportBusy=false}
  }
 }
 val png=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("image/png")){save(it,false)}
 val pdf=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")){save(it,true)}
 fun share(asPdf:Boolean){if(busy||exportBusy)return;val r=record?:return;val bmp=image?:return;exportBusy=true;exportResult=0;scope.launch{try{val file=withContext(Dispatchers.IO){api.receipt(s,r.getString("lookup_id"));val dir=File(context.cacheDir,"receipts").apply{mkdirs()};dir.listFiles()?.filter{System.currentTimeMillis()-it.lastModified()>86400000}?.forEach{it.delete()};File(dir,ReceiptRender.filename(r,if(asPdf)"pdf" else "png")).apply{outputStream().use{if(asPdf)LandlordSticker.pdf(bmp,it) else LandlordSticker.png(bmp,it)}}};val uri=FileProvider.getUriForFile(context,"cm.naxa.loyable.receiptfiles",file);val send=Intent(Intent.ACTION_SEND).setType(if(asPdf)"application/pdf" else "image/png").putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);send.clipData=android.content.ClipData.newRawUri("LOYABLE",uri);context.startActivity(Intent.createChooser(send,t[0]))}catch(e:CancellationException){throw e}catch(_:Exception){exportResult=2}finally{exportBusy=false}}}
 LaunchedEffect(s.access,initialId,autoOpen){if(autoOpen&&initialId.isNotBlank())load()}
  val pdfActions=when(locale){
   "en"->listOf("Download PDF","Share PDF","Image options")
   "ff-CM"->listOf("Aawto PDF","Lollin PDF","Cuɓe natal")
   else->listOf("Télécharger PDF","Partager PDF","Options image")
  }
 fun chooseExport(r:JSONObject,asPdf:Boolean){
  if(busy||exportBusy)return
  exportResult=0
  try{
   if(asPdf)pdf.launch(ReceiptRender.filename(r,"pdf")) else png.launch(ReceiptRender.filename(r,"png"))
  }catch(_:Exception){exportResult=2}
 }
 @Composable fun exportFeedback(){
  val text=when{exportBusy->exportText[0];exportResult==1->exportText[1];exportResult==2->exportText[2];else->return}
  Text(text,Modifier.fillMaxWidth().testTag("receipt-export-status").semantics{liveRegion=LiveRegionMode.Polite},style=MaterialTheme.typography.bodyMedium,color=if(exportResult==2)MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant)
 }
 @Composable fun primaryPdfActions(r:JSONObject){
   @Composable fun download(modifier:Modifier){
    Button(enabled=!busy&&!exportBusy,modifier=modifier.heightIn(min=48.dp).testTag("receipt-detail-download-pdf"),
     contentPadding=PaddingValues(horizontal=12.dp,vertical=8.dp),
     colors=ButtonDefaults.buttonColors(containerColor=androidx.compose.ui.graphics.Color(0xFFF78A32),contentColor=androidx.compose.ui.graphics.Color(0xFF102551)),
     onClick={chooseExport(r,true)}){Text(pdfActions[0])}
   }
   @Composable fun sharePdf(modifier:Modifier){
    OutlinedButton(enabled=!busy&&!exportBusy,modifier=modifier.heightIn(min=48.dp).testTag("receipt-detail-share-pdf"),
     contentPadding=PaddingValues(horizontal=12.dp,vertical=8.dp),onClick={share(true)}){Text(pdfActions[1])}
   }
   BoxWithConstraints(Modifier.fillMaxWidth().testTag("receipt-detail-actions")){
    if(maxWidth>=280.dp && LocalDensity.current.fontScale<=1.15f){
     Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
      download(Modifier.weight(1f))
      sharePdf(Modifier.weight(1f))
     }
    }else Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
     download(Modifier.fillMaxWidth())
     sharePdf(Modifier.fillMaxWidth())
    }
   }
 }
 @Composable fun archiveBody(){
 if(busy&&visualDetail&&record==null)LivingListSkeleton()
 LivingSectionTitle(t[0],compact=true);if(initialId.isBlank())OutlinedTextField(id,{id=it},label={Text(t[1])},enabled=!busy&&!exportBusy);if(!visualDetail||failed)Button(enabled=!busy&&!exportBusy&&id.isNotBlank(),onClick={load()}){Text(t[2])}
 val r=record;val b=image;if(r!=null&&b!=null){
  if(visualDetail){
   Text(loyableHomeMoney(r.getLong("paid"),locale),style=MaterialTheme.typography.headlineSmall)
   Text(r.getString("number"),Modifier.testTag("receipt-detail-number"),style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
   if(!dockedDetail)primaryPdfActions(r)
   var imageOptions by remember(r.optString("lookup_id")){mutableStateOf(false)}
   TextButton(onClick={imageOptions=!imageOptions},modifier=Modifier.heightIn(min=48.dp).testTag("receipt-detail-image-options")){
    Text(pdfActions[2])
   }
   androidx.compose.animation.AnimatedVisibility(imageOptions){
    Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
     OutlinedButton(enabled=!busy&&!exportBusy,onClick={chooseExport(r,false)}){Text(t[3])}
     OutlinedButton(enabled=!busy&&!exportBusy,onClick={share(false)}){Text(t[5])}
    }
   }
  }
  val readableLabels=when(locale){
   "en"->listOf("Read document details","Hide document details","Document details","Number","Landlord","Tenant","Property","Period","Amount recorded","Remaining due","Balance before","Balance after","Payment reference")
   "ar"->listOf("قراءة تفاصيل المستند","إخفاء تفاصيل المستند","تفاصيل المستند","الرقم","المؤجر","المستأجر","المسكن","الفترة","المبلغ المسجل","المبلغ المتبقي","الرصيد قبل العملية","الرصيد بعد العملية","مرجع الدفع")
   else->listOf("Lire les détails du document","Masquer les détails du document","Détails du document","Numéro","Bailleur","Locataire","Logement","Période","Montant enregistré","Reste à payer","Solde avant","Solde après","Référence du paiement")
  }
  var readable by remember(r.getString("lookup_id")){mutableStateOf(false)}
  TextButton(onClick={readable=!readable},modifier=Modifier.heightIn(min=48.dp).testTag("receipt-readable-toggle")){
   Text(readableLabels[if(readable)1 else 0])
  }
  if(readable){
   val kind=r.optString("document_kind")
   fun field(k:String)=r.optString(k).takeUnless{r.isNull(k)||it.isBlank()}
   fun amount(k:String)=r.optLong(k,-1L).takeIf{it>=0}?.let{loyableHomeMoney(it,locale)}
   val rows=listOf(3 to field("number"),4 to field("landlord"),5 to field("tenant"),
    6 to listOfNotNull(field("site"),field("unit")).joinToString(" · "),7 to field("period"),8 to amount("paid"))+
    when(kind){
     "deposit"->listOf(10 to amount("deposit_before"),11 to amount("deposit_after"))
     "advance","advance_refund","rebill"->listOf(10 to amount("balance_before"),11 to amount("balance_after"))
     else->listOf(9 to amount("remaining"))
    }+listOf(12 to field(if(r.optString("payment_source")=="advance_allocation")"advance_reference" else "reference"))
   Column(Modifier.fillMaxWidth().testTag("receipt-readable-text"),verticalArrangement=Arrangement.spacedBy(4.dp)){
    Text(readableLabels[2],Modifier.semantics{heading()},style=MaterialTheme.typography.titleMedium)
    rows.forEach{(label,value)->if(!value.isNullOrBlank()){
     Column(Modifier.fillMaxWidth().semantics(mergeDescendants=true){}){
      Text(readableLabels[label],style=MaterialTheme.typography.labelLarge)
      Text(value,style=MaterialTheme.typography.bodyLarge)
     }
    }}
   }
  }
  Image(b.asImageBitmap(),t[0],Modifier.fillMaxWidth().aspectRatio(1055f/1491f))
  if(!visualDetail){
   Button(enabled=!busy&&!exportBusy,onClick={chooseExport(r,false)}){Text(t[3])}
   Button(enabled=!busy&&!exportBusy,onClick={chooseExport(r,true)}){Text(t[4])}
   Button(enabled=!busy&&!exportBusy,onClick={share(false)}){Text(t[5])}
   Button(enabled=!busy&&!exportBusy,onClick={share(true)}){Text(t[6])}
  }
  if(s.role=="owner"&&r.getString("number").startsWith("LY-RCP-")){Button(enabled=!busy,onClick={mailConfirm=true}){Text(mail[0])};if(mailConfirm){Text(mail[1]);Button(enabled=!busy,onClick={queueMail()}){Text(mail[0])};OutlinedButton(onClick={mailConfirm=false}){Text("×")}};if(mailQueued)Text(mail[2])}}
 if(!dockedDetail||!visualDetail)exportFeedback()
 if(failed)Text(t[7],color=MaterialTheme.colorScheme.error)
 }
 if(dockedDetail&&visualDetail){
  Column(Modifier.fillMaxSize()){
   Column(Modifier.weight(1f).fillMaxWidth().testTag("receipt-detail-scroll").verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(4.dp)){
    archiveBody()
   }
   record?.takeIf{image!=null}?.let{doc->
    Surface(Modifier.fillMaxWidth().testTag("receipt-detail-dock"),color=MaterialTheme.colorScheme.surfaceContainer){
     Column(Modifier.fillMaxWidth().padding(vertical=6.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){exportFeedback();primaryPdfActions(doc)}
    }
   }
  }
 }else archiveBody()
}

@Composable internal fun ReceiptHistory(api:LoyableAuth,s:NativeSession,locale:String,storyVisible:Boolean=true){
 val t=when(locale){
  "en"->listOf("Document history","Show documents","Next page","Previous page","No documents yet","Couldn’t load documents","Refresh","Try again")
  "ff-CM"->listOf("Aslol ɗereeji","Hollu ɗereeji","Yeeso","Caggal","Alaa ɗereeji","Heɓotaako","Hesɗitin","Fuɗɗito")
  else->listOf("Historique des justificatifs","Afficher mes justificatifs","Page suivante","Page précédente","Aucun justificatif pour le moment","Impossible de charger les justificatifs","Actualiser","Réessayer")
 }
 val scope=rememberCoroutineScope()
 var rows by remember(s){mutableStateOf<org.json.JSONArray?>(null)}
 var offset by remember(s){mutableIntStateOf(0)}
 var busy by remember(s){mutableStateOf(false)}
 var failed by remember(s){mutableStateOf(false)}
 var requestedOffset by remember(s){mutableIntStateOf(0)}
 var started by remember(s){mutableStateOf(false)}
 fun load(n:Int){
  if(busy)return
  started=true;busy=true;failed=false;requestedOffset=n
  scope.launch(Dispatchers.Main.immediate){
   try{rows=withContext(Dispatchers.IO){api.receiptHistory(s,n)};offset=n}
   catch(e:CancellationException){throw e}
   catch(_:Exception){failed=true}
   finally{busy=false}
  }
 }
 // Only fetch automatically when the tenant's document panel is visible.
 LaunchedEffect(s,storyVisible){if(storyVisible&&s.role=="tenant"&&!started)load(0)}
 Row(Modifier.fillMaxWidth(),verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){
  Box(Modifier.weight(1f)){LivingSectionTitle(t[0],compact=true)}
  if(rows!=null&&!failed)TextButton(enabled=!busy,onClick={load(0)},
   modifier=Modifier.heightIn(min=48.dp).testTag("rent-receipt-history-refresh")){Text(t[6])}
 }
 if(busy){
  if(rows==null)LivingListSkeleton()
  else LinearProgressIndicator(Modifier.fillMaxWidth().testTag("rent-receipt-history-loading"))
 }
 if(failed){
  Surface(Modifier.fillMaxWidth().testTag("rent-receipt-history-error"),shape=MaterialTheme.shapes.medium,
   color=MaterialTheme.colorScheme.errorContainer,contentColor=MaterialTheme.colorScheme.onErrorContainer){
   Column(Modifier.padding(horizontal=12.dp,vertical=8.dp)){
    Text(t[5],style=MaterialTheme.typography.bodyMedium)
    TextButton(onClick={load(requestedOffset)},modifier=Modifier.heightIn(min=48.dp)){Text(t[7])}
   }
  }
 }else if(rows==null&&!busy){
  Button(enabled=!busy,onClick={load(0)}){Text(t[1])}
 }
 rows?.let{items->
  if(items.length()==0&&!failed&&!busy){
   Surface(Modifier.fillMaxWidth().testTag("rent-receipt-history-empty"),shape=MaterialTheme.shapes.medium,
    color=MaterialTheme.colorScheme.surfaceVariant,contentColor=MaterialTheme.colorScheme.onSurfaceVariant){
    Text(t[4],Modifier.padding(horizontal=12.dp,vertical=10.dp),style=MaterialTheme.typography.bodyMedium)
   }
  }
  for(i in 0 until items.length()){
   val r=items.getJSONObject(i)
   key(r.getString("lookup_id")){ReceiptStoryCard(api,s,locale,r,storyVisible)}
  }
  if(offset>0)TextButton(enabled=!busy,onClick={load(offset-50)},modifier=Modifier.heightIn(min=48.dp)){Text(t[3])}
  if(items.length()==50)TextButton(enabled=!busy,onClick={load(offset+50)},modifier=Modifier.heightIn(min=48.dp)){Text(t[2])}
 }
}
