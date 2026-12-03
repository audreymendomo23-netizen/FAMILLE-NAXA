package cm.naxa.loyable
import android.content.Context
import android.graphics.*
import android.graphics.pdf.PdfDocument
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.BarcodeFormat
import java.io.OutputStream
import java.security.MessageDigest
internal object LandlordSticker{
 const val HASH="cd89d1d379c9a766c0a7c5d8ecddbaefbd330c23bcbfa5f373ac67405bf193c0"
 const val ASSET="loyable-sticker-v2.png"
 fun compose(context:Context,link:String,mode:String="unconfirmed",name:String?=null):Bitmap{
  require(mode in setOf("owner","naxa","unconfirmed")&&if(mode=="owner")!name.isNullOrBlank()&&name.length<=160 else name==null)
  require(TenantEntry.landlordCode(link)!=null)
  val bytes=context.assets.open(ASSET).use{it.readBytes()}
  require(MessageDigest.getInstance("SHA-256").digest(bytes).joinToString(""){"%02x".format(it.toInt() and 255)}==HASH)
  val source=requireNotNull(BitmapFactory.decodeByteArray(bytes,0,bytes.size));require(source.width==1055&&source.height==1491)
  val out=requireNotNull(source.copy(Bitmap.Config.ARGB_8888,true));source.recycle()
  val canvas=Canvas(out);val paint=Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply{color=Color.WHITE}
  val logo=context.assets.open("loyable-brand-2026.png").use{requireNotNull(BitmapFactory.decodeStream(it))}
  val naxa=context.assets.open("naxa-sticker-logo.png").use{requireNotNull(BitmapFactory.decodeStream(it))}
  require(logo.width>0&&logo.height>0&&naxa.width==680&&naxa.height==172)
  canvas.drawRect(285f,10f,780f,138f,paint)
  val logoScale=minOf(465f/logo.width,124f/logo.height);val logoW=logo.width*logoScale;val logoH=logo.height*logoScale;canvas.drawBitmap(logo,null,RectF(300f+(465f-logoW)/2,12f+(124f-logoH)/2,300f+(465f+logoW)/2,12f+(124f+logoH)/2),paint)
  canvas.drawRoundRect(807f,1431f,1005f,1479f,12f,12f,paint)
  canvas.drawBitmap(naxa,null,RectF(827f,1436f,985f,1476f),paint)
  logo.recycle();naxa.recycle()
  if(mode=="owner"&&name!=null){paint.color=Color.rgb(7,84,73);paint.textSize=20f;paint.typeface=Typeface.create("sans-serif",Typeface.BOLD);paint.textAlign=Paint.Align.CENTER
   var label:String=name;while(paint.measureText(label)>650f&&label.length>1){val base=label.removeSuffix("…");label=base.dropLast(Character.charCount(base.codePointBefore(base.length))).trimEnd()+"…"}
   canvas.drawText(label,527f,239f-(paint.ascent()+paint.descent())/2,paint)
  }
  val m=QRCodeWriter().encode(link,BarcodeFormat.QR_CODE,436,436,mapOf(com.google.zxing.EncodeHintType.MARGIN to 4,com.google.zxing.EncodeHintType.ERROR_CORRECTION to com.google.zxing.qrcode.decoder.ErrorCorrectionLevel.M))
  require(m.width==436&&m.height==436)
  val pixels=IntArray(436*436){i->if(m[i%436,i/436])Color.BLACK else Color.WHITE}
  out.setPixels(pixels,0,436,309,599,436,436);return out
 }
 fun png(bitmap:Bitmap,out:OutputStream){check(bitmap.compress(Bitmap.CompressFormat.PNG,100,out))}
 fun pdf(bitmap:Bitmap,out:OutputStream){
  val doc=PdfDocument()
  try{val page=doc.startPage(PdfDocument.PageInfo.Builder(595,842,1).create());val scale=minOf(595f/bitmap.width,842f/bitmap.height);val w=bitmap.width*scale;val h=bitmap.height*scale;val left=(595f-w)/2;val top=(842f-h)/2;page.canvas.drawBitmap(bitmap,null,RectF(left,top,left+w,top+h),Paint());doc.finishPage(page);doc.writeTo(out)}finally{doc.close()}
 }
}
