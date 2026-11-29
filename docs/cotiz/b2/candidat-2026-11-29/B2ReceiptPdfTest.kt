package cm.naxa.cotiz
import org.junit.Test
import org.junit.Assert.*
import org.json.JSONObject
import java.io.ByteArrayOutputStream
class B2ReceiptPdfTest{
 @Test fun createsLocalPdfWithDocumentaryStatus(){val r=JSONObject().put("id","fixture-receipt").put("state","reversed").put("amount_xaf",500).put("corrections",org.json.JSONArray().put(JSONObject().put("kind","reversal").put("amount_xaf",500)));val out=ByteArrayOutputStream();writeCotizReceiptStream(out,r);assertTrue(out.toByteArray().decodeToString().startsWith("%PDF"));assertTrue(cotizReceiptLines(r).any{it.contains("reversed")});assertTrue(cotizReceiptLines(r).any{it.contains("reversal")});assertTrue(cotizReceiptLines(r).any{it.contains("no funds")})}
}
