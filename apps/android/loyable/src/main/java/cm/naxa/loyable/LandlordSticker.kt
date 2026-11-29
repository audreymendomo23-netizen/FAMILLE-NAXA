package cm.naxa.loyable
import android.content.Context
import android.graphics.*
import android.graphics.pdf.PdfDocument
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.BarcodeFormat
import java.io.OutputStream
import java.security.MessageDigest
internal object LandlordSticker{
 const val HASH="e6f1ed0fe4c160428f9360e9ffbad32eab156231c2b45f8cab45be36eb6edf88"
 const val ASSET="loyable-sticker-v1.png"
 fun compose(context:Context,link:String):Bitmap{
  require(TenantEntry.landlordCode(link)!=null)
  val bytes=context.assets.open(ASSET).use{it.readBytes()}
  require(MessageDigest.getInstance("SHA-256").digest(bytes).joinToString(""){"%02x".format(it.toInt() and 255)}==HASH)
  val source=requireNotNull(BitmapFactory.decodeByteArray(bytes,0,bytes.size));require(source.width==1055&&source.height==1491)
  val out=requireNotNull(source.copy(Bitmap.Config.ARGB_8888,true));source.recycle()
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
