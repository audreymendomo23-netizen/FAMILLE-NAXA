package cm.naxa.bootik

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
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

@Composable internal fun BootikB2bDocuments(api:BootikApi,session:BootikSession,site:String,activity:String,order:String){
 val scope=rememberCoroutineScope()
 var pending by remember { mutableStateOf(false) }
 var failure by remember { mutableStateOf(false) }
 var view by remember { mutableStateOf<BootikDeliveryDocuments?>(null) }
 Column {
  OutlinedButton(enabled=!pending,onClick={
   if(!pending){
    pending=true
    failure=false
    view=null
    scope.launch {
     try{view=deliveryDocuments(order,api.networkDeliveryDocument(session,site,activity,"order-documents",JSONObject().put("order_id",order)))}
     catch(e:CancellationException){throw e}
     catch(_:Exception){failure=true}
     finally{pending=false}
    }
   }
  }){Text(if(pending)"Chargement des pièces…" else "Consulter les pièces de livraison")}
  if(failure) Text("Pièces de livraison indisponibles. Réessayez.")
  view?.let { documents ->
   Text(documents.proofQuantity?.let{"Quantité réceptionnée attestée : $it"} ?: "Aucune preuve de livraison enregistrée.")
   val document=documents.documentNumber
   if(document==null) Text("Aucun document interne émis.")
   else Text("Document interne non fiscal n° $document · ${documents.amount} FCFA")
  }
 }
}
