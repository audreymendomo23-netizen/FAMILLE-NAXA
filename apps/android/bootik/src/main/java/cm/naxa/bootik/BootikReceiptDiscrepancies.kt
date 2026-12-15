package cm.naxa.bootik

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.math.BigDecimal
import java.util.UUID

internal fun bootikRefusedQuantity(text:String,cap:String):String? {
 val plain=text.trim().replace(',','.')
 if(!plain.matches(Regex("[0-9]{1,9}([.][0-9]{1,6})?")))return null
 val amount=plain.toBigDecimalOrNull()?:return null
 val remaining=cap.toBigDecimalOrNull()?:return null
 if(amount.signum()<=0||amount>remaining)return null
 return amount.stripTrailingZeros().toPlainString()
}

private fun discrepancyRows(response:JSONObject):List<JSONObject>{
 if(!response.has("logistics_discrepancies"))return emptyList()
 val rows=response.getJSONArray("logistics_discrepancies")
 return (0 until rows.length()).map{rows.getJSONObject(it)}
}

private fun checkedDiscrepancy(record:JSONObject):JSONObject{
 require(record.getString("status")=="refused")
 require(UUID.fromString(record.getString("discrepancy_id")).toString()==record.getString("discrepancy_id"))
 val refused=record.getString("refused_quantity").toBigDecimal()
 val accepted=record.getString("accepted_to_date").toBigDecimal()
 val shipped=record.getString("shipped_to_date").toBigDecimal()
 require(refused.signum()>0&&accepted.signum()>=0&&accepted+refused<=shipped)
 require(record.getString("reason").length in 3..300&&record.getString("reported_at").isNotBlank())
 return record
}

@Composable internal fun BootikReceiptDiscrepancies(
 api:BootikApi,session:BootikSession,site:String,activity:String,order:String,data:JSONObject,enabled:Boolean,
 reload:suspend ()->Unit
){
 val scope=rememberCoroutineScope()
 val cap=data.optString("refusable_quantity")
 val canReport=data.opt("can_report_discrepancy")==true&&(cap.toBigDecimalOrNull()?.signum()?:0)>0
 var open by remember(order){mutableStateOf(false)}
 var quantity by remember(order){mutableStateOf("")}
 var reason by remember(order){mutableStateOf("")}
 var busy by remember(order){mutableStateOf(false)}
 var message by remember(order){mutableStateOf("")}
 var last by remember(order){mutableStateOf<JSONObject?>(null)}
 var retry by remember(order){mutableStateOf<Pair<Pair<String,String>,String>?>(null)}
 val acceptedRows=discrepancyRows(data).mapNotNull{runCatching{checkedDiscrepancy(it)}.getOrNull()}
 val rows=(acceptedRows+listOfNotNull(last)).distinctBy{it.getString("discrepancy_id")}
 if(canReport||rows.isNotEmpty())Text("Refus et écarts de réception",style=MaterialTheme.typography.titleSmall)
 rows.forEach{row->
  key(row.getString("discrepancy_id")){
   Column(Modifier.fillMaxWidth().testTag("bootik-receipt-discrepancy"),verticalArrangement=Arrangement.spacedBy(2.dp)){
    Text("Quantité refusée : "+row.getString("refused_quantity"),style=MaterialTheme.typography.titleSmall)
    Text("Expédiée à cette date : "+row.getString("shipped_to_date")+" · Acceptée à cette date : "+row.getString("accepted_to_date"))
    Text("Motif : "+row.getString("reason"))
    Text("Refus déclaré le "+row.getString("reported_at"))
   }
  }
 }
 if(canReport)OutlinedButton(enabled=enabled&&!busy,onClick={open=true},modifier=Modifier.testTag("bootik-discrepancy-open")){
  Text("Déclarer une quantité refusée")
 }
 if(message.isNotBlank())Text(message,modifier=Modifier.testTag("bootik-discrepancy-feedback"))
 if(open&&canReport){
  val normalized=bootikRefusedQuantity(quantity,cap)
  val detail=reason.trim()
  AlertDialog(onDismissRequest={if(!busy)open=false},title={Text("Déclarer un refus à la réception")},text={
   Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
    Text("Quantité expédiée encore disponible pour un refus : $cap")
    Text("La quantité refusée n’entre pas en stock et ne génère pas de bon de réception. Confirmez séparément la quantité réellement acceptée.")
    OutlinedTextField(quantity,{quantity=it.take(16)},label={Text("Quantité refusée")},singleLine=true,
     keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Decimal),enabled=!busy,
     modifier=Modifier.fillMaxWidth().testTag("bootik-discrepancy-amount"))
    OutlinedTextField(reason,{reason=it.take(300)},label={Text("Motif du refus")},enabled=!busy,
     modifier=Modifier.fillMaxWidth().testTag("bootik-discrepancy-reason"))
   }
  },
  confirmButton={TextButton(enabled=enabled&&!busy&&normalized!=null&&detail.length in 3..300,onClick={
   if(normalized!=null&&!busy){
    busy=true;message=""
    val fingerprint=normalized to detail
    val event=retry?.takeIf{it.first==fingerprint}?:Pair(fingerprint,UUID.randomUUID().toString())
    retry=event
    scope.launch{
     try{
      val input=JSONObject().put("order_id",order).put("request_id",event.second).put("refused_quantity",normalized).put("reason",detail)
      val result=checkedDiscrepancy(api.networkDeliveryDocument(session,site,activity,"logistics-discrepancy-report",input))
      require(result.getString("refused_quantity").toBigDecimal().compareTo(BigDecimal(normalized))==0&&result.getString("reason")==detail)
      open=false;quantity="";reason="";last=result;retry=null;message="Refus de réception enregistré."
      try{reload()}catch(e:CancellationException){throw e}catch(_:Exception){message="Refus enregistré. Actualisez pour voir les quantités restantes."}
     }catch(e:CancellationException){throw e}catch(_:Exception){message="Refus non confirmé. Données conservées. Vérifiez l’état ou réessayez."}
     finally{busy=false}
    }
   }
  },modifier=Modifier.testTag("bootik-discrepancy-submit")){Text("Confirmer le refus")}},
  dismissButton={TextButton(enabled=!busy,onClick={open=false}){Text("Annuler")}})
 }
}
