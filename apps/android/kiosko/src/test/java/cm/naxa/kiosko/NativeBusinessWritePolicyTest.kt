package cm.naxa.kiosko
import org.junit.Test
import org.junit.Assert.*
class NativeBusinessWritePolicyTest{
 @Test fun exactReceipt(){val s=TreasuryScope("o","a","s","u");val id="11111111-1111-4111-8111-111111111111";val c=NativeBusinessWritePolicy.prepare("create_product",id,mapOf("p_sku" to " abc ","p_name" to "Article","p_price" to "2000"));val r=mapOf("org_id" to "o","app_id" to "a","site_id" to "s","actor" to "u","product_id" to id,"sku" to "ABC","name" to "Article","price" to 2000);assertTrue(NativeBusinessWritePolicy.accepts(s,c,r));assertFalse(NativeBusinessWritePolicy.accepts(s,c,r+("actor" to "other")));assertFalse(NativeBusinessWritePolicy.accepts(s,c,r+("price" to 2001)));assertEquals(6,NativeBusinessWritePolicy.sections.size)}
}
