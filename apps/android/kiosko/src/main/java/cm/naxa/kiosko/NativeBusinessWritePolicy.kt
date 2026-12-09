package cm.naxa.kiosko

data class BusinessWrite(val op:String,val id:String,val fields:Map<String,Any>)
object NativeBusinessWritePolicy{
 private val uuid=Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
 val sections=mapOf("products" to "create_product","suppliers" to "create_supplier","customers" to "create_customer","staff" to "create_staff_profile","expenses" to "declare_expense","commissions" to "declare_commission")
 val fields=mapOf("declare_operation" to listOf("p_network","p_kind","p_amount","p_reference","p_observed","p_occurred"),"create_product" to listOf("p_sku","p_name","p_price"),"create_supplier" to listOf("p_name"),"create_customer" to listOf("p_name","p_limit"),"create_staff_profile" to listOf("p_name"),"declare_expense" to listOf("p_reference","p_amount","p_category"),"declare_commission" to listOf("p_reference","p_amount","p_network"),"post_credit" to listOf("p_customer","p_kind","p_amount","p_reference","p_version"),"post_attendance" to listOf("p_staff","p_kind","p_version"),"publish_shift" to listOf("p_staff","p_start","p_end","p_break"),"prepare_pay" to listOf("p_staff","p_kind","p_amount","p_ref"),"define_loyalty" to listOf("p_threshold","p_points","p_expiry","p_terms"),"record_loyalty_consent" to listOf("p_customer","p_rule","p_consent"))
 val resultIds=mapOf("declare_operation" to "event_id","create_product" to "product_id","create_supplier" to "supplier_id","create_customer" to "customer_id","create_staff_profile" to "staff_id","declare_expense" to "event_id","declare_commission" to "event_id","post_credit" to "event_id","post_attendance" to "event_id","publish_shift" to "shift_id","prepare_pay" to "event_id","define_loyalty" to "rule_id","record_loyalty_consent" to "event_id")
 val resultFields=mapOf("p_sku" to "sku","p_name" to "name","p_price" to "price","p_limit" to "credit_limit","p_reference" to "reference","p_amount" to "amount","p_category" to "category","p_network" to "network","p_customer" to "customer_id","p_staff" to "staff_id","p_kind" to "kind","p_version" to "expected_version","p_break" to "break_minutes","p_ref" to "reference","p_threshold" to "threshold_xaf","p_points" to "points_per_threshold","p_expiry" to "expiry_days","p_terms" to "terms_version","p_rule" to "rule_id","p_consent" to "consent","p_observed" to "observed_after")
 val numeric=setOf("p_observed","p_price","p_limit","p_amount","p_version","p_break","p_threshold","p_points","p_expiry")
 val choices=mapOf("declarations" to listOf("declare_operation"),"customers" to listOf("create_customer","post_credit"),"staff" to listOf("create_staff_profile","post_attendance"),"planning" to listOf("publish_shift"),"pay" to listOf("prepare_pay"),"loyalty" to listOf("define_loyalty","record_loyalty_consent"))
 fun actions(section:String)=choices[section]?:listOfNotNull(sections[section])
 fun sectionFor(op:String)= (choices.keys+sections.keys).first{op in actions(it)}
 fun prepare(op:String,id:String,input:Map<String,String>):BusinessWrite{
  require(uuid.matches(id)&&input.keys==fields[op]?.toSet())
  val f=input.mapValues{(k,v)->if(k in numeric){val n=v.toLongOrNull();require(v.matches(Regex("^[0-9]+$"))&&n!=null&&n in 0..9007199254740991L&&(k!="p_amount"||n>0));n}else if(k=="p_consent"){require(v=="true"||v=="false");v=="true"}else{val x=v.trim();require((x.isNotEmpty()||op=="declare_operation"&&k=="p_reference")&&x.length<=100);if(op=="declare_operation"&&k=="p_reference"){val y=x.uppercase(java.util.Locale.ROOT);require(y.isEmpty()||y.matches(Regex("^[A-Z0-9][A-Z0-9_-]{9,63}$"))&&!y.matches(Regex("^[0-9]+$")));y}else if(k=="p_sku")x.uppercase(java.util.Locale.ROOT) else x}}
  for(k in listOf("p_customer","p_staff","p_rule"))if(f.containsKey(k))require(uuid.matches(f[k].toString()))
  if(op=="declare_operation"){require(f["p_kind"] in listOf("deposit","withdrawal","supply","destock","c2c","airtime","bundle","bill","other"));java.time.OffsetDateTime.parse(f["p_occurred"].toString())}
  if(op=="post_credit")require(f["p_kind"] in listOf("credit","repay"))
  if(op=="post_attendance")require(f["p_kind"] in listOf("in","out"))
  if(op=="prepare_pay")require(f["p_kind"] in listOf("advance","bonus","commercial_commission"))
  if(op=="publish_shift"){require(java.time.OffsetDateTime.parse(f["p_end"].toString()).isAfter(java.time.OffsetDateTime.parse(f["p_start"].toString())))}
  require(f["p_network"]==null||f["p_network"] in listOf("OM","MTN"))
  require(f["p_category"]==null||f["p_category"] in listOf("rent","utilities","staff","transport","other"))
  return BusinessWrite(op,id,f)
 }
 fun accepts(s:TreasuryScope,c:BusinessWrite,r:Map<String,Any?>):Boolean{
  if(r["org_id"]!=s.orgId||r["app_id"]!=s.appId||r["site_id"]!=s.siteId||r["actor"]!=s.userId||r[resultIds[c.op]]!=c.id)return false
  if(c.op in listOf("declare_expense","declare_commission")&&r["status"]!="declared")return false
  val expected=when(c.op){"post_credit"->"declared";"publish_shift"->"published";"prepare_pay"->"prepared";"define_loyalty"->"candidate_no_award";else->null};if(expected!=null&&r["status"]!=expected)return false
  if(c.fields.containsKey("p_version")){val n=r["result_version"];if(n !is Number||n.toLong()!=(c.fields["p_version"] as Long)+1)return false}
  if(c.op=="publish_shift"){try{if(java.time.OffsetDateTime.parse(r["starts_at"].toString()).toInstant()!=java.time.OffsetDateTime.parse(c.fields["p_start"].toString()).toInstant()||java.time.OffsetDateTime.parse(r["ends_at"].toString()).toInstant()!=java.time.OffsetDateTime.parse(c.fields["p_end"].toString()).toInstant())return false}catch(e:Exception){return false}}
  if(c.op=="declare_operation"){if(r["operator_verified"]!=false||r["source"]!="manual_declaration"||r["status"] !in listOf("ready_for_review","needs_review","recorded_internal","rejected"))return false;try{if(java.time.OffsetDateTime.parse(r["occurred_at"].toString()).toInstant()!=java.time.OffsetDateTime.parse(c.fields["p_occurred"].toString()).toInstant())return false}catch(e:Exception){return false}}
  return c.fields.filterKeys{it !in listOf("p_start","p_end","p_occurred")}.all{(k,v)->val x=r[resultFields[k]];if(c.op=="declare_operation"&&k=="p_reference"&&v=="")x==null else if(v is Long)(x is Long||x is Int)&&(x as Number).toLong()==v else x==v}
 }
}
