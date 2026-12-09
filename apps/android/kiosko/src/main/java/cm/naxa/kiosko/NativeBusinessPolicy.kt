package cm.naxa.kiosko

// Display allowlist adapted from KIOSKO Web connected-business and SQL 0010.
object NativeBusinessPolicy {
 val sections=linkedMapOf("declarations" to "Déclarations opérateurs","products" to "Catalogue","suppliers" to "Fournisseurs","customers" to "Clients","staff" to "Personnel","planning" to "Planning","pay" to "Rémunérations","loyalty" to "Fidélité","expenses" to "Charges","commissions" to "Commissions","transfers" to "Transferts","journal" to "Journal")
 val fields=mapOf("declarations" to listOf("reference","kind","network","amount","observed_after","expected_after","commission_estimate","status","reason"),"products" to listOf("name","sku","price","stock"),"suppliers" to listOf("name"),"customers" to listOf("customer_id","name","outstanding","credit_limit","version"),"staff" to listOf("staff_id","name","present","version"),"planning" to listOf("starts_at","ends_at","status"),"pay" to listOf("kind","amount","status"),"loyalty" to listOf("rule_id","threshold_xaf","points_per_threshold","terms_version"),"expenses" to listOf("reference","amount","category"),"commissions" to listOf("reference","amount","network"),"transfers" to listOf("network","amount","status"),"journal" to listOf("kind","network","amount","status"))
 fun accepts(s:TreasuryScope,org:String,app:String,site:String,requested:String,returned:String,limit:Int,count:Int):Boolean =
  requested in sections && requested==returned && org==s.orgId && app==s.appId && site==s.siteId && limit in 1..100 && count in 0..limit
}
data class NativeBusinessRecords(val rows:List<Map<String,String>>,val truncated:Boolean)
