package cm.naxa.zipple

import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import java.time.Instant

/**
 * Local synthetic transport ONLY copied into the isolated manual ALPHA build.
 * No network, no real account, no payment, no durable server receipt.
 */
internal object ZippleManualFixture {
 data class Profile(val id:String,val label:String,val space:String,val role:String,val ops:List<String> = emptyList(),val post:String?=null,val special:String?=null,val courier:Boolean=false,val multi:Boolean=false)
 private val restaurant=listOf(
  Profile("r-promoteur","Promoteur","restaurant","promoteur"),
  Profile("r-responsable","Responsable","restaurant","manager"),
  Profile("r-serveur","Serveur","restaurant","staff",listOf("server")),
  Profile("r-caisse","Caisse","restaurant","staff",listOf("cashier")),
  Profile("r-cuisine","Cuisine","restaurant","staff",post="kitchen"),
  Profile("r-bar","Bar","restaurant","staff",post="bar"),
  Profile("r-livreur","Livreur","restaurant","staff",courier=true),
  Profile("r-plonge","Plonge","restaurant","staff",special="plonge"),
  Profile("r-securite","Sécurité","restaurant","staff",special="security"),
  Profile("r-stock","Stocks","restaurant","staff",special="stock"),
  Profile("r-multisite","Multi-site","restaurant","promoteur",multi=true),
  Profile("r-comptable","Comptable","restaurant","staff",special="accountant"),
  Profile("r-commercial","Commercial","restaurant","staff",special="sales"))
 val profiles=restaurant+listOf(
  Profile("s-promoteur","Promoteur","snack_bar","promoteur"),
  Profile("s-responsable","Responsable","snack_bar","manager"),
  Profile("s-serveur","Serveur","snack_bar","staff",listOf("server")),
  Profile("s-caisse","Caisse","snack_bar","staff",listOf("cashier")),
  Profile("s-bar","Préparation Snack-Bar","snack_bar","staff",post="snack"),
  Profile("s-securite","Sécurité","snack_bar","staff",special="security"),
  Profile("s-stock","Stocks","snack_bar","staff",special="stock"),
  Profile("s-comptable","Comptable","snack_bar","staff",special="accountant"))
 private fun obj(vararg pairs:Pair<String,Any?>)=JSONObject().apply{pairs.forEach{(k,v)->put(k,v?:JSONObject.NULL)}}
 private fun arr(vararg items:Any)=JSONArray(items.toList())
 private fun site(space:String)=if(space=="restaurant")"demo-restaurant" else "demo-snack"
 private fun siteName(space:String)=if(space=="restaurant")"Restaurant démo" else "Snack démo"
 private data class Account(val profile:Profile,val token:String)
 private val sessions=mutableMapOf<String,Account>()
 private val itemsBySite=mutableMapOf<String,JSONArray>()
 private val ordersBySite=mutableMapOf<String,JSONArray>()
 private val requests=mutableMapOf<String,Pair<String,JSONObject>>()
 private val cashBySite=mutableMapOf<String,JSONObject>()
 private val cashReceipts=mutableMapOf<String,Pair<String,JSONObject>>()
 private data class GuestTable(val id:String,val mode:String,val organizer:String)
 private val guestTables=mutableMapOf<String,GuestTable>()
 private fun table(space:String)=guestTables[space]
 private fun validSpace(space:String){require(space in setOf("restaurant","snack_bar"))}
 private fun validGuest(guest:String){require(guest in setOf("A","B"))}
 private fun clone(o:JSONObject)=JSONObject(o.toString())
 private fun groupOrders(space:String,group:String)=rows(orders(space)).filter{it.optString("demo_group")==group}
 private fun options(row:JSONObject):List<String> = when(row.optString("name")){
  "Poulet braisé","Poisson braisé","Brochettes de bœuf"->listOf("Sans piment","Piment à part","Bien cuit")
  "Omelette"->listOf("Nature","Oignons","Tomates")
  "Salade composée"->listOf("Sauce à part","Sans oignon")
  else->listOf("Sans glaçons","Avec glaçons")
 }
 @Synchronized fun guestMenu(space:String):JSONArray{validSpace(space);return JSONArray(rows(items(space)).map{clone(it).put("options",JSONArray(options(it)))})}
 @Synchronized fun guestMode(space:String,guest:String,mode:String):String{
  validSpace(space);validGuest(guest);require(mode in setOf("M1","M2","M3"))
  val active=table(space)
  if(active!=null){require(active.mode==mode);return active.mode}
  guestTables[space]=GuestTable(UUID.randomUUID().toString(),mode,guest)
  return mode
 }
 @Synchronized fun guestState(space:String,guest:String):JSONObject{
  validSpace(space);validGuest(guest)
  val t=table(space)?:return obj("mode" to JSONObject.NULL,"can_order" to false,"orders" to JSONArray(),"total_xaf" to 0,"paid_xaf" to 0,"group_visible" to false)
  val all=groupOrders(space,t.id)
  val own=all.filter{it.optString("demo_guest")==guest}
  val visible=if(t.mode=="M3"&&t.organizer!=guest)emptyList() else own
  val bill=when(t.mode){"M1"->all;"M2"->own;else->if(t.organizer==guest)all else emptyList()}
  return obj("mode" to t.mode,"organizer" to (guest==t.organizer),"can_order" to (t.mode!="M3"||guest==t.organizer),"group_visible" to (t.mode!="M3"||guest==t.organizer),"orders" to JSONArray(visible.map{clone(it).removePrivateGuestFields()}),"total_xaf" to bill.sumOf{it.optLong("total_xaf")},"paid_xaf" to bill.filter{it.optBoolean("settled")}.sumOf{it.optLong("total_xaf")})
 }
 private fun JSONObject.removePrivateGuestFields():JSONObject{remove("demo_guest");remove("demo_group");return this}
 @Synchronized fun guestOrder(space:String,guest:String,key:String,lines:JSONArray):JSONObject{
  validSpace(space);validGuest(guest)
  val t=table(space)?:deny()
  if(t.mode=="M3"&&guest!=t.organizer)deny()
  val body=obj("request_id" to key,"channel" to "table","table_session_id" to "${site(space)}-session-1","lines" to lines)
  val row=createOrder(space,"guest:${t.id}:$guest",body,t.id,t.mode,guest)
  return clone(row).removePrivateGuestFields()
 }
 @Synchronized fun guestReset(space:String){
  validSpace(space);val t=table(space)?:return
  require(groupOrders(space,t.id).all{it.optBoolean("settled")})
  guestTables.remove(space)
 }
 private fun groupPayable(space:String):List<JSONObject>{
  val t=table(space)?:return emptyList()
  if(t.mode=="M2")return emptyList()
  return groupOrders(space,t.id).filter{!it.optBoolean("settled")}.takeIf{it.isNotEmpty()&&it.all{r->r.optString("status")=="served"}}?:emptyList()
 }
 @Synchronized fun demoGroupBill(session:Session,siteId:String):JSONObject{
  val p=sessions[session.token]?.profile?:deny()
  if(!session.permits(siteId)||(!manage(p)&&"cashier" !in p.ops))deny()
  val space=if(siteId==site(p.space))p.space else if(p.multi&&siteId==site("snack_bar"))"snack_bar" else deny()
  val rows=groupPayable(space)
  return obj("amount_xaf" to rows.sumOf{it.optLong("total_xaf")},"count" to rows.size,"mode" to table(space)?.mode,"cash_open" to cashBySite.containsKey(siteId))
 }
 @Synchronized fun demoGroupPay(session:Session,siteId:String,method:String,expected:Long,reference:String):JSONObject{
  val bill=demoGroupBill(session,siteId)
  if(!bill.optBoolean("cash_open")||bill.optInt("count")==0||bill.optLong("amount_xaf")!=expected||expected<=0)deny()
  if(method !in setOf("cash","orange_money","mtn_momo")||(method!="cash"&&reference.length<4))deny()
  val space=if(siteId==site("restaurant"))"restaurant" else "snack_bar"
  val rows=groupPayable(space);val receipt="DEMO-"+UUID.randomUUID().toString()
  rows.forEach{it.put("settled",true).put("demo_receipt",receipt).put("demo_payment_method",method)}
  val cash=cashBySite.getValue(siteId)
  if(method=="cash")cash.put("collected_xaf",cash.optLong("collected_xaf")+expected)
  return obj("receipt" to receipt,"amount_xaf" to expected)
 }
 private fun items(space:String)=itemsBySite.getOrPut(site(space)){
  val rows=if(space=="restaurant")listOf(Triple("Poulet braisé",4500,"kitchen"),Triple("Poisson braisé",5000,"kitchen"),Triple("Salade composée",2000,"kitchen"),Triple("Jus de gingembre",1500,"bar")) else listOf(Triple("Omelette",1500,"snack"),Triple("Brochettes de bœuf",2500,"snack"),Triple("Poisson braisé",4000,"snack"),Triple("Jus de mangue",1000,"snack"))
  JSONArray(rows.mapIndexed{i,v->obj("id" to "${site(space)}-item-$i","name" to v.first,"category" to if(v.first.startsWith("Jus"))"Boissons" else if(v.first.startsWith("Salade"))"Salades" else "Plats","post" to v.third,"price_xaf" to v.second,"available_qty" to 25,"active" to true)})
 }
 private fun orders(space:String)=ordersBySite.getOrPut(site(space)){JSONArray()}
 private fun tables(space:String)=arr(obj("id" to "${site(space)}-table-1","label" to "Table 1","kind" to "table","session_id" to "${site(space)}-session-1"),obj("id" to "${site(space)}-table-2","label" to "Table 2","kind" to "table","session_id" to JSONObject.NULL))
 private fun rows(x:JSONArray)=(0 until x.length()).mapNotNull{x.optJSONObject(it)}
 private fun manage(p:Profile)=p.role!="staff"
 private fun createOrder(space:String,actor:String,body:JSONObject,group:String?=null,mode:String?=null,guest:String?=null):JSONObject{
  val key=body.optString("request_id");if(key.isBlank())deny()
  val scopedKey="$actor:${site(space)}:$key";val fingerprint=body.toString();requests[scopedKey]?.let{if(it.first!=fingerprint)deny();return clone(it.second)}
  val channel=body.optString("channel");if(channel !in listOf("counter","takeaway","table"))deny()
  if(channel=="table"&&body.optString("table_session_id")!="${site(space)}-session-1")deny()
  val selected=rows(body.optJSONArray("lines")?:deny());if(selected.isEmpty()||selected.map{it.optString("item_id")}.distinct().size!=selected.size)deny()
  val lines=JSONArray();val updates=mutableListOf<Pair<JSONObject,Int>>();var total=0L
  for(l in selected){
   val row=rows(items(space)).firstOrNull{it.optString("id")==l.optString("item_id")&&it.optBoolean("active")}?:deny()
   val qty=l.optInt("qty");if(qty<1||qty>row.optInt("available_qty"))deny()
   val choice=l.optString("choice","");if(choice.isNotEmpty()&&choice !in options(row))deny()
   total+=row.optLong("price_xaf")*qty;updates.add(row to qty)
   val instructions=if(choice.isBlank())JSONArray() else arr(obj("qty" to qty,"note" to choice))
   lines.put(obj("item_id" to row.optString("id"),"name" to row.optString("name"),"qty" to qty,"post" to row.optString("post"),"state" to "received","instructions" to instructions))
  }
  updates.forEach{(row,qty)->row.put("available_qty",row.optInt("available_qty")-qty)}
  val o=obj("id" to UUID.randomUUID().toString(),"number" to (orders(space).length()+1),"status" to "received","channel" to channel,"table_session_id" to body.opt("table_session_id"),"total_xaf" to total,"lines" to lines,"settled" to false,"demo_group" to group,"demo_mode" to mode,"demo_guest" to guest)
  orders(space).put(o);requests[scopedKey]=fingerprint to clone(o);return clone(o)
 }
 private fun deny():Nothing=throw ZippleHttpException(403)
 @Synchronized fun request(endpoint:String,action:String,body:JSONObject,bearer:String?):JSONObject{
  if(endpoint=="https://127.0.0.1:1/zipple-n1"){
   if(action=="login"){
    val p=profiles.firstOrNull{"demo-"+it.id==body.optString("identifier")}?:deny()
    if(body.optString("password")!="123456")deny()
    val token="manual-alpha-"+UUID.randomUUID().toString();sessions[token]=Account(p,token)
    val spaces=if(p.multi)listOf(p.space,"snack_bar") else listOf(p.space)
    return obj("app_id" to "ZIPPLE","member_id" to "demo-"+p.id,"organization_id" to "demo-org","organization_name" to "ZIPPLE — DÉMONSTRATION","role" to p.role,"sites" to JSONArray(spaces.distinct().map{obj("id" to site(it),"name" to siteName(it))}),"expires_at" to System.currentTimeMillis()+8*60*60*1000L,"access_token" to token)
   }
   if(action=="logout"){bearer?.let{sessions.remove(it)};return JSONObject()}
   deny()
  }
  if(endpoint!="https://127.0.0.1:1/zipple-business")deny()
  val p=sessions[bearer]?.profile?:deny()
  val requested=body.optString("site_id");val space=if(requested==site(p.space))p.space else if(p.multi&&requested==site("snack_bar"))"snack_bar" else deny()
  val mode=obj("space" to space,"bar_enabled" to (space=="restaurant"),"delivery_enabled" to (space=="restaurant"))
  val canOrder=manage(p)||p.ops.any{it in listOf("server","cashier")}
  val data:Any=when(action){
   "experience_context"->obj("role" to p.role,"space" to space,"configured" to true,"business_access" to true,"operation_roles" to JSONArray(p.ops),"bar_enabled" to (space=="restaurant"),"delivery_enabled" to (space=="restaurant"))
   "snapshot"->{if(!canOrder)deny();obj("mode" to mode,"operation_roles" to JSONArray(p.ops),"items" to items(space),"orders" to orders(space),"tables" to tables(space),"cash_session" to cashBySite[requested],"server_now" to Instant.now().toString())}
   "station_snapshot"->{if(p.post==null&&!manage(p))deny();val posts=p.post?.let{listOf(it)}?:if(space=="restaurant")listOf("kitchen","bar")else listOf("snack");val lines=rows(orders(space)).flatMap{o->rows(o.optJSONArray("lines")?:JSONArray()).filter{it.optString("post") in posts}.map{JSONObject(it.toString()).put("order_id",o.optString("id")).put("number",o.optString("number")).put("handoff_allowed",manage(p))}};obj("posts" to JSONArray(posts),"items" to JSONArray(rows(items(space)).filter{it.optString("post") in posts}),"lines" to JSONArray(lines))}
   "connection_snapshot"->{if(!manage(p)&&!p.courier)deny();obj("restaurant" to (space=="restaurant"),"can_courier" to p.courier,"missions" to JSONArray(),"rows" to JSONArray())}
   "own_preferences"->{if(body.optString("operation","get")!="get")deny();obj("photo" to JSONObject.NULL,"large_text" to false)}
   "own_history"->obj("rows" to JSONArray(),"orders" to JSONArray(),"receipts" to JSONArray())
   "specialist_workspace"->obj("space" to space,"roles" to JSONArray(listOfNotNull(p.special)),"stock" to if(p.special=="stock"||manage(p))arr(obj("id" to "demo-stock","name" to "Plantain","available_milli" to 18000,"reorder_milli" to 5000,"unit" to "kg"))else JSONArray(),"tasks" to JSONArray(),"members" to JSONArray(),"grants" to JSONArray(),"sites" to if(p.multi)arr(obj("id" to site("restaurant"),"name" to siteName("restaurant"),"space" to "restaurant"),obj("id" to site("snack_bar"),"name" to siteName("snack_bar"),"space" to "snack_bar"))else JSONArray(),"can_grant" to false)
   "workspace_snapshot"->obj("profile" to obj("display_name" to p.label+" (démo)","phone" to "","language" to "fr","has_preference" to false),"rows" to JSONArray(),"members" to JSONArray(),"notification_preferences" to obj("push_enabled" to false))
   "erp_snapshot"->{if(!manage(p))deny();obj("ingredients" to JSONArray(),"lots" to JSONArray(),"recipes" to JSONArray(),"items" to items(space))}
   "pilotage"->{if(!manage(p))deny();obj("recorded_sales_xaf" to 0,"recorded_expenses_xaf" to 0,"recorded_cost_xaf" to JSONObject.NULL)}
   "accountant_workspace"->{if(!manage(p)&&p.special!="accountant")deny();obj("accounts" to JSONArray(),"entries" to JSONArray(),"pending" to JSONArray(),"entry_count" to 0)}
   "sales_workspace"->{if(space!="restaurant"||(!manage(p)&&p.special!="sales"))deny();obj("manage" to manage(p),"customers" to JSONArray(),"employees" to JSONArray(),"assignments" to JSONArray(),"followups" to JSONArray(),"objectives" to JSONArray())}
   "specialist_count_snapshot","specialist_receipt_snapshot"->{if(!manage(p)&&p.special!="stock")deny();obj("lots" to JSONArray(),"observations" to JSONArray(),"orders" to JSONArray(),"proposals" to JSONArray(),"can_decide" to manage(p))}
   "order_create"->{if(!canOrder)deny();createOrder(space,p.id,body)}
   "cash_open"->{
    if(!manage(p)&&"cashier" !in p.ops)deny()
    val amount=body.optLong("opening_xaf",-1);if(amount !in 0L..2147483647L||cashBySite.containsKey(requested))deny()
    obj("id" to UUID.randomUUID().toString(),"opening_xaf" to amount,"collected_xaf" to 0).also{cashBySite[requested]=it}
   }
   "cash_record"->{
    if(!manage(p)&&"cashier" !in p.ops)deny()
    val cash=cashBySite[requested]?:deny();if(cash.optString("id")!=body.optString("cash_id"))deny()
    val key=body.optString("request_id");if(key.isBlank())deny()
    val scoped="${p.id}:$requested:$key";val fingerprint=body.toString();cashReceipts[scoped]?.let{if(it.first!=fingerprint)deny();return obj("data" to clone(it.second))}
    val o=rows(orders(space)).firstOrNull{it.optString("id")==body.optString("order_id")}?:deny()
    if(o.optString("status")!="served"||o.optBoolean("settled")||o.optString("demo_mode") in setOf("M1","M3"))deny()
    val method=body.optString("method");val amount=body.optLong("amount_xaf",-1)
    if(amount!=o.optLong("total_xaf")||method !in setOf("cash","orange_money","mtn_momo","bank","card")||(method!="cash"&&body.optString("reference").length<4))deny()
    val receipt="DEMO-"+UUID.randomUUID().toString();o.put("settled",true).put("demo_receipt",receipt).put("demo_payment_method",method)
    if(method=="cash")cash.put("collected_xaf",cash.optLong("collected_xaf")+amount)
    obj("receipt" to receipt,"amount_xaf" to amount).also{cashReceipts[scoped]=fingerprint to clone(it)}
   }
   "cash_close"->{
    if(!manage(p)&&"cashier" !in p.ops)deny()
    val cash=cashBySite[requested]?:deny();val counted=body.optLong("counted_xaf",-1)
    if(cash.optString("id")!=body.optString("cash_id")||counted<0)deny()
    cashBySite.remove(requested);obj("variance_xaf" to (counted-cash.optLong("opening_xaf")-cash.optLong("collected_xaf")))
   }
   "line_advance"->{
    val o=rows(orders(space)).firstOrNull{it.optString("id")==body.optString("order_id")}?:deny()
    val l=rows(o.optJSONArray("lines")?:JSONArray()).firstOrNull{it.optString("item_id")==body.optString("item_id")}?:deny()
    val next=mapOf("received" to "preparing","preparing" to "ready","ready" to "served")[l.optString("state")]?:deny()
    if(body.optString("next")!=next||(!manage(p)&&!(p.post==l.optString("post")&&next!="served")&&!("server" in p.ops&&next=="served")))deny()
    l.put("state",next);val states=rows(o.getJSONArray("lines")).map{it.optString("state")};o.put("status",when{states.all{it=="served"}->"served";states.all{it in listOf("ready","served")}->"ready";states.any{it!="received"}->"preparing";else->"received"});true
   }
   // All unimplemented actions fail visibly, notably payment, refund, sync, account creation.
   else->deny()
  }
  return obj("data" to data)
 }
}
