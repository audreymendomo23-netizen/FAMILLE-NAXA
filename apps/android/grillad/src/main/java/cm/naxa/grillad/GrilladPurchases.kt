package cm.naxa.grillad
import androidx.compose.ui.Modifier
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.foundation.layout.*
import androidx.compose.ui.unit.dp
import androidx.compose.material3.*
import androidx.compose.runtime.*
import org.json.JSONObject
@Composable internal fun GrilladPurchases(data:JSONObject,enabled:Boolean,tr:(String)->String={it},onSave:(String,JSONObject)->Unit){
 var supplier by remember{mutableStateOf("")};var input by remember{mutableStateOf("")};var unit by remember{mutableStateOf("")};var quantity by remember{mutableStateOf("")};var amount by remember{mutableStateOf("")};var ref by remember{mutableStateOf("")}
 GrilladSecondaryHero("Achats",tr("Achats et intrants reçus"),tr("Registre documentaire : aucun mouvement de caisse ni coût de vente automatique."))
 var entryOpen by remember{mutableStateOf(false)}
 GrilladActionPanel(tr("Nouvelle réception"),entryOpen,{entryOpen=!entryOpen},enabled=enabled){GrilladRecord{OutlinedTextField(supplier,{supplier=it},label={Text(tr("Fournisseur"))},modifier=Modifier.fillMaxWidth(),enabled=enabled);OutlinedTextField(input,{input=it},label={Text(tr("Intrant reçu"))},modifier=Modifier.fillMaxWidth(),enabled=enabled);OutlinedTextField(unit,{unit=it},label={Text(tr("Unité d’achat"))},modifier=Modifier.fillMaxWidth(),enabled=enabled);OutlinedTextField(quantity,{quantity=it},label={Text(tr("Quantité reçue"))},modifier=Modifier.fillMaxWidth(),enabled=enabled,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Decimal));OutlinedTextField(amount,{amount=it},label={Text(tr("Montant achat FCFA"))},modifier=Modifier.fillMaxWidth(),enabled=enabled,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number));OutlinedTextField(ref,{ref=it},label={Text(tr("Référence achat"))},modifier=Modifier.fillMaxWidth(),enabled=enabled)
 val q=quantity.replace(',','.').toDoubleOrNull();val a=amount.toLongOrNull()
 Button({if(q!=null&&a!=null)onSave("record_purchase",obj("supplier" to supplier,"input_name" to input,"unit" to unit,"quantity" to q,"amount" to a,"receipt_reference" to ref))},enabled=enabled&&supplier.isNotBlank()&&input.isNotBlank()&&unit.isNotBlank()&&q!=null&&q.isFinite()&&q>0&&a!=null&&a in 1..1000000000){Text(tr("Enregistrer la réception"))}}}
 GrilladSectionTitle(tr("Historique des achats"),compact=true)
 if(rows(data.optJSONArray("purchases")).isEmpty())GrilladInfoCard(tr("Historique des achats"),tr("Aucun achat enregistré."),Modifier.fillMaxWidth())
 rows(data.optJSONArray("purchases")).forEach{x->key(x.optString("id")){var why by remember{mutableStateOf("")};GrilladRecord{GrilladSecondaryRow("Achats",x.optString("input_name"),x.optString("supplier"));GrilladOperationAmount(tr("Montant"),if(x.isNull("amount"))"—" else x.optString("amount")+" F");GrilladAdaptiveMetrics(listOf(tr("Quantité reçue") to (if(x.isNull("quantity"))"—" else x.optString("quantity")+" "+x.optString("unit")),tr("Coût indicatif") to (if(x.isNull("unit_cost_estimate"))"—" else x.optString("unit_cost_estimate"))));if(!x.isNull("cancelled_at"))GrilladStatusBanner(tr("Annulé")+" · "+x.optString("cancel_reason"),warning=true)else{OutlinedTextField(why,{why=it},label={Text(tr("Motif d’annulation achat"))},modifier=Modifier.fillMaxWidth());TextButton({onSave("cancel_purchase",obj("purchase" to x.optString("id"),"reason" to why))},enabled=enabled&&why.isNotBlank()){Text(tr("Annuler l’achat"))}}}}}
}
