package cm.naxa.kiosko

data class BusinessWrite(val op:String,val id:String,val fields:Map<String,Any>)
object NativeBusinessWritePolicy{
 private val uuid=Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
 val sections=mapOf("products" to "create_product","suppliers" to "create_supplier","customers" to "create_customer","staff" to "create_staff_profile","expenses" to "declare_expense","commissions" to "declare_commission")
 val fields=mapOf("create_product" to listOf("p_sku","p_name","p_price"),"create_supplier" to listOf("p_name"),"create_customer" to listOf("p_name","p_limit"),"create_staff_profile" to listOf("p_name"),"declare_expense" to listOf("p_reference","p_amount","p_category"),"declare_commission" to listOf("p_reference","p_amount","p_network"))
 val resultIds=mapOf("create_product" to "product_id","create_supplier" to "supplier_id","create_customer" to "customer_id","create_staff_profile" to "staff_id","declare_expense" to "event_id","declare_commission" to "event_id")
 val resultFields=mapOf("p_sku" to "sku","p_name" to "name","p_price" to "price","p_limit" to "credit_limit","p_reference" to "reference","p_amount" to "amount","p_category" to "category","p_network" to "network")
 val numeric=setOf("p_price","p_limit","p_amount")
 fun prepare(op:String,id:String,input:Map<String,String>):BusinessWrite{
  require(uuid.matches(id)&&input.keys==fields[op]?.toSet())
  val f=input.mapValues{(k,v)->if(k in numeric){val n=v.toLongOrNull();require(v.matches(Regex("^[0-9]+$"))&&n!=null&&n in 0..9007199254740991L&&(k!="p_amount"||n>0));n}else{val x=v.trim();require(x.isNotEmpty()&&x.length<=100);if(k=="p_sku")x.uppercase(java.util.Locale.ROOT) else x}}
  require(f["p_network"]==null||f["p_network"] in listOf("OM","MTN"))
  require(f["p_category"]==null||f["p_category"] in listOf("rent","utilities","staff","transport","other"))
  return BusinessWrite(op,id,f)
 }
 fun accepts(s:TreasuryScope,c:BusinessWrite,r:Map<String,Any?>):Boolean{
  if(r["org_id"]!=s.orgId||r["app_id"]!=s.appId||r["site_id"]!=s.siteId||r["actor"]!=s.userId||r[resultIds[c.op]]!=c.id)return false
  if(c.op in listOf("declare_expense","declare_commission")&&r["status"]!="declared")return false
  return c.fields.all{(k,v)->val x=r[resultFields[k]];if(v is Long)(x is Long||x is Int)&&(x as Number).toLong()==v else x==v}
 }
}
