package cm.naxa.zipple
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
class ZippleOfflineIntentInstrumentedTest {
 @Test fun exactPayloadContract() {
  val expense="""{"category":"rent","label":"Test","method":"cash","amount_xaf":1500,"reference":"R1","expense_date":"2026-12-08"}"""
  val fixtures=mapOf("produce" to """{"item_id":"item","servings":5,"expected_version":2}""","lot_receive" to """{"ingredient_id":"i","label":"L1","supplier":"Supplier","qty_milli":1000,"cost_xaf":500,"expires_on":null}""","count_lot" to """{"lot_id":"l","expected_milli":1000,"counted_milli":900,"reason":"Counted stock"}""","expense_record" to expense,"expense_submit" to expense)
  for((action,raw) in fixtures){
   ZippleOfflinePolicy.validate(action,JSONObject(raw))
   assertTrue(runCatching{ZippleOfflinePolicy.validate(action,JSONObject(raw).put("access_token","test-only"))}.isFailure)
   assertTrue(runCatching{ZippleOfflinePolicy.validate(action,JSONObject())}.isFailure)
  }
  assertTrue(runCatching{ZippleOfflinePolicy.validate("count_lot",JSONObject(fixtures.getValue("count_lot")).put("counted_milli",1001))}.isFailure)
  assertTrue(runCatching{ZippleOfflinePolicy.validate("expense_record",JSONObject(expense).put("expense_date","2026-02-30"))}.isFailure)
  assertTrue(runCatching{ZippleOfflinePolicy.validate("guest_order_create",JSONObject())}.isFailure)
  assertTrue(runCatching{ZippleOfflinePolicy.validate("payment_confirm",JSONObject())}.isFailure)
 }
}
