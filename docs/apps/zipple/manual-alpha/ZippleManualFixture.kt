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
 private val requests=mutableMapOf<String,JSONObject>()
 private fun items(space:String)=itemsBySite.getOrPut(site(space)){
  val rows=if(space=="restaurant")listOf(Triple("Poulet braisé",4500,"kitchen"),Triple("Poisson braisé",5000,"kitchen"),Triple("Salade fraîche",2000,"kitchen"),Triple("Jus de gingembre",1500,"bar")) else listOf(Triple("Omelette",1500,"snack"),Triple("Brochettes",2500,"snack"),Triple("Poisson braisé",4000,"snack"),Triple("Jus de fruits",1000,"snack"))
  JSONArray(rows.mapIndexed{i,v->obj("id" to "${site(space)}-item-$i","name" to v.first,"category" to if(v.third=="bar")"Boissons" else "Plats","post" to v.third,"price_xaf" to v.second,"available_qty" to 25,"active" to true)})
 }
 private fun orders(space:String)=ordersBySite.getOrPut(site(space)){JSONArray()}
 private fun tables(space:String)=arr(obj("id" to "${site(space)}-table-1","label" to "Table 1","kind" to "table","session_id" to "${site(space)}-session-1"),obj("id" to "${site(space)}-table-2","label" to "Table 2","kind" to "table","session_id" to JSONObject.NULL))
 private fun rows(x:JSONArray)=(0 until x.length()).mapNotNull{x.optJSONObject(it)}
 private fun manage(p:Profile)=p.role!="staff"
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
   "snapshot"->{if(!canOrder)deny();obj("mode" to mode,"operation_roles" to JSONArray(p.ops),"items" to items(space),"orders" to orders(space),"tables" to tables(space),"cash_session" to JSONObject.NULL,"server_now" to Instant.now().toString())}
   "station_snapshot"->{if(p.post==null&&!manage(p))deny();val posts=p.post?.let{listOf(it)}?:if(space=="restaurant")listOf("kitchen","bar")else listOf("snack");val lines=rows(orders(space)).flatMap{o->rows(o.optJSONArray("lines")?:JSONArray()).filter{it.optString("post") in posts}.map{JSONObject(it.toString()).put("order_id",o.optString("id")).put("number",o.optString("number"))}};obj("posts" to JSONArray(posts),"items" to JSONArray(rows(items(space)).filter{it.optString("post") in posts}),"lines" to JSONArray(lines))}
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
   "order_create"->{
    if(!canOrder)deny()
    val key=body.optString("request_id");if(key.isBlank())deny()
    val scopedKey="${p.id}:$requested:$key";requests[scopedKey]?.let{return obj("data" to JSONObject(it.toString()))}
    val channel=body.optString("channel");if(channel !in listOf("counter","takeaway","table"))deny()
    if(channel=="table"&&body.optString("table_session_id")!="${site(space)}-session-1")deny()
    val selected=rows(body.optJSONArray("lines")?:deny());if(selected.isEmpty()||selected.map{it.optString("item_id")}.distinct().size!=selected.size)deny()
    val lines=JSONArray();val updates=mutableListOf<Pair<JSONObject,Int>>();var total=0L
    for(l in selected){val row=rows(items(space)).firstOrNull{it.optString("id")==l.optString("item_id")}?:deny();val qty=l.optInt("qty");if(qty<1||qty>row.optInt("available_qty"))deny();total+=row.optLong("price_xaf")*qty;updates.add(row to qty);lines.put(obj("item_id" to row.optString("id"),"name" to row.optString("name"),"qty" to qty,"post" to row.optString("post"),"state" to "received"))}
    updates.forEach{(row,qty)->row.put("available_qty",row.optInt("available_qty")-qty)}
    val o=obj("id" to UUID.randomUUID().toString(),"number" to (orders(space).length()+1),"status" to "received","channel" to channel,"table_session_id" to body.opt("table_session_id"),"total_xaf" to total,"lines" to lines)
    orders(space).put(o);requests[scopedKey]=JSONObject(o.toString());o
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
