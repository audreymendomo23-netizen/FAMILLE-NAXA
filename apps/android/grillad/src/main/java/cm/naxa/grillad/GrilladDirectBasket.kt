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
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import org.json.JSONObject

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
  count++
  val subtotal=grilladIndicativeTotal(n.toString(),line.price)
  if(subtotal==null||total>Long.MAX_VALUE-subtotal)return GrilladBasketSummary(null,count,false)
  total+=subtotal
 }
 return GrilladBasketSummary(total,count,valid&&count in 1..20)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable internal fun GrilladDirectBasket(items:List<JSONObject>,enabled:Boolean,submit:(JSONArray,Long,String)->Unit){
 var open by remember{mutableStateOf(false)}
 var received by remember{mutableStateOf("")}
 var method by remember{mutableStateOf("cash")}
 var query by remember{mutableStateOf("")}
 var family by remember{mutableStateOf<String?>(null)}
 val qty=remember{mutableStateMapOf<String,String>()}
 val draft=items.map{x->GrilladBasketDraftLine(x.optString("id"),x.optLong("price",-1),x.optLong("remaining",-1),qty[x.optString("id")].orEmpty())}
 val summary=grilladBasketSummary(draft)
 val stale=qty.any{(id,value)->value.isNotBlank()&&value.toLongOrNull()!=0L&&items.none{it.optString("id")==id}}
 OutlinedButton({open=true},enabled=enabled,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp).testTag("grillad.basket.open")){
  GrilladBetaTabIcon("Ventes");Spacer(Modifier.width(8.dp))
  Text("Vente de plusieurs articles"+if(summary.count>0)" · "+summary.count else "")
 }
 if(!open)return
 val sheet=rememberModalBottomSheetState(skipPartiallyExpanded=true)
 ModalBottomSheet(onDismissRequest={open=false},sheetState=sheet){
  Column(Modifier.fillMaxWidth().fillMaxHeight(.88f).padding(horizontal=20.dp).imePadding().testTag("grillad.basket.sheet"),verticalArrangement=Arrangement.spacedBy(10.dp)){
   Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
    Text("Panier de vente",style=MaterialTheme.typography.headlineSmall,modifier=Modifier.weight(1f))
    TextButton({open=false}){Text("Fermer le panier")}
   }
   GrilladOperationAmount("Total indicatif",summary.total?.let{"$it F"}?:"—")
   Text("Articles sélectionnés : "+summary.count,style=MaterialTheme.typography.labelLarge)
   Column(Modifier.weight(1f).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(12.dp)){
    OutlinedTextField(query,{query=it},label={Text("Rechercher un article")},singleLine=true,modifier=Modifier.fillMaxWidth(),enabled=enabled)
    Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
     FilterChip(family==null,{family=null},label={Text("Tous")})
     families.forEach{f->FilterChip(family==f,{family=f},label={Text(f)})}
    }
    val shown=items.filter{grilladMatchesItem(it.optString("name"),it.optString("family"),query,family)}
    if(shown.isEmpty())Text("Aucun résultat.")
    shown.forEach{x->val id=x.optString("id");key(id){
     val remaining=x.optLong("remaining",-1)
     val value=qty[id].orEmpty()
     Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
      GrilladMenuPhoto(x.optString("name"),{it},Modifier.width(76.dp))
      Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(4.dp)){
       Text(x.optString("name"),style=MaterialTheme.typography.titleMedium)
       Text(x.optString("price")+" F · "+grilladQuantityLabel(x,"remaining")+" disponibles",style=MaterialTheme.typography.bodyMedium)
       OutlinedTextField(value,{qty[id]=it},label={Text("Quantité")},modifier=Modifier.fillMaxWidth().testTag("grillad.basket.qty."+id),enabled=enabled,singleLine=true,isError=value.isNotBlank()&&(value.toLongOrNull()?.let{it<0||it>remaining||it>1_000_000L}?:true),keyboardOptions=androidx.compose.foundation.text.KeyboardOptions(keyboardType=androidx.compose.ui.text.input.KeyboardType.Number))
      }
     }
     HorizontalDivider()
    }}
    if(stale)GrilladStatusBanner("Un article sélectionné n’est plus disponible. Réinitialisez le panier.",warning=true)
    if(stale||qty.isNotEmpty())TextButton({qty.clear();received=""},enabled=enabled){Text("Réinitialiser le panier")}
    GrilladTenderChoice(method,enabled=enabled){method=it}
    OutlinedTextField(received,{received=it},label={Text("Montant net déclaré du panier")},modifier=Modifier.fillMaxWidth(),enabled=enabled,singleLine=true,keyboardOptions=androidx.compose.foundation.text.KeyboardOptions(keyboardType=androidx.compose.ui.text.input.KeyboardType.Number))
    Text("Déclarer le règlement reçu hors application.",style=MaterialTheme.typography.bodySmall)
   }
   Button({
    val total=summary.total
    if(enabled&&summary.valid&&!stale&&total!=null&&received.toLongOrNull()==total){
     val lines=JSONArray()
     draft.filter{(it.quantity.toLongOrNull()?:0)>0}.forEach{line->lines.put(obj("item" to line.id,"qty" to line.quantity.toLong(),"price" to line.price))}
     submit(lines,total,method)
     qty.clear();received="";query="";family=null;open=false
    }
   },enabled=enabled&&summary.valid&&!stale&&summary.total!=null&&received.toLongOrNull()==summary.total,modifier=Modifier.fillMaxWidth().heightIn(min=56.dp).testTag("grillad.basket.submit"),colors=ButtonDefaults.buttonColors(containerColor=GrilladAtelier.ember,contentColor=GrilladAtelier.onEmber)){Text("Valider le panier")}
   Spacer(Modifier.height(8.dp))
  }
 }
}
