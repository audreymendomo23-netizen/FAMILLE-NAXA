package cm.naxa.cotiz
import android.graphics.pdf.PdfDocument
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import java.io.ByteArrayOutputStream
class B1KycPdfTest {
 @Test fun everyPageRendersAndTemporaryFileIsRemoved(){
  val ctx=InstrumentationRegistry.getInstrumentation().targetContext
  val bytes=ByteArrayOutputStream().use{out->val pdf=PdfDocument();try{for(i in 1..3){val p=pdf.startPage(PdfDocument.PageInfo.Builder(300+i*10,400,i).create());p.canvas.drawColor(android.graphics.Color.WHITE);pdf.finishPage(p)};pdf.writeTo(out)}finally{pdf.close()};out.toByteArray()}
  val before=ctx.cacheDir.list()?.filter{it.startsWith("cotiz-kyc-")}?.toSet()
  for(i in 0..2){val (bitmap,count)=renderCotizKycPdf(ctx.cacheDir,bytes,i);assertEquals(3,count);assertEquals(310+i*10,bitmap.width);bitmap.recycle()}
  assertTrue(runCatching{renderCotizKycPdf(ctx.cacheDir,bytes,3)}.isFailure)
  assertEquals(before,ctx.cacheDir.list()?.filter{it.startsWith("cotiz-kyc-")}?.toSet())
 }
}
