package cm.naxa.cotiz
import org.junit.Test
import org.junit.Assert.*
import org.json.JSONObject
import java.io.ByteArrayOutputStream
class B2ReceiptPdfTest{
 @Test fun createsClosureReportWithArchivedBalance(){val r=JSONObject().put("id","fixture-closure").put("state","closed").put("cashbox_id","fixture-cash").put("from_date","2026-01-01").put("through_date","2026-01-31").put("report",JSONObject().put("documented_balance_xaf",350).put("custody",false));val out=ByteArrayOutputStream();writeCotizReceiptStream(out,r);assertTrue(out.toByteArray().decodeToString().startsWith("%PDF"));val lines=cotizReceiptLines(r);assertTrue(lines.any{it.contains("closure report")});assertTrue(lines.any{it.contains("documented_balance_xaf : 350")});assertTrue(lines.any{it.contains("custody : false")});assertTrue(lines.any{it.contains("2026-01-31")})}
 @Test fun createsLocalPdfWithDocumentaryStatus(){val r=JSONObject().put("id","fixture-receipt").put("state","reversed").put("amount_xaf",500).put("currency","XAF").put("due","2027-01-01").put("corrections",org.json.JSONArray().put(JSONObject().put("kind","reversal").put("amount_xaf",500)));val out=ByteArrayOutputStream();writeCotizReceiptStream(out,r);assertTrue(out.toByteArray().decodeToString().startsWith("%PDF"));assertTrue(cotizReceiptLines(r).any{it.contains("reversed")});assertTrue(cotizReceiptLines(r).any{it=="currency : XAF"});assertTrue(cotizReceiptLines(r).any{it=="due : 2027-01-01"});assertTrue(cotizReceiptLines(r).any{it.contains("reversal")});assertTrue(cotizReceiptLines(r).any{it.contains("no funds")})}
}
