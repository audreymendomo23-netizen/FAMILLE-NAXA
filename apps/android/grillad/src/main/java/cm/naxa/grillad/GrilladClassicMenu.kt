package cm.naxa.grillad

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import org.json.JSONObject
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import android.util.Base64
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import java.io.ByteArrayOutputStream
import java.io.ByteArrayInputStream
import android.graphics.Matrix
import android.media.ExifInterface
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.compose.ui.platform.testTag

internal data class MenuLine(val name:String,val family:String,val price:Long,val available:Boolean)
internal data class MenuDocument(val title:String,val site:String,val items:List<MenuLine>,val photos:Boolean,val accent:Int,val logo:String?,val cover:String?,val publicUrl:String?)
private fun menuLines(items:List<JSONObject>)=items.mapNotNull{
 val family=it.optString("family");val price=it.optLong("price",-1);val name=it.optString("name")
 if(family !in families||price<=0||name.isBlank()||!it.optBoolean("active",true))null
 else MenuLine(name,family,price,it.optLong("remaining",0)>0)
}
// Same bounded JPEG format as Web; no arbitrary file URI or metadata is sent to the server.
internal fun normalizeGrilladMenuMedia(bytes:ByteArray,logo:Boolean):String {
 require(bytes.size in 1..10*1024*1024)
 val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
 BitmapFactory.decodeByteArray(bytes,0,bytes.size,bounds)
 require(bounds.outMimeType in listOf("image/jpeg","image/png","image/webp"))
 require(bounds.outWidth in 1..12000&&bounds.outHeight in 1..12000)
 var sample=1
 while(maxOf(bounds.outWidth,bounds.outHeight)/sample>2048)sample*=2
 val decoded=BitmapFactory.decodeByteArray(bytes,0,bytes.size,BitmapFactory.Options().apply{inSampleSize=sample})?:error("Image invalide")
 val orientation=runCatching{ExifInterface(ByteArrayInputStream(bytes)).getAttributeInt(ExifInterface.TAG_ORIENTATION,ExifInterface.ORIENTATION_NORMAL)}.getOrDefault(ExifInterface.ORIENTATION_NORMAL)
 val source=try{
  val transform=Matrix()
  when(orientation){
   ExifInterface.ORIENTATION_FLIP_HORIZONTAL->transform.setScale(-1f,1f)
   ExifInterface.ORIENTATION_ROTATE_180->transform.setRotate(180f)
   ExifInterface.ORIENTATION_FLIP_VERTICAL->transform.setScale(1f,-1f)
   ExifInterface.ORIENTATION_TRANSPOSE->{transform.setRotate(90f);transform.postScale(-1f,1f)}
   ExifInterface.ORIENTATION_ROTATE_90->transform.setRotate(90f)
   ExifInterface.ORIENTATION_TRANSVERSE->{transform.setRotate(-90f);transform.postScale(-1f,1f)}
   ExifInterface.ORIENTATION_ROTATE_270->transform.setRotate(-90f)
  }
  if(transform.isIdentity)decoded else Bitmap.createBitmap(decoded,0,0,decoded.width,decoded.height,transform,true).also{if(it!==decoded)decoded.recycle()}
 }catch(e:Exception){decoded.recycle();throw e}
 try{
  val w=if(logo)384 else 768;val h=if(logo)384 else 432
  val target=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888)
  try{
   val canvas=Canvas(target);canvas.drawColor(Color.WHITE)
   val scale=if(logo)minOf(w.toFloat()/source.width,h.toFloat()/source.height)else maxOf(w.toFloat()/source.width,h.toFloat()/source.height)
   val dw=source.width*scale;val dh=source.height*scale
   canvas.drawBitmap(source,null,RectF((w-dw)/2,(h-dh)/2,(w+dw)/2,(h+dh)/2),Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
   for(quality in listOf(84,70,52,36)){
    val out=ByteArrayOutputStream()
    check(target.compress(Bitmap.CompressFormat.JPEG,quality,out))
    val data="data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP)
    if(data.length<=340000)return data
   }
   error("Image trop volumineuse")
  }finally{target.recycle()}
 }finally{source.recycle()}
}
private fun readGrilladMenuMedia(context:Context,uri:Uri):ByteArray {
 require(context.contentResolver.getType(uri) in listOf("image/jpeg","image/png","image/webp"))
 return context.contentResolver.openInputStream(uri)?.use{input->
  val out=ByteArrayOutputStream();val buffer=ByteArray(8192)
  while(true){val n=input.read(buffer);if(n<0)break;require(out.size()+n<=10*1024*1024);out.write(buffer,0,n)}
  out.toByteArray()
 }?:error("Image indisponible")
}
@Composable internal fun GrilladClassicMenu(site:String,items:List<JSONObject>,enabled:Boolean,tr:(String)->String,owner:Boolean=false,request:suspend (JSONObject)->JSONObject){
 val context=LocalContext.current
 var open by remember{mutableStateOf(false)};var title by remember{mutableStateOf("Carte des grillades")}
 var photos by remember{mutableStateOf(true)};var accent by remember{mutableIntStateOf(0xFFC2410C.toInt())}
 val scope=rememberCoroutineScope()
 var revision by remember{mutableStateOf<Long?>(null)};var published by remember{mutableStateOf<Long?>(null)};var slug by remember{mutableStateOf<String?>(null)};var savedDesign by remember{mutableStateOf<JSONObject?>(null)}
 var logo by remember{mutableStateOf<String?>(null)};var cover by remember{mutableStateOf<String?>(null)}
 var saving by remember{mutableStateOf(false)};var status by remember{mutableStateOf("")}
 var importing by remember{mutableStateOf(false)};var loadingDesign by remember{mutableStateOf(false)}
 fun importMedia(uri:Uri?,isLogo:Boolean){if(uri==null||!owner||saving||importing||loadingDesign)return;importing=true;status="";scope.launch{try{val data=withContext(Dispatchers.IO){normalizeGrilladMenuMedia(readGrilladMenuMedia(context,uri),isLogo)};if(isLogo)logo=data else cover=data;status="Image prête dans le brouillon."}catch(e:CancellationException){throw e}catch(_:Exception){status="Image refusée. Choisissez un JPEG, PNG ou WebP valide de moins de 10 Mo."}finally{importing=false}}}
 val logoPicker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){importMedia(it,true)}
 val coverPicker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){importMedia(it,false)}
 fun applyServer(v:JSONObject,load:Boolean){
  revision=v.optLong("revision",-1).takeIf{it>=0}
  published=if(v.isNull("published_revision"))null else v.optLong("published_revision")
  slug=v.optString("public_slug").takeIf{it.matches(Regex("[a-fA-F0-9-]{36}"))};savedDesign=v.optJSONObject("draft")
  if(load)v.optJSONObject("draft")?.let{d->title=d.optString("title","Carte des grillades");photos=d.optBoolean("photos",true);accent=runCatching{android.graphics.Color.parseColor(d.optString("accent"))}.getOrDefault(0xFFC2410C.toInt());logo=if(d.isNull("logo"))null else d.optString("logo");cover=if(d.isNull("cover"))null else d.optString("cover")}
 }
 LaunchedEffect(open){if(open){loadingDesign=true;revision=null;status="";try{applyServer(request(obj("action" to "menu_design_read")),true)}catch(e:CancellationException){throw e}catch(_:Exception){status="Serveur indisponible : aperçu local uniquement."}finally{loadingDesign=false}}}
 fun currentDesign()=obj("title" to title.trim().ifBlank{"Carte des grillades"},"accent" to String.format(java.util.Locale.ROOT,"#%06X",accent and 0xFFFFFF),"photos" to photos,"logo" to (logo?:JSONObject.NULL),"cover" to (cover?:JSONObject.NULL))
 val directLink=slug?.let{"https://grillad.pages.dev/#menu="+it}
 val matchesPublication=revision!=null&&revision==published&&savedDesign?.let{d->val current=currentDesign();d.optString("title")==current.optString("title")&&d.optString("accent").equals(current.optString("accent"),ignoreCase=true)&&d.optBoolean("photos")==photos&&d.optString("logo")==current.optString("logo")&&d.optString("cover")==current.optString("cover")}==true
 var pending by remember{mutableStateOf<MenuDocument?>(null)};var result by remember{mutableStateOf("")}
 val launcher=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")){uri->
  val doc=pending;pending=null
  if(uri!=null&&doc!=null)scope.launch{try{withContext(Dispatchers.IO){writeClassicMenu(context,uri,doc)};result="Carte PDF enregistrée"}catch(e:CancellationException){throw e}catch(_:Exception){result="Export PDF impossible"}}
 }
 OutlinedButton({open=!open},enabled=enabled&&!saving&&!importing&&!loadingDesign,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){Text(if(open)"Fermer la carte classique"else"Voir la carte classique")}
 if(open){
  val lines=menuLines(items)
  GrilladRecord{
   Text("Personnalisation de la carte — aucun prix ni stock modifié.",style=MaterialTheme.typography.bodySmall)
   OutlinedTextField(title,{title=it.take(80)},enabled=!loadingDesign&&!saving,modifier=Modifier.fillMaxWidth(),label={Text("Titre de la carte")})
   Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(8.dp)){listOf(0xFFC2410C.toInt() to "Braise",0xFF251A12.toInt() to "Charbon",0xFF775A18.toInt() to "Doré").forEach{(color,label)->FilterChip(selected=accent==color,onClick={accent=color},enabled=!loadingDesign&&!saving,label={Text(label)})}}
   Row{Checkbox(photos,{photos=it},enabled=!loadingDesign&&!saving);Text("Photos de référence",modifier=Modifier.padding(top=12.dp))}
   if(owner){
    OutlinedButton({logoPicker.launch("image/*")},enabled=enabled&&!saving&&!importing&&!loadingDesign,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.menu.logo.import")){Text("Importer le logo")}
    if(logo!=null)TextButton({logo=null},enabled=enabled&&!saving&&!importing&&!loadingDesign){Text("Retirer le logo")}
    OutlinedButton({coverPicker.launch("image/*")},enabled=enabled&&!saving&&!importing&&!loadingDesign,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.menu.cover.import")){Text("Importer la couverture")}
    if(cover!=null)TextButton({cover=null},enabled=enabled&&!saving&&!importing&&!loadingDesign){Text("Retirer la couverture")}
   }
   if(owner&&revision!=null){
    Text("Version "+revision+" · "+(published?.let{"Publication "+it}?:"Non publiée"))
    listOf(false,true).forEach{publish->OutlinedButton({
     val expected=revision?:return@OutlinedButton
     saving=true;status=""
     scope.launch{try{
      val design=currentDesign()
      val v=request(obj("action" to "menu_design_write","revision" to expected,"publish" to publish,"design" to design))
      check(v.optLong("revision")==expected+1);applyServer(v,false);status=if(publish)"Design publié." else "Brouillon enregistré."
     }catch(e:CancellationException){throw e}catch(_:Exception){revision=null;status="Enregistrement non confirmé. Rouvrez la carte."}finally{saving=false}}
    },enabled=enabled&&!saving&&!importing&&!loadingDesign,modifier=Modifier.fillMaxWidth()){Text(if(publish)"Publier le design" else "Enregistrer le brouillon")}}
   }
   if(owner&&published!=null){
    OutlinedButton({saving=true;scope.launch{try{val v=request(obj("action" to "menu_public_toggle","enabled" to (slug==null)));applyServer(v,false);status=if(slug!=null)"Lien public activé." else "Lien révoqué."}catch(e:CancellationException){throw e}catch(_:Exception){status="Modification du lien non confirmée."}finally{saving=false}}},enabled=enabled&&!saving&&!importing&&!loadingDesign,modifier=Modifier.fillMaxWidth()){Text(if(slug==null)"Activer le lien public autonome" else "Révoquer le lien public")}
   }
   if(directLink!=null)OutlinedButton({context.startActivity(android.content.Intent.createChooser(android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT,directLink),"Partager la carte"))},enabled=!saving,modifier=Modifier.fillMaxWidth()){Text("Partager la carte publiée")}
   if(directLink!=null&&!matchesPublication)Text("Le QR du menu publié n’est ajouté au PDF que lorsque l’aperçu correspond à la version publiée.",style=MaterialTheme.typography.bodySmall)
   if(status.isNotBlank())Text(status)
   listOf(cover to false,logo to true).forEach{(src,isLogo)->if(src!=null){val bm=remember(src){runCatching{val bytes=Base64.decode(src.substringAfter(","),Base64.DEFAULT);BitmapFactory.decodeByteArray(bytes,0,bytes.size)?.asImageBitmap()}.getOrNull()};if(bm!=null)Image(bm,contentDescription=if(isLogo)"Logo de l’établissement" else "Couverture de la carte",modifier=if(isLogo)Modifier.size(80.dp) else Modifier.fillMaxWidth().height(140.dp),contentScale=ContentScale.Fit)}}
   Text(title.ifBlank{"Carte des grillades"},style=MaterialTheme.typography.headlineSmall)
   Text(site)
   if(lines.isEmpty())Text("Aucun article à afficher.")
   families.forEach{family->val group=lines.filter{it.family==family};if(group.isNotEmpty()){
    GrilladSectionTitle(tr(family),compact=true)
    group.forEach{line->Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
     if(photos)GrilladMenuPhoto(line.name,tr)
     Column(Modifier.weight(1f)){Text(line.name,style=MaterialTheme.typography.titleMedium);Text(line.price.toString()+" FCFA");Text(if(line.available)"Disponible" else "Indisponible",style=MaterialTheme.typography.bodySmall)}
    }}
   }}
   Text("Prix et disponibilités à la date d’export. Confirmation du vendeur requise. QR public uniquement depuis un lien partenaire autorisé.",style=MaterialTheme.typography.bodySmall)
   Button({pending=MenuDocument(title.ifBlank{"Carte des grillades"},site,lines,photos,accent,logo,cover,directLink.takeIf{matchesPublication});launcher.launch("grillad-carte.pdf")},enabled=enabled&&!saving&&!importing&&!loadingDesign&&lines.isNotEmpty(),modifier=Modifier.fillMaxWidth().heightIn(min=52.dp)){Text("Exporter la carte PDF")}
   if(result.isNotEmpty())Text(result)
  }
 }
}
internal fun writeClassicMenu(context:Context,uri:Uri,doc:MenuDocument){
 val pdf=PdfDocument()
 val paint=Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
 var pageNumber=0
 var page:PdfDocument.Page?=null
 var y=0f
 fun line(text:String,x:Float,baseline:Float,size:Float=12f,bold:Boolean=false,color:Int=0xFF251A12.toInt()){
  paint.color=color;paint.textSize=size;paint.typeface=Typeface.create("sans-serif",if(bold)Typeface.BOLD else Typeface.NORMAL)
  page!!.canvas.drawText(text.replace(Regex("[\\r\\n\\t]")," "),x,baseline,paint)
 }
 fun next(){page?.let{pdf.finishPage(it)};pageNumber++;page=pdf.startPage(PdfDocument.PageInfo.Builder(595,842,pageNumber).create());line("GRILLAD",40f,42f,14f,true,doc.accent);line(doc.title.take(68),40f,66f,18f,true);line(doc.site.take(80),40f,85f);paint.color=doc.accent;page!!.canvas.drawRect(40f,96f,555f,99f,paint);y=122f}
 try{
  next()
  listOf(doc.cover to false,doc.logo to true).forEach{(src,logo)->if(src!=null){
   val bitmap=runCatching{val bytes=Base64.decode(src.substringAfter(","),Base64.DEFAULT);BitmapFactory.decodeByteArray(bytes,0,bytes.size)}.getOrNull()
   if(bitmap!=null){try{val ratio=minOf((if(logo)90f else 515f)/bitmap.width,(if(logo)75f else 140f)/bitmap.height);val w=bitmap.width*ratio;val h=bitmap.height*ratio;page!!.canvas.drawBitmap(bitmap,null,RectF(40f,y,40f+w,y+h),paint);y+=h+12f}finally{bitmap.recycle()}}
  }}
  families.forEach{family->val group=doc.items.filter{it.family==family};if(group.isNotEmpty()){
   if(y>700)next();line(family,40f,y,15f,true,doc.accent);y+=24
   group.forEach{item->
    val ref=if(doc.photos)grilladReference(item.name)else null
    val rowHeight=94f
    if(y+rowHeight>785)next()
    var left=40f
    if(ref!=null){val bm=BitmapFactory.decodeResource(context.resources,ref.res)
     if(bm!=null){try{val ratio=minOf(100f/bm.width,65f/bm.height);val w=bm.width*ratio;val h=bm.height*ratio;page!!.canvas.drawBitmap(bm,null,RectF(40f,y,40f+w,y+h),paint)}finally{bm.recycle()}}
     line(ref.credit.take(65),40f,y+78,7f);left=155f
    }
    item.name.chunked(40).take(4).forEachIndexed{i,s->line(s,left,y+14+i*13,11f,true)}
    line(item.price.toString()+" FCFA",left,y+68f,12f,true)
    line(if(item.available)"Disponible"else"Indisponible",440f,y+14,10f)
    y+=rowHeight;paint.color=0xFFE0DDDA.toInt();page!!.canvas.drawRect(40f,y-4,555f,y-3,paint)
   }
  }}
  if(doc.photos){val credits=doc.items.mapNotNull{grilladReference(it.name)}.distinctBy{it.res};if(credits.isNotEmpty()){if(y+45>785)next();line("Crédits photographiques — références illustratives",40f,y,12f,true);y+=22f;credits.forEach{ref->listOf(ref.credit,ref.source,ref.licenseUrl,"Référence illustrative ; redimensionnement / WebP ; détourage si applicable").flatMap{it.chunked(100)}.forEach{s->if(y>780)next();line(s,40f,y,8f);y+=12f};y+=8f}}}
  doc.publicUrl?.let{url->
   if(y+165>785)next()
   val matrix=com.google.zxing.qrcode.QRCodeWriter().encode(url,com.google.zxing.BarcodeFormat.QR_CODE,128,128,mapOf(com.google.zxing.EncodeHintType.MARGIN to 4,com.google.zxing.EncodeHintType.ERROR_CORRECTION to com.google.zxing.qrcode.decoder.ErrorCorrectionLevel.M))
   val size=128f;val step=size/matrix.width
   paint.color=android.graphics.Color.WHITE;page!!.canvas.drawRect(40f,y,40f+size,y+size,paint)
   paint.color=android.graphics.Color.BLACK
   for(row in 0 until matrix.height)for(col in 0 until matrix.width)if(matrix[col,row])page!!.canvas.drawRect(40f+col*step,y+row*step,40f+(col+1)*step,y+(row+1)*step,paint)
   y+=size+12f;line("Scannez pour consulter la carte publiée actualisée.",40f,y,10f);y+=15f
  }
  if(y+55>790)next()
  line("Prix et disponibilités à la date d’export ; confirmation du vendeur requise.",40f,y+16,10f)
  line(java.time.ZonedDateTime.now(java.time.ZoneId.of("Africa/Douala")).toLocalDateTime().toString(),40f,y+32,10f)
  page?.let{pdf.finishPage(it)};page=null
  context.contentResolver.openOutputStream(uri)?.use{pdf.writeTo(it)}?:error("Fichier indisponible")
 }finally{page?.let{runCatching{pdf.finishPage(it)}};pdf.close()}
}
