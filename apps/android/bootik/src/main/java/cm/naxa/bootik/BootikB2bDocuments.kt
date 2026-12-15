package cm.naxa.bootik

import androidx.compose.runtime.Composable
import org.json.JSONObject

internal data class BootikDeliveryDocuments(
 val proofQuantity:String?,
 val documentNumber:String?,
 val amount:String?
)

internal fun deliveryDocuments(order:String,response:JSONObject):BootikDeliveryDocuments {
 require(response.getString("order_id")==order)
 require(response.has("proof") && response.has("billing"))
 val proof=if(response.isNull("proof")) null else response.getJSONObject("proof")
 val billing=if(response.isNull("billing")) null else response.getJSONObject("billing")
 if(billing!=null){
  require(billing.opt("fiscal")==false && billing.getString("currency")=="XAF" && billing.getString("order_id")==order)
 }
 val amount=billing?.getString("net_amount_fcfa")
 require(amount==null || amount.matches(Regex("[0-9]{1,30}")))
 return BootikDeliveryDocuments(proof?.getString("received_quantity"),billing?.getString("document_no"),amount)
}

@Composable internal fun BootikB2bDocuments(api:BootikApi,session:BootikSession,site:String,activity:String,order:String,supplier:Boolean=false,orderState:String?=null){
 BootikLogisticsPanel(api,session,site,activity,order,supplier,orderState)
}
