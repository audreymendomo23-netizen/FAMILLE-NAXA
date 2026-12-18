package cm.naxa.grillad

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.horizontalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import org.json.JSONObject

/** Only an existing grillade and a bounded, positive quantity may seed a garnish basket. */
internal fun grilladGarnishStarterQuantity(family:String,quantity:String,remaining:Long,price:Long):Long?{
 if(family !in families||family=="Accompagnements"||price<=0L)return null
 val n=quantity.toLongOrNull()?:return null
 return n.takeIf{it in 1L..minOf(remaining,1_000_000L)&&grilladIndicativeTotal(it.toString(),price)!=null}
}

/** A local basket draft never constitutes a confirmed sale. */
internal data class GrilladBasketDraftLine(val id:String,val price:Long,val remaining:Long,val quantity:String)
internal data class GrilladBasketSummary(val total:Long?,val count:Int,val valid:Boolean)
internal fun grilladBasketSummary(draft:List<GrilladBasketDraftLine>):GrilladBasketSummary{
 var total=0L;var count=0;var valid=true
 for(line in draft){
  if(line.quantity.isBlank())continue
  val n=line.quantity.toLongOrNull()
  if(n==null||n<0||n>line.remaining||n>1_000_000L){valid=false;continue}
  if(n==0L)continue
  // The current server SKU contract requires a strictly positive catalogue price.
  if(line.price<=0L||line.price>1_000_000_000L)return GrilladBasketSummary(null,count+1,false)
  count++
  val subtotal=grilladIndicativeTotal(n.toString(),line.price)
  if(subtotal==null||total>Long.MAX_VALUE-subtotal)return GrilladBasketSummary(null,count,false)
  total+=subtotal
 }
 return GrilladBasketSummary(total,count,valid&&count in 1..20)
}

/** Screen-independent in-memory draft scoped by the parent to user, organisation and point.
 * Submitted requests remain durable in the existing encrypted journal, not in plaintext preferences.
 * Only the exact confirmed event clears the draft. A definitive rejection unlocks without clearing.
 */
internal class GrilladBasketDraftState{
 var open by mutableStateOf(false)
 var received by mutableStateOf("")
 var method by mutableStateOf("cash")
 var query by mutableStateOf("")
 var family by mutableStateOf<String?>(null)
 val qty=mutableStateMapOf<String,String>()
 var event by mutableStateOf<String?>(null)
  private set
 fun startGarnish(primaryId:String,quantity:Long){
  check(event==null&&primaryId.isNotBlank()&&quantity in 1L..1_000_000L)
  // Do not overwrite a quantity already entered in the basket.
  if(qty[primaryId].isNullOrBlank()||qty[primaryId]?.toLongOrNull()==0L)qty[primaryId]=quantity.toString()
  family="Accompagnements";query="";open=true
 }
 fun reserved(id:String){
  check(id.isNotBlank()&&(event==null||event==id)){"Un autre panier attend confirmation"}
  event=id
  open=false
 }
 fun confirmed(id:String):Boolean{
  if(event!=id)return false
  qty.clear();received="";query="";family=null;method="cash";open=false;event=null
  return true
 }
 fun rejected(id:String):Boolean{
  if(event!=id)return false
  event=null;open=qty.isNotEmpty()
  return true
 }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable internal fun GrilladDirectBasket(items:List<JSONObject>,enabled:Boolean,state:GrilladBasketDraftState,primaryItem:String?=null,primaryQty:String="1",submit:(JSONArray,Long,String)->Unit){
 val available=enabled&&state.event==null
 val qty=state.qty
 val received=state.received
 val method=state.method
 val query=state.query
 val family=state.family
 val draft=items.map{x->GrilladBasketDraftLine(x.optString("id"),x.optLong("price",-1),x.optLong("remaining",-1),qty[x.optString("id")].orEmpty())}
 val summary=grilladBasketSummary(draft)
 val stale=qty.any{(id,value)->value.isNotBlank()&&value.toLongOrNull()!=0L&&items.none{it.optString("id")==id}}
 OutlinedButton({state.open=true},enabled=available,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp).testTag("grillad.basket.open")){
  GrilladBetaTabIcon("Ventes");Spacer(Modifier.width(8.dp))
  Text("Vente de plusieurs articles"+if(summary.count>0)" · "+summary.count else "")
 }
 val primary=items.firstOrNull{it.optString("id")==primaryItem}
 val starter=primary?.let{grilladGarnishStarterQuantity(it.optString("family"),primaryQty,it.optLong("remaining",-1),it.optLong("price",-1))}
 val sidesAvailable=items.any{it.optString("family")=="Accompagnements"&&it.optString("id").isNotBlank()&&it.optLong("price",-1)>0L&&it.optLong("remaining",-1)>0L}
 if(primary!=null&&starter!=null&&sidesAvailable){
  OutlinedButton({state.startGarnish(primary.optString("id"),starter)},enabled=available,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.basket.garnish.open")){
   Text("Composer avec des garnitures")
  }
  Text("Articles et prix du point actif · quantités indépendantes",style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
 }
 if(state.event!=null)GrilladStatusBanner("Panier en attente de confirmation. Vérifiez la même requête avant toute nouvelle vente.",warning=true)
 if(!state.open)return
 val sheet=rememberModalBottomSheetState(skipPartiallyExpanded=true)
 ModalBottomSheet(onDismissRequest={state.open=false},sheetState=sheet){
  Column(Modifier.fillMaxWidth().fillMaxHeight(.88f).padding(horizontal=20.dp).imePadding().testTag("grillad.basket.sheet"),verticalArrangement=Arrangement.spacedBy(10.dp)){
   Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
    Text("Panier de vente",style=MaterialTheme.typography.headlineSmall,modifier=Modifier.weight(1f))
    TextButton({state.open=false}){Text("Fermer le panier")}
   }
   GrilladOperationAmount("Total indicatif",summary.total?.let{"$it F"}?:"—")
   Text("Articles sélectionnés : "+summary.count,style=MaterialTheme.typography.labelLarge)
   Column(Modifier.weight(1f).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(12.dp)){
    OutlinedTextField(query,{state.query=it},label={Text("Rechercher un article")},singleLine=true,modifier=Modifier.fillMaxWidth(),enabled=available)
    Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
     FilterChip(family==null,{state.family=null},enabled=available,label={Text("Tous")})
     families.forEach{f->FilterChip(family==f,{state.family=f},enabled=available,label={Text(f)})}
    }
    if(family=="Accompagnements"){
     Text("Garnitures et accompagnements",style=MaterialTheme.typography.titleMedium)
     Text("Facultatifs · chaque portion est facturée selon son prix catalogue.",style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
     val selectedMain=items.filter{it.optString("family")!="Accompagnements"&&(qty[it.optString("id")]?.toLongOrNull()?:0L)>0L}
     if(selectedMain.isNotEmpty())Text("Grillades au panier : "+selectedMain.joinToString(" · "){it.optString("name")+" × "+qty[it.optString("id")]},style=MaterialTheme.typography.bodyMedium)
    }
    val shown=items.filter{grilladMatchesItem(it.optString("name"),it.optString("family"),query,family)}
    if(shown.isEmpty())Text("Aucun résultat.")
    shown.forEach{x->val id=x.optString("id");key(id){
     val remaining=x.optLong("remaining",-1)
     val value=qty[id].orEmpty()
     Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
      GrilladMenuPhoto(x.optString("name"),{it},Modifier.width(76.dp),showAttribution=false)
      Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)){
       Text(x.optString("name"),style=MaterialTheme.typography.titleMedium)
       Text(x.optString("price")+" F · "+grilladQuantityLabel(x,"remaining")+" disponibles",style=MaterialTheme.typography.bodyMedium)
       grilladReference(x.optString("name"))?.let{ref->Text("Référence illustrative · "+ref.credit,style=MaterialTheme.typography.labelSmall,color=MaterialTheme.colorScheme.onSurfaceVariant)}
      }
     }
     // Compact single-handed quantity controls; the keyboard remains available for bulk quantities.
     val current=if(value.isBlank())0L else value.toLongOrNull()
     val upper=remaining.coerceAtMost(1_000_000L)
     val validQuantity=current!=null&&current>=0L&&current<=upper
     Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
      OutlinedButton({current?.let{qty[id]=(it-1L).toString()}},enabled=available&&validQuantity&&(current?:0L)>0L,modifier=Modifier.size(48.dp).semantics{contentDescription="Retirer une portion : "+x.optString("name")}.testTag("grillad.basket.minus."+id),contentPadding=PaddingValues(0.dp)){Text("−",style=MaterialTheme.typography.titleLarge)}
      OutlinedTextField(value,{qty[id]=it},label={Text("Quantité")},modifier=Modifier.weight(1f).testTag("grillad.basket.qty."+id),enabled=available,singleLine=true,isError=value.isNotBlank()&&!validQuantity,keyboardOptions=androidx.compose.foundation.text.KeyboardOptions(keyboardType=androidx.compose.ui.text.input.KeyboardType.Number))
      OutlinedButton({current?.let{qty[id]=(it+1L).toString()}},enabled=available&&validQuantity&&(current?:0L)<upper,modifier=Modifier.size(48.dp).semantics{contentDescription="Ajouter une portion : "+x.optString("name")}.testTag("grillad.basket.plus."+id),contentPadding=PaddingValues(0.dp)){Text("+",style=MaterialTheme.typography.titleLarge)}
     }
     HorizontalDivider()
    }}
    if(stale)GrilladStatusBanner("Un article sélectionné n’est plus disponible. Réinitialisez le panier.",warning=true)
    if(stale||qty.isNotEmpty())TextButton({qty.clear();state.received=""},enabled=available){Text("Réinitialiser le panier")}
    GrilladTenderChoice(method,enabled=available){state.method=it}
    OutlinedTextField(received,{state.received=it},label={Text("Montant net déclaré du panier")},modifier=Modifier.fillMaxWidth(),enabled=available,singleLine=true,keyboardOptions=androidx.compose.foundation.text.KeyboardOptions(keyboardType=androidx.compose.ui.text.input.KeyboardType.Number))
    Text("Déclarer le règlement reçu hors application.",style=MaterialTheme.typography.bodySmall)
   }
   Button({
    val total=summary.total
    if(available&&summary.valid&&!stale&&total!=null&&received.toLongOrNull()==total){
     val lines=JSONArray()
     draft.filter{(it.quantity.toLongOrNull()?:0)>0}.forEach{line->lines.put(obj("item" to line.id,"qty" to line.quantity.toLong(),"price" to line.price))}
     // submit reserves the encrypted event before closing. No optimistic clear.
     submit(lines,total,method)
    }
   },enabled=available&&summary.valid&&!stale&&summary.total!=null&&received.toLongOrNull()==summary.total,modifier=Modifier.fillMaxWidth().heightIn(min=56.dp).testTag("grillad.basket.submit"),colors=ButtonDefaults.buttonColors(containerColor=GrilladAtelier.ember,contentColor=GrilladAtelier.onEmber)){Text("Valider le panier")}
   Spacer(Modifier.height(8.dp))
  }
 }
}
