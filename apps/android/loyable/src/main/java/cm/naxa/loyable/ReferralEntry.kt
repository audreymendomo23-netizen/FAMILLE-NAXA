package cm.naxa.loyable
import android.graphics.Bitmap
import android.graphics.Color
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
internal object ReferralEntry{
 private val code=Regex("LYR-[A-F0-9]{24}")
 private const val BASE="https://loyable.naxa.cm/parrainage?ref="
 fun parse(value:String):String?=value.removePrefix(BASE).takeIf{value.startsWith(BASE)&&code.matches(it)}
 fun link(value:String):String{require(code.matches(value));return BASE+value}
 fun matrix(value:String)=QRCodeWriter().encode(link(value),BarcodeFormat.QR_CODE,256,256)
 fun bitmap(value:String):Bitmap{val m=matrix(value);return Bitmap.createBitmap(IntArray(m.width*m.height){i->if(m[i%m.width,i/m.width])Color.BLACK else Color.WHITE},m.width,m.height,Bitmap.Config.ARGB_8888)}
}
