package cm.naxa.bootik

import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import org.json.JSONObject
import java.util.UUID

internal fun bootikDocumentVerificationUri(record:JSONObject):String?{
 val signature=record.optJSONObject("signature")?:return null
 if(record.opt("fiscal")!=false||signature.isNull("signed_at")||signature.optString("signed_at").isBlank())return null
 val order=record.optString("order_id");val no=record.optString("document_no")
 if(runCatching{UUID.fromString(order).toString()!=order}.getOrDefault(true))return null
 if(!no.matches(Regex("[A-Za-z0-9_-]{1,80}")))return null
 val expected="bootik://verification/bon/$order/$no"
 return expected.takeIf{it==record.optString("verification_uri")}
}

/** Only locally renders the server-issued allowlisted URI. No network or public lookup. */
internal fun bootikDocumentQrBitmap(record:JSONObject):Bitmap?{
 val uri=bootikDocumentVerificationUri(record)?:return null
 val size=256
 val matrix=QRCodeWriter().encode(uri,BarcodeFormat.QR_CODE,size,size)
 val pixels=IntArray(size*size){i->if(matrix[i%size,i/size])android.graphics.Color.BLACK else android.graphics.Color.WHITE}
 return Bitmap.createBitmap(pixels,size,size,Bitmap.Config.ARGB_8888)
}

@Composable
internal fun BootikDocumentQr(record:JSONObject){
 val uri=bootikDocumentVerificationUri(record)
 val bitmap=remember(uri){if(uri!=null)runCatching{bootikDocumentQrBitmap(record)?.asImageBitmap()}.getOrNull() else null}
 if(bitmap!=null)Column{
  Image(bitmap,"QR du bon à vérifier dans BOOTIK",Modifier.size(130.dp).testTag("bootik-logistics-qr"))
  Text("Vérification réservée aux comptes BOOTIK autorisés.")
 }
}
