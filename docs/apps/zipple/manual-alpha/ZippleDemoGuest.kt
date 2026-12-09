package cm.naxa.zipple

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import kotlinx.coroutines.delay

private fun JSONArray.objects()=(0 until length()).mapNotNull{optJSONObject(it)}
private fun JSONArray.strings()=(0 until length()).map{optString(it)}
private fun JSONObject.list(key:String)=optJSONArray(key)?.objects().orEmpty()
private fun money(x:Long)="$x FCFA"
private fun stateText(s:String,en:Boolean)=when(s){
 "received"->if(en)"Received" else "Reçue"
 "preparing"->if(en)"Preparing" else "En préparation"
 "ready"->if(en)"Ready" else "Prête"
 "served"->if(en)"Served" else "Servie"
 else->s
}
private data class DemoGuestLine(val qty:Int=0,val choice:String="")
@OptIn(ExperimentalLayoutApi::class)
@Composable internal fun ZippleDemoGuest(space:String,en:Boolean,onExit:()->Unit){
 val t:(String,String)->String={fr,eng->if(en)eng else fr}
 var guest by remember(space){mutableStateOf("A")}
 var screen by remember(space){mutableStateOf("menu")}
 var menu by remember(space){mutableStateOf(ZippleManualFixture.guestMenu(space))}
 var state by remember(space,guest){mutableStateOf(ZippleManualFixture.guestState(space,guest))}
 var carts by remember(space){mutableStateOf<Map<String,Map<String,DemoGuestLine>>>(emptyMap())}
 val cart=carts[guest].orEmpty()
 fun updateCart(next:Map<String,DemoGuestLine>){carts=carts+(guest to next)}
 var keys by remember(space){mutableStateOf<Map<String,String>>(emptyMap())}
 fun requestKey():String=keys[guest]?:UUID.randomUUID().toString().also{keys=keys+(guest to it)}
 var search by remember(space){mutableStateOf("")}
 var category by remember(space){mutableStateOf("")}
 var visual by remember(space){mutableStateOf(true)}
 var error by remember(space){mutableStateOf("")}
 var admitted by remember(space){mutableStateOf<Set<String>>(emptySet())}
 val approved=guest in admitted
 val pageScroll=key(screen,guest){rememberScrollState()}
 fun refresh(){menu=ZippleManualFixture.guestMenu(space);state=ZippleManualFixture.guestState(space,guest)}
 fun act(block:()->Unit){try{block();error="";refresh()}catch(_:Exception){error=t("Action non confirmée. Vérifiez la table, les quantités ou l'addition.","Action not confirmed. Check table, quantities or bill.")}}
 LaunchedEffect(space,guest){refresh();while(true){delay(1500);refresh()}}
 BackHandler{if(screen!="menu")screen="menu" else onExit()}
 val items=menu.objects()
 val selected=items.filter{(cart[it.optString("id")]?.qty?:0)>0}
 val total=selected.sumOf{it.optLong("price_xaf")*(cart[it.optString("id")]?.qty?:0)}
 val mode=state.optString("mode").takeIf{it in setOf("M1","M2","M3")}
 Column(Modifier.fillMaxSize().safeDrawingPadding().padding(horizontal=14.dp,vertical=8.dp)){
  Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
   TextButton(onClick=onExit){Text(t("Retour","Back"))}
   Spacer(Modifier.weight(1f));Text("ZIPPLE",style=MaterialTheme.typography.titleLarge)
   Spacer(Modifier.weight(1f));Text("ALPHA",color=MaterialTheme.colorScheme.error)
  }
  Text(if(space=="restaurant")"Restaurant-Bar" else "Snack-Bar",style=MaterialTheme.typography.headlineSmall)
  Text(t("Table 1 · démonstration locale, aucun paiement réel","Table 1 · local demo, no real payment"),style=MaterialTheme.typography.bodySmall)
  Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
   FilterChip(selected=guest=="A",onClick={guest="A";screen="menu";error=""},label={Text(t("Client A","Guest A"))})
   FilterChip(selected=guest=="B",onClick={guest="B";screen="menu";error=""},label={Text(t("Client B","Guest B"))})
  }
  Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){
   listOf("menu" to t("Carte","Menu"),"cart" to t("Panier","Basket"),"tracking" to t("Suivi","Tracking"),"bill" to t("Addition","Bill")).forEach{(id,label)->TextButton(onClick={screen=id}){Text(if(screen==id)"• $label" else label,style=MaterialTheme.typography.labelMedium)}}
  }
  HorizontalDivider()
  Column(Modifier.weight(1f).verticalScroll(pageScroll).padding(vertical=12.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
   if(!approved){
    Text(t("Admission à la table (simulation)","Table admission (simulation)"),style=MaterialTheme.typography.titleMedium)
    Button(onClick={admitted=admitted+guest}){Text(t("Simuler la validation par le personnel","Simulate staff approval"))}
   }
   if(approved&&mode==null){
    Text(t("Comment souhaitez-vous commander ?","How would you like to order?"),style=MaterialTheme.typography.titleMedium)
    listOf("M1" to t("Ensemble — addition commune","Together — shared bill"),"M2" to t("Séparément — addition individuelle","Separately — individual bill"),"M3" to t("Un organisateur commande pour tous","One organizer orders for everyone")).forEach{(id,label)->OutlinedButton(onClick={act{ZippleManualFixture.guestMode(space,guest,id)}},modifier=Modifier.fillMaxWidth()){Text(label)}}
   }else if(mode!=null){
    Text(when(mode){"M1"->t("Addition commune","Shared bill");"M2"->t("Addition individuelle","Individual bill");else->t("Commande par l’organisateur","Organizer orders")},style=MaterialTheme.typography.labelLarge)
    if(mode=="M3"&&!state.optBoolean("organizer"))Text(t("L’organisateur commande et règle pour le groupe.","The organizer orders and pays for the group."))
   }
   when(screen){
    "menu"->{
     Image(painterResource(R.drawable.zipple_restaurant_bar),contentDescription=t("Ambiance restaurant ZIPPLE","ZIPPLE restaurant atmosphere"),modifier=Modifier.fillMaxWidth().height(130.dp).clip(RoundedCornerShape(18.dp)),contentScale=ContentScale.Crop)
     Text(t("À la carte","On the menu"),style=MaterialTheme.typography.headlineSmall)
     OutlinedTextField(search,{search=it.take(80)},label={Text(t("Rechercher un plat","Search dishes"))},singleLine=true,modifier=Modifier.fillMaxWidth())
     FlowRow(horizontalArrangement=Arrangement.spacedBy(6.dp)){
      FilterChip(selected=category.isEmpty(),onClick={category=""},label={Text(t("Tout","All"))})
      items.map{it.optString("category")}.distinct().forEach{c->FilterChip(selected=category==c,onClick={category=c},label={Text(c)})}
      FilterChip(selected=visual,onClick={visual=!visual},label={Text(t("Photos","Photos"))})
     }
     items.filter{(category.isEmpty()||it.optString("category")==category)&&it.optString("name").contains(search,ignoreCase=true)}.forEach{row->
      val id=row.optString("id");val l=cart[id]?:DemoGuestLine();val available=row.optInt("available_qty")
      ElevatedCard(Modifier.fillMaxWidth()){
       Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
        if(visual)ZippleDemoFoodPhoto(row.optString("name"))
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){Text(row.optString("name"),style=MaterialTheme.typography.titleMedium,modifier=Modifier.weight(1f));Text(money(row.optLong("price_xaf")),color=MaterialTheme.colorScheme.primary)}
        Text(if(available>0)t("Disponible","Available") else t("Épuisé","Sold out"),style=MaterialTheme.typography.bodySmall)
        if(l.qty>0){Text(t("Préférence pour ce plat","Dish preference"),style=MaterialTheme.typography.labelMedium)
         FlowRow(horizontalArrangement=Arrangement.spacedBy(4.dp)){
          row.optJSONArray("options")?.strings().orEmpty().forEach{choice->FilterChip(selected=l.choice==choice,onClick={updateCart(cart+(id to l.copy(choice=if(l.choice==choice)"" else choice)))},label={Text(choice)})}
         }
        }
        Row(verticalAlignment=Alignment.CenterVertically){
         OutlinedButton(enabled=l.qty>0,onClick={updateCart(if(l.qty==1)cart-id else cart+(id to l.copy(qty=l.qty-1)))}){Text("−")}
         Text(l.qty.toString(),modifier=Modifier.padding(horizontal=14.dp))
         Button(enabled=approved&&state.optBoolean("can_order")&&l.qty<available,onClick={updateCart(cart+(id to l.copy(qty=l.qty+1)))}){Text("+")}
        }
       }
      }
     }
    }
    "cart"->{
     Text(t("Votre panier","Your basket"),style=MaterialTheme.typography.headlineSmall)
     if(selected.isEmpty())Text(t("Votre panier est vide.","Your basket is empty."))
     selected.forEach{r->val l=cart.getValue(r.optString("id"));Text(r.optString("name")+" × "+l.qty+" · "+money(r.optLong("price_xaf")*l.qty));if(l.choice.isNotBlank())Text(l.choice,style=MaterialTheme.typography.bodySmall)}
     Text(t("Total : ","Total: ")+money(total),style=MaterialTheme.typography.titleLarge)
     Button(enabled=approved&&state.optBoolean("can_order")&&selected.isNotEmpty()&&selected.size==cart.size,onClick={act{
      val lines=JSONArray(selected.map{r->val l=cart.getValue(r.optString("id"));JSONObject().put("item_id",r.optString("id")).put("qty",l.qty).put("choice",l.choice)})
      ZippleManualFixture.guestOrder(space,guest,requestKey(),lines)
      updateCart(emptyMap());keys=keys-guest;screen="tracking"
     }},modifier=Modifier.fillMaxWidth()){Text(t("Envoyer la commande fictive","Send simulated order"))}
     OutlinedButton(onClick={screen="menu"}){Text(t("Revenir à la carte","Back to menu"))}
    }
    "tracking"->{
     Text(t("Suivi des commandes","Order tracking"),style=MaterialTheme.typography.headlineSmall)
     val rows=if(approved)state.list("orders")else emptyList()
     if(rows.isEmpty())Text(t("Aucune commande visible pour ce client.","No visible orders for this guest."))
     rows.forEach{o->Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(5.dp)){
      Text("#"+o.optString("number")+" · "+stateText(o.optString("status"),en),style=MaterialTheme.typography.titleMedium)
      o.list("lines").forEach{l->Text(l.optString("name")+" × "+l.optInt("qty")+" · "+stateText(l.optString("state"),en));l.list("instructions").forEach{Text(it.optString("note"),style=MaterialTheme.typography.bodySmall)}}
      if(o.optBoolean("settled"))Text(t("Réglée (fictif)","Paid (simulated)"),color=MaterialTheme.colorScheme.primary)
     }}}
     OutlinedButton(onClick={refresh()}){Text(t("Actualiser","Refresh"))}
    }
    "bill"->{
     Text(t("Votre addition","Your bill"),style=MaterialTheme.typography.headlineSmall)
     if(approved&&state.optBoolean("group_visible")){
      val amount=state.optLong("total_xaf");val paid=state.optLong("paid_xaf")
      Text(t("Total : ","Total: ")+money(amount));Text(t("Réglé : ","Paid: ")+money(paid));Text(t("Reste : ","Due: ")+money(amount-paid),style=MaterialTheme.typography.titleLarge)
      state.list("orders").forEach{o->if(o.optBoolean("settled"))Text("#"+o.optString("number")+" · "+o.optString("demo_receipt")+" (DEMO)")}
      Text(t("Le règlement fictif se fait depuis le profil Caisse après service. Revenez ici pour voir la confirmation.","Simulated payment is recorded from the Cashier profile after service. Return here for confirmation."))
      if(amount>0&&amount==paid)OutlinedButton(onClick={act{ZippleManualFixture.guestReset(space);admitted=emptySet();carts=emptyMap();keys=emptyMap();screen="menu"}}){Text(t("Nouvelle table de démonstration","New demo table"))}
     }else Text(t("Addition non visible pour ce participant.","Bill not visible to this participant."))
    }
   }
   if(error.isNotBlank())Text(error,color=MaterialTheme.colorScheme.error)
  }
  if(screen=="menu"&&cart.isNotEmpty())Button(onClick={screen="cart"},modifier=Modifier.fillMaxWidth()){Text(t("Voir le panier","View basket")+" · "+money(total))}
 }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable internal fun ZippleDemoGroupCash(session:Session,site:String,en:Boolean,onRefresh:()->Unit){
 val t:(String,String)->String={fr,eng->if(en)eng else fr}
 var bill by remember(session.token,site){mutableStateOf(runCatching{ZippleManualFixture.demoGroupBill(session,site)}.getOrDefault(JSONObject()))}
 var method by remember(session.token,site){mutableStateOf("cash")}
 var message by remember(session.token,site){mutableStateOf("")}
 LaunchedEffect(session.token,site){while(true){bill=runCatching{ZippleManualFixture.demoGroupBill(session,site)}.getOrDefault(JSONObject());delay(1500)}}
 val amount=bill.optLong("amount_xaf")
 if(bill.optInt("count")>0){
  Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text(t("Addition collaborative — démo","Collaborative bill — demo"),style=MaterialTheme.typography.titleMedium)
   Text(bill.optString("mode")+" · "+bill.optInt("count")+" · "+money(amount))
   FlowRow(horizontalArrangement=Arrangement.spacedBy(6.dp)){listOf("cash" to t("Espèces","Cash"),"orange_money" to "Orange Money","mtn_momo" to "MTN MoMo").forEach{(id,label)->FilterChip(selected=method==id,onClick={method=id},label={Text(label)})}}
   Button(enabled=bill.optBoolean("cash_open"),onClick={try{val result=ZippleManualFixture.demoGroupPay(session,site,method,amount,"DEMO-REFERENCE");message=t("Règlement fictif : ","Simulated payment: ")+result.optString("receipt");bill=ZippleManualFixture.demoGroupBill(session,site);onRefresh()}catch(_:Exception){message=t("Règlement non confirmé","Payment not confirmed")}}){Text(t("Encaisser toute l’addition (simulation)","Collect entire bill (simulation)"))}
  }}
 }
 if(message.isNotBlank())Text(message)
}
