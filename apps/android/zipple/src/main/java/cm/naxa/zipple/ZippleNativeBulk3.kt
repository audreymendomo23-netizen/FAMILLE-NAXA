package cm.naxa.zipple
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONArray
import java.time.LocalDate

// Native Compose adaptation of the existing NAXA Services stock/CRM form, with the same
// server-confirmed action contract as Web. No raw JSON, tenant or identifier entry.
internal class ND(val data:Map<String,JSONObject>){
 fun rows(ds:String,arr:String)=data[ds]?.rows(arr).orEmpty()
 fun find(ds:String,arr:String,id:String?)=rows(ds,arr).firstOrNull{it.optString("id")==id}?:JSONObject()
 fun cash()=data["snapshot"]?.optJSONObject("cash_session")?.optString("id")?.takeIf{it.isNotBlank()}?:error("CASH_REQUIRED")
}
private fun display(o:JSONObject,key:String):String {
 val name=o.optString(key).takeUnless{it.isBlank()||it=="null"}?:o.optString("name").ifBlank{o.optString("label").ifBlank{"#"+o.optString("id").take(8)}}
 val safe=if(name.matches(Regex("[a-f0-9-]{36}")))"#"+name.take(8) else name
 val money=listOf("amount_xaf","total_xaf","balance_xaf","expected_xaf","remaining_cost_xaf","approved_value","restock_cost").firstNotNullOfOrNull{k->o.optString(k).takeIf{it.isNotBlank()&&it!="null"}}
 return safe+(money?.let{" · "+it+" FCFA"}?:"")
}
private fun opts(rows:List<JSONObject>,id:String,label:String)=rows.mapNotNull{v->v.optString(id).takeIf{it.isNotBlank()&&it!="null"}?.let{it to display(v,label)}}
internal data class NF(val key:String,val fr:String,val en:String,val type:String,val optional:Boolean=false,val options:(ND,Map<String,String>)->List<Pair<String,String>> = {_,_->emptyList()},val visible:(Map<String,String>)->Boolean={true})
internal data class NA(val action:String,val fr:String,val en:String,val fields:List<NF>,val owner:Boolean=false,val build:(JSONObject,ND,Map<String,String>)->JSONObject={b,_,_->b},val repeatFields:List<NF> = emptyList(),val arrayKey:String="",val minRows:Int=1,val maxRows:Int=30)
internal data class NG(val id:String,val fr:String,val en:String,val loads:List<String>,val summaries:List<Triple<String,String,String>>,val forms:List<NA>,val owner:Boolean=false)
internal val bulk3Groups=listOf(
 NG("tax","Fiscalité de gestion","Tax management",listOf("tax_snapshot"),listOf(Triple("tax_snapshot","rules","name")),listOf(
  NA("tax_rule_set","Valider un taux TTC par article","Approve gross-inclusive item rate",listOf(NF("item_id","Article","Item","select",options={d,_->opts(d.rows("tax_snapshot","items"),"id","name")}),NF("category","Catégorie fiscale","Tax category","text"),NF("rate_bps","Taux en points de base (100 = 1 %)","Rate in basis points (100 = 1%)","zero"),NF("valid_from","Date d'effet","Effective date","date"),NF("validation_reference","Référence du comptable","Accountant reference","reason")),owner=true,build={b,d,v->b.put("expected_version",d.find("tax_snapshot","items",v["item_id"]).optInt("version"))}),
  NA("tax_report","Calculer un état fiscal de gestion","Calculate management tax report",listOf(NF("from","Début","From","date"),NF("to","Fin","To","date")),owner=true)),owner=true),
 NG("supplier_returns","Retours fournisseurs","Supplier returns",listOf("supplier_return_snapshot"),listOf(Triple("supplier_return_snapshot","returns","reference"),Triple("supplier_return_snapshot","refunds","reference"),Triple("supplier_return_snapshot","credits","reference")),listOf(
  NA("supplier_return","Enregistrer un retour avec avoir","Record supplier return with credit",listOf(NF("receipt_id","Réception d'origine","Original receipt","select",options={d,_->opts(d.rows("supplier_return_snapshot","receipts"),"id","lot_label")}),NF("qty_milli","Quantité retournée","Returned quantity","milli"),NF("reference","Référence avoir fournisseur","Supplier credit reference","text"),NF("reason","Motif","Reason","reason")),owner=true,build={b,d,v->b.put("expected_milli",d.find("supplier_return_snapshot","receipts",v["receipt_id"]).optLong("remaining_milli"))}),
  NA("supplier_refund","Confirmer un remboursement reçu","Record received supplier refund",listOf(NF("purchase_id","Avoir à recouvrer","Supplier credit","select",options={d,_->opts(d.rows("supplier_return_snapshot","credits"),"id","reference")}),NF("amount_xaf","Montant reçu FCFA","Amount received XAF","int"),NF("method","Moyen","Method","select",options={_,_->listOf("cash","bank","mtn_momo","orange_money","card").map{it to it}}),NF("reference","Référence justificative","Evidence reference","text"),NF("reason","Justification","Reason","reason")),owner=true)),owner=true),
 NG("controls","Contrôles ERP","ERP controls",listOf("erp_control_snapshot","procurement_snapshot","erp_snapshot"),listOf(Triple("erp_control_snapshot","purchases","reference"),Triple("erp_control_snapshot","expenses","label"),Triple("erp_control_snapshot","quality","lot_label")),listOf(
  NA("erp_control_set","Définir les validations","Set approval controls",listOf(NF("purchase_threshold","Seuil achats FCFA (vide = désactivé)","Purchase threshold (blank = disabled)","zero",optional=true),NF("expense_threshold","Seuil dépenses FCFA (vide = désactivé)","Expense threshold (blank = disabled)","zero",optional=true),NF("quality_required","Contrôle qualité","Quality check","select",options={_,_->listOf("yes" to "Oui / Yes","no" to "Non / No")}),NF("separate_approver","Approbateur distinct","Separate approver","select",options={_,_->listOf("yes" to "Oui / Yes","no" to "Non / No")}),NF("reason","Motif","Reason","reason")),owner=true,build={b,d,v->b.put("expected_version",d.data["erp_control_snapshot"]?.optJSONObject("policy")?.optInt("version")?:0).put("quality_required",v["quality_required"]=="yes").put("separate_approver",v["separate_approver"]=="yes")}),
  NA("purchase_decide","Valider ou rejeter un achat","Approve or reject purchase",listOf(NF("purchase_id","Commande","Purchase","select",options={d,_->opts(d.rows("erp_control_snapshot","purchases").filter{it.optString("state")=="pending"},"id","reference")}),NF("decision","Décision","Decision","select",options={_,_->listOf("approved" to "Approuver / Approve","rejected" to "Rejeter / Reject")}),NF("reason","Motif","Reason","reason")),owner=true),
  NA("purchase_receive_checked","Contrôler et réceptionner","Inspect and receive",listOf(NF("purchase_id","Commande","Purchase","select",options={d,_->opts(d.rows("erp_control_snapshot","purchases"),"id","reference")}),NF("conversion_id","Conditionnement (facultatif)","Optional supplier unit","select",optional=true,options={d,v->opts(d.rows("erp_snapshot","conversions").filter{it.optString("ingredient_id")==d.find("procurement_snapshot","purchases",v["purchase_id"]).optString("ingredient_id")},"id","label")}),NF("qty_milli","Quantité contrôlée","Inspected quantity","milli"),NF("label","Lot","Batch","text"),NF("expires_on","Péremption","Expiry","date",optional=true),NF("decision","Résultat du contrôle","Inspection result","select",options={_,_->listOf("accepted" to "Conforme / Accepted","rejected" to "Refusé / Rejected")}),NF("reason","Observation qualité","Quality note","reason"))),
  NA("expense_submit","Soumettre une dépense","Submit expense",listOf(NF("category","Catégorie","Category","select",options={_,_->listOf("rent","utilities","transport","staff","maintenance","other").map{it to it}}),NF("label","Libellé","Description","text"),NF("amount_xaf","Montant FCFA","Amount XAF","int"),NF("method","Moyen de paiement","Payment method","select",options={_,_->listOf("cash","bank","mtn_momo","orange_money","card").map{it to it}}),NF("reference","Référence justificative","Evidence reference","text"),NF("expense_date","Date","Date","date"))),
  NA("expense_decide","Valider ou rejeter une dépense","Approve or reject expense",listOf(NF("expense_request_id","Dépense soumise","Submitted expense","select",options={d,_->opts(d.rows("erp_control_snapshot","expenses").filter{it.optString("state")=="pending"},"id","label")}),NF("decision","Décision","Decision","select",options={_,_->listOf("approved" to "Approuver / Approve","rejected" to "Rejeter / Reject")}),NF("reason","Motif","Reason","reason")),owner=true),
  NA("expense_apply","Enregistrer une dépense approuvée","Record approved expense",listOf(NF("expense_request_id","Ma dépense approuvée","My approved expense","select",options={d,_->opts(d.rows("erp_control_snapshot","expenses").filter{it.optString("state")=="approved"&&it.optString("member_id")==d.data["erp_control_snapshot"]?.optString("member_id")},"id","label")})))
 )),
 NG("purchases","Achats et inventaires","Purchases and inventory",listOf("erp_snapshot","procurement_snapshot","inventory_gain_snapshot","purchase_conversion_snapshot"),listOf(Triple("purchase_conversion_snapshot","events","label"),Triple("procurement_snapshot","purchases","reference"),Triple("procurement_snapshot","suppliers","name"),Triple("inventory_gain_snapshot","requests","lot_label")),listOf(
  NA("supplier_add","Créer un fournisseur","Create supplier",listOf(NF("name","Nom","Name","text"),NF("phone","Téléphone","Phone","text",optional=true),NF("whatsapp","WhatsApp","WhatsApp","text",optional=true),NF("terms_days","Délai en jours","Terms days","zero")),build={b,_,_->if(b.isNull("phone"))b.put("phone","");if(b.isNull("whatsapp"))b.put("whatsapp","");b}),
  NA("purchase_create","Commander une matière","Order ingredient",listOf(NF("supplier_id","Fournisseur","Supplier","select",options={d,v-> opts(d.rows("procurement_snapshot","suppliers"),"id","name")}),NF("ingredient_id","Matière","Ingredient","select",options={d,v-> opts(d.rows("erp_snapshot","ingredients"),"id","name")}),NF("reference","Référence commande","Purchase reference","text"),NF("qty_milli","Quantité de base","Base quantity","milli"),NF("total_xaf","Coût total FCFA","Total XAF","int"))),
  NA("purchase_batch_create","Commande multi-lignes","Multi-line purchase",listOf(NF("supplier_id","Fournisseur","Supplier","select",options={d,_->opts(d.rows("procurement_snapshot","suppliers"),"id","name")}),NF("reference","Référence commande","Purchase reference","text")),repeatFields=listOf(NF("ingredient_id","Matière","Ingredient","select",options={d,_->opts(d.rows("erp_snapshot","ingredients"),"id","name")}),NF("qty_milli","Quantité de base","Base quantity","milli"),NF("total_xaf","Coût total FCFA","Total XAF","int")),arrayKey="lines",minRows=2,maxRows=50),
  NA("purchase_create_converted","Commande en conditionnement fournisseur","Purchase in supplier unit",listOf(NF("supplier_id","Fournisseur","Supplier","select",options={d,_->opts(d.rows("procurement_snapshot","suppliers"),"id","name")}),NF("ingredient_id","Matière","Ingredient","select",options={d,_->opts(d.rows("erp_snapshot","ingredients"),"id","name")}),NF("conversion_id","Conditionnement","Unit","select",options={d,v->opts(d.rows("erp_snapshot","conversions").filter{it.optString("ingredient_id")==v["ingredient_id"]},"id","label")}),NF("reference","Référence commande","Purchase reference","text"),NF("qty_milli","Quantité conditionnement","Supplier quantity","milli"),NF("total_xaf","Coût total FCFA","Total XAF","int"))),
  NA("purchase_receive_converted","Réception en conditionnement","Receive supplier unit",listOf(NF("purchase_id","Commande fournisseur","Purchase order","select",options={d,_->opts(d.rows("procurement_snapshot","purchases"),"id","reference")}),NF("conversion_id","Conditionnement","Unit","select",options={d,v->opts(d.rows("erp_snapshot","conversions").filter{it.optString("ingredient_id")==d.find("procurement_snapshot","purchases",v["purchase_id"]).optString("ingredient_id")},"id","label")}),NF("qty_milli","Quantité reçue","Received quantity","milli"),NF("label","Lot","Lot","text"),NF("expires_on","Péremption facultative","Optional expiry","date",optional=true))),
  NA("purchase_receive","Réceptionner une commande","Receive purchase",listOf(NF("purchase_id","Commande fournisseur","Purchase order","select",options={d,v-> opts(d.rows("procurement_snapshot","purchases"),"id","reference")}),NF("qty_milli","Quantité reçue","Received quantity","milli"),NF("label","Lot de réception","Receipt lot","text"),NF("expires_on","Péremption facultative","Optional expiry","date",optional=true))),
  NA("supplier_pay","Enregistrer un règlement fournisseur","Record supplier payment",listOf(NF("purchase_id","Commande fournisseur","Purchase order","select",options={d,v-> opts(d.rows("procurement_snapshot","purchases"),"id","reference")}),NF("amount_xaf","Montant FCFA","Amount XAF","int"),NF("method","Moyen de règlement","Payment method","select",options={_,_->listOf("cash" to "Espèces / Cash","bank" to "Banque / Bank","mtn_momo" to "MTN MoMo","orange_money" to "Orange Money","card" to "Carte / Card")}),NF("reference","Référence justificative","Evidence reference","text"))),
  NA("count_lot","Comptage physique (perte ou égalité)","Physical count (loss or equal)",listOf(NF("lot_id","Lot","Lot","select",options={d,v-> opts(d.rows("erp_snapshot","lots"),"id","lot_label")}),NF("counted_milli","Quantité comptée","Counted quantity","milli0"),NF("reason","Motif","Reason","reason")),build={b,d,v->b.put("expected_milli",d.find("erp_snapshot","lots",v["lot_id"]).optLong("remaining_milli"))}),
  NA("inventory_gain_request","Soumettre un excédent","Submit inventory gain",listOf(NF("lot_id","Lot","Lot","select",options={d,v-> opts(d.rows("erp_snapshot","lots"),"id","lot_label")}),NF("counted_milli","Quantité comptée totale","Total counted quantity","milli"),NF("reason","Motif","Reason","reason")),build={b,d,v->b.put("expected_milli",d.find("erp_snapshot","lots",v["lot_id"]).optLong("remaining_milli"))}),
  NA("inventory_gain_decide","Approuver ou rejeter un excédent","Review inventory gain",listOf(NF("gain_id","Excédent en attente","Pending gain","select",options={d,v-> opts(d.rows("inventory_gain_snapshot","requests").filter{it.optString("state")=="pending"},"id","lot_label")}),NF("decision","Décision","Decision","select",options={_,_->listOf("approved" to "Approuver / Approve","rejected" to "Rejeter / Reject")}),NF("value_xaf","Valorisation FCFA","Value XAF","zero",visible={it["decision"]=="approved"}),NF("evidence","Justification","Evidence","reason")),owner=true)
 ),owner=false),
 NG("transfers","Transferts de matières","Material transfers",listOf("transfer_snapshot","erp_snapshot"),listOf(Triple("transfer_snapshot","transfers","state")),listOf(
  NA("transfer_request","Demander un transfert","Request transfer",listOf(NF("destination_site","Site destinataire","Destination site","select",options={d,v-> opts(d.rows("transfer_snapshot","sites"),"id","name")}),NF("source_lot","Lot source","Source batch","select",options={d,v-> opts(d.rows("erp_snapshot","lots"),"id","lot_label")}),NF("destination_ingredient","Article destinataire","Destination item","select",options={d,v-> opts(d.rows("transfer_snapshot","sites").firstOrNull{it.optString("id")==v["destination_site"]}?.rows("ingredients").orEmpty(),"id","name")}),NF("qty_milli","Quantité transférée","Transferred quantity","milli"))),
  NA("transfer_decide","Approuver ou annuler","Approve or cancel",listOf(NF("transfer_id","Transfert","Transfer","select",options={d,v-> opts(d.rows("transfer_snapshot","transfers").filter{it.optString("state")=="requested"},"id","state")}),NF("decision","Décision","Decision","select",options={_,_->listOf("approved" to "Approuver / Approve","cancelled" to "Annuler / Cancel")}))),
  NA("transfer_dispatch","Expédier","Dispatch",listOf(NF("transfer_id","Transfert","Transfer","select",options={d,v-> opts(d.rows("transfer_snapshot","transfers").filter{it.optString("state")=="approved"},"id","state")}))),
  NA("transfer_receive","Réceptionner le transfert","Receive transfer",listOf(NF("transfer_id","Transfert","Transfer","select",options={d,v-> opts(d.rows("transfer_snapshot","transfers").filter{it.optString("state")=="in_transit"},"id","state")}),NF("qty_milli","Quantité reçue","Received quantity","milli0"),NF("reason","Motif d'écart","Discrepancy reason","text",optional=true)),build={b,_,_->if(b.isNull("reason"))b.put("reason","");b})
 ),owner=false),
 NG("prepared","Transferts de préparations","Prepared transfers",listOf("prepared_transfer_snapshot"),listOf(Triple("prepared_transfer_snapshot","transfers","state")),listOf(
  NA("prepared_transfer_request","Demander un transfert","Request transfer",listOf(NF("destination_site","Site destinataire","Destination site","select",options={d,v-> opts(d.rows("prepared_transfer_snapshot","sites"),"id","name")}),NF("source_batch","Lot source","Source batch","select",options={d,v-> opts(d.rows("prepared_transfer_snapshot","batches"),"id","name")}),NF("destination_item","Article destinataire","Destination item","select",options={d,v-> opts(d.rows("prepared_transfer_snapshot","sites").firstOrNull{it.optString("id")==v["destination_site"]}?.rows("items").orEmpty(),"id","name")}),NF("servings","Quantité transférée","Transferred quantity","int"))),
  NA("prepared_transfer_decide","Approuver ou annuler","Approve or cancel",listOf(NF("transfer_id","Transfert","Transfer","select",options={d,v-> opts(d.rows("prepared_transfer_snapshot","transfers").filter{it.optString("state")=="requested"},"id","state")}),NF("decision","Décision","Decision","select",options={_,_->listOf("approved" to "Approuver / Approve","cancelled" to "Annuler / Cancel")}))),
  NA("prepared_transfer_dispatch","Expédier","Dispatch",listOf(NF("transfer_id","Transfert","Transfer","select",options={d,v-> opts(d.rows("prepared_transfer_snapshot","transfers").filter{it.optString("state")=="approved"},"id","state")}))),
  NA("prepared_transfer_receive","Réceptionner le transfert","Receive transfer",listOf(NF("transfer_id","Transfert","Transfer","select",options={d,v-> opts(d.rows("prepared_transfer_snapshot","transfers").filter{it.optString("state")=="in_transit"},"id","state")}),NF("servings","Quantité reçue","Received quantity","zero"),NF("reason","Motif d'écart","Discrepancy reason","text",optional=true)),build={b,_,_->if(b.isNull("reason"))b.put("reason","");b})
 ),owner=false),
 NG("packaging","Consignes","Packaging deposits",listOf("container_snapshot"),listOf(Triple("container_snapshot","accounts","label"),Triple("container_snapshot","finance","reference")),listOf(
  NA("container_account","Créer un compte de consigne","Create deposit account",listOf(NF("side","Type de partenaire","Partner type","select",options={_,_->listOf("supplier" to "Fournisseur / Supplier","customer" to "Client / Customer")}),NF("supplier_id","Fournisseur","Supplier","select",options={d,_->opts(d.rows("container_snapshot","suppliers"),"id","name")},visible={it["side"]=="supplier"}),NF("customer_id","Client","Customer","select",options={d,_->opts(d.rows("container_snapshot","customers"),"id","name")},visible={it["side"]=="customer"}),NF("label","Libellé","Label","text"),NF("unit_deposit_xaf","Consigne unitaire FCFA","Unit deposit XAF","zero")),build={b,_,_->b.remove("side");b}),
  NA("container_move","Mouvement de consigne","Move packaging",listOf(NF("account_id","Compte","Account","select",options={d,v-> opts(d.rows("container_snapshot","accounts"),"id","label")}),NF("kind","Mouvement","Movement","select",options={_,_->listOf("issued" to "Remis / Issued","returned" to "Retourné / Returned","lost" to "Perdu / Lost")}),NF("qty","Quantité","Quantity","int"),NF("reason","Motif","Reason","text",optional=true)),build={b,_,_->if(b.isNull("reason"))b.put("reason","");b}),
  NA("container_finance_record","Règlement de consigne","Record deposit settlement",listOf(NF("event_id","Mouvement","Movement","select",options={d,v-> opts(d.rows("container_snapshot","events").filter{it.optString("kind") in setOf("issued","returned")},"id","kind")}),NF("amount_xaf","Montant FCFA","Amount XAF","int"),NF("method","Moyen de règlement","Payment method","select",options={_,_->listOf("cash" to "Espèces / Cash","bank" to "Banque / Bank","mtn_momo" to "MTN MoMo","orange_money" to "Orange Money","card" to "Carte / Card")}),NF("reference","Référence","Reference","text")))
 ),owner=false),
 NG("production","Recettes, conversion et vente directe","Recipes, conversion and direct sales",listOf("erp_snapshot","snapshot","direct_sale_snapshot","intermediate_snapshot"),listOf(Triple("intermediate_snapshot","conversions","name"),Triple("direct_sale_snapshot","rules","name"),Triple("erp_snapshot","recipe_versions","version")),listOf(
  NA("conversion_add","Définir une conversion","Define unit conversion",listOf(NF("ingredient_id","Matière","Ingredient","select",options={d,v-> opts(d.rows("erp_snapshot","ingredients"),"id","name")}),NF("label","Unité alternative","Alternative unit","text"),NF("base_milli_per_unit","Quantité de base par unité","Base quantity per unit","milli"))),
  NA("lot_receive_converted","Réception en unité alternative","Receive alternate unit",listOf(NF("ingredient_id","Matière","Ingredient","select",options={d,v-> opts(d.rows("erp_snapshot","ingredients"),"id","name")}),NF("conversion_id","Conversion","Conversion","select",options={d,v->opts(d.rows("erp_snapshot","conversions").filter{it.optString("ingredient_id")==v["ingredient_id"]},"id","label")}),NF("label","Lot","Lot","text"),NF("supplier","Fournisseur","Supplier","text"),NF("qty_milli","Quantité reçue (unité alternative)","Received alternate quantity","milli"),NF("cost_xaf","Coût FCFA","Cost XAF","zero"),NF("expires_on","Péremption facultative","Optional expiry","date",optional=true))),
  NA("direct_sale_set","Configurer une vente directe","Configure direct sale",listOf(NF("item_id","Article","Item","select",options={d,v-> opts(d.rows("snapshot","items"),"id","name")}),NF("ingredient_id","Matière","Ingredient","select",options={d,v-> opts(d.rows("erp_snapshot","ingredients"),"id","name")}),NF("qty_milli","Quantité de base par unité vendue","Base quantity per sales unit","milli"),NF("reason","Motif","Reason","reason")),owner=true),
  NA("recipe_define","Créer une recette","Create recipe",listOf(NF("item_id","Article","Item","select",options={d,_->opts(d.rows("snapshot","items"),"id","name")})),repeatFields=listOf(NF("ingredient_id","Matière","Ingredient","select",options={d,_->opts(d.rows("erp_snapshot","ingredients"),"id","name")}),NF("qty_milli","Quantité de base","Base quantity","milli")),arrayKey="components",minRows=1,maxRows=30),
  NA("recipe_revise","Réviser une recette","Revise recipe",listOf(NF("item_id","Article","Item","select",options={d,_->opts(d.rows("snapshot","items"),"id","name")}),NF("reason","Motif","Reason","reason")),build={b,d,v->b.put("expected_version",d.rows("erp_snapshot","recipe_versions").filter{it.optString("item_id")==v["item_id"]}.maxOfOrNull{it.optInt("version")}?:0)},repeatFields=listOf(NF("ingredient_id","Matière","Ingredient","select",options={d,_->opts(d.rows("erp_snapshot","ingredients"),"id","name")}),NF("qty_milli","Quantité de base","Base quantity","milli")),arrayKey="components",minRows=1,maxRows=30),
  NA("intermediate_convert","Transformer en matière intermédiaire","Convert to intermediate ingredient",listOf(NF("batch_id","Lot préparé","Prepared batch","select",options={d,_->opts(d.rows("intermediate_snapshot","batches"),"id","name")}),NF("ingredient_id","Matière obtenue","Output ingredient","select",options={d,_->opts(d.rows("erp_snapshot","ingredients"),"id","name")}),NF("servings","Portions transformées","Converted servings","int"),NF("qty_milli","Quantité réellement obtenue","Actual output quantity","milli"),NF("expires_on","Date limite","Expiry date","date"),NF("reason","Justification","Evidence","reason"))),
  NA("produce","Confirmer une production","Confirm production",listOf(NF("item_id","Article","Item","select",options={d,v-> opts(d.rows("snapshot","items"),"id","name")}),NF("servings","Portions préparées","Prepared servings","int")))
 ),owner=false),
 NG("braise","Braiseur et péremption","Grilling and expiry",listOf("snapshot","braise_snapshot","weighted_snapshot","preparation_expiry_snapshot"),listOf(Triple("braise_snapshot","yields","name"),Triple("weighted_snapshot","batches","name"),Triple("preparation_expiry_snapshot","batches","name")),listOf(
  NA("braise_measure","Mesurer le rendement","Measure yield",listOf(NF("batch_id","Lot de braisage","Grilling batch","select",options={d,v-> opts(d.rows("braise_snapshot","batches"),"id","name")}),NF("ingredient_id","Matière principale","Primary ingredient","select",options={d,v-> opts(d.rows("braise_snapshot","batches").firstOrNull{it.optString("id")==v["batch_id"]}?.rows("ingredients").orEmpty(),"id","name")}),NF("raw_g","Poids cru g","Raw g","int"),NF("cooked_g","Poids cuit g","Cooked g","int"),NF("sellable_g","Poids vendable g","Sellable g","int"),NF("note","Note de pesée","Weighing note","text",optional=true)),build={b,_,_->if(b.isNull("note"))b.put("note","");b}),
  NA("braise_discard","Déclasser des invendus","Discard unsold items",listOf(NF("yield_id","Lot mesuré","Measured batch","select",options={d,v-> opts(d.rows("braise_snapshot","yields"),"id","name")}),NF("servings","Portions perdues","Lost servings","int"),NF("reason","Motif","Reason","reason"))),
  NA("weighted_rule_set","Configurer la vente au poids","Configure weighted sale",listOf(NF("item_id","Article","Item","select",options={d,v-> opts(d.rows("snapshot","items"),"id","name")}),NF("quantum_g","Unité commerciale en grammes","Sales quantum grams","int"),NF("reason","Motif","Reason","reason")),owner=true),
  NA("weighted_produce","Confirmer une production pesée","Confirm weighed production",listOf(NF("item_id","Article pesé","Weighed item","select",options={d,v-> opts(d.rows("weighted_snapshot","rules"),"item_id","name")}),NF("ingredient_id","Matière principale","Primary ingredient","select",options={d,v-> opts(d.rows("weighted_snapshot","rules").firstOrNull{it.optString("item_id")==v["item_id"]}?.rows("ingredients").orEmpty(),"id","name")}),NF("input_units","Multiplicateur de recette","Recipe multiplier","int"),NF("raw_g","Poids cru g","Raw g","int"),NF("cooked_g","Poids cuit g","Cooked g","int"),NF("sellable_g","Poids vendable g","Sellable g","int"),NF("note","Note de pesée","Weighing note","text",optional=true)),build={b,_,_->if(b.isNull("note"))b.put("note","");b}),
  NA("preparation_expiry_set","Valider une durée de conservation","Approve shelf life",listOf(NF("item_id","Préparation","Prepared item","select",options={d,v-> opts(d.rows("preparation_expiry_snapshot","items"),"id","name")}),NF("hours","Durée en heures","Hours","int"),NF("reason","Motif","Reason","reason")),owner=true),
  NA("preparation_expiry_discard","Déclasser un lot périmé","Discard expired batch",listOf(NF("batch_id","Lot périmé","Expired batch","select",options={d,v-> opts(d.rows("preparation_expiry_snapshot","batches").filter{it.optBoolean("expired")},"id","name")}),NF("reason","Motif","Reason","reason")))
 ),owner=false),
 NG("credit","Ardoises et recouvrement","Credit and collections",listOf("credit_snapshot","snapshot"),listOf(Triple("credit_snapshot","accounts","name"),Triple("credit_snapshot","sales","due_on"),Triple("credit_snapshot","payments","reference")),listOf(
  NA("credit_account_add","Autoriser un plafond","Approve credit limit",listOf(NF("customer_id","Client","Customer","select",options={d,v-> opts(d.rows("credit_snapshot","customers"),"id","name")}),NF("limit_xaf","Plafond FCFA","Limit XAF","int")),owner=true),
  NA("credit_authorize","Autoriser une vente à crédit","Authorize credit sale",listOf(NF("account_id","Compte d'ardoise","Credit account","select",options={d,v-> opts(d.rows("credit_snapshot","accounts"),"id","name")}),NF("order_id","Commande servie","Served order","select",options={d,v-> opts(d.rows("snapshot","orders").filter{it.optString("status")=="served"&&!it.optBoolean("settled")&&!it.optBoolean("paid")},"id","number")}),NF("due_on","Échéance","Due date","date"),NF("reason","Motif","Reason","reason")),owner=true,build={b,d,_->b.put("cash_id",d.cash())}),
  NA("credit_collect","Enregistrer un règlement","Record collection",listOf(NF("sale_id","Créance","Receivable","select",options={d,v-> opts(d.rows("credit_snapshot","sales").filter{it.optLong("balance_xaf")>0},"id","due_on")}),NF("amount_xaf","Montant reçu FCFA","Received XAF","int"),NF("method","Moyen de règlement","Payment method","select",options={_,_->listOf("cash" to "Espèces / Cash","bank" to "Banque / Bank","mtn_momo" to "MTN MoMo","orange_money" to "Orange Money","card" to "Carte / Card")}),NF("reference","Référence (hors espèces)","Reference (noncash)","text",optional=true)),build={b,d,_->b.put("cash_id",d.cash());if(b.optString("method")=="cash")b.put("reference",JSONObject.NULL);b}),
  NA("credit_limit_revise","Réviser un plafond","Revise credit limit",listOf(NF("account_id","Compte d'ardoise","Credit account","select",options={d,v-> opts(d.rows("credit_snapshot","accounts"),"id","name")}),NF("limit_xaf","Nouveau plafond FCFA","New limit XAF","int"),NF("reason","Motif","Reason","reason")),owner=true,build={b,d,v->b.put("expected_xaf",d.find("credit_snapshot","accounts",v["account_id"]).optLong("limit_xaf"))}),
  NA("credit_followup","Planifier une relance","Schedule follow-up",listOf(NF("sale_id","Créance","Receivable","select",options={d,v-> opts(d.rows("credit_snapshot","sales").filter{it.optLong("balance_xaf")>0},"id","due_on")}),NF("due_on","Date de relance","Follow-up date","date"),NF("channel","Canal","Channel","select",options={_,_->listOf("telephone" to "Téléphone / Phone","whatsapp" to "WhatsApp","in_person" to "Sur place / In person")})))
 ),owner=false),
 NG("ledger","Comptabilité et états de gestion","Accounting and statements",listOf("ledger_snapshot","ledger_mapping_snapshot"),listOf(Triple("ledger_mapping_snapshot","rules","kind"),Triple("ledger_snapshot","accounts","code"),Triple("ledger_snapshot","entries","label"),Triple("ledger_snapshot","pending","label")),listOf(
  NA("ledger_account_add","Créer un compte","Create account",listOf(NF("code","Code comptable","Account code","text"),NF("label","Libellé","Label","text"),NF("section","Section","Section","text"))),
  NA("ledger_mapping_set","Valider une affectation comptable","Approve account mapping",listOf(NF("kind","Type d’opération","Source kind","select",options={_,_->listOf("sale" to "sale","credit_sale" to "credit_sale","credit_payment" to "credit_payment","sale_cost" to "sale_cost","purchase_receipt" to "purchase_receipt","supplier_payment" to "supplier_payment","expense" to "expense","inventory_loss" to "inventory_loss","deposit_in" to "deposit_in","deposit_out" to "deposit_out","braise_loss" to "braise_loss","transfer_loss" to "transfer_loss","prepared_transfer_loss" to "prepared_transfer_loss","refund" to "refund","withdrawal" to "withdrawal","prepared_expiry_loss" to "prepared_expiry_loss","inventory_gain" to "inventory_gain","credit_note" to "credit_note","credit_refund" to "credit_refund","stock_return" to "stock_return","supplier_return" to "supplier_return","supplier_refund" to "supplier_refund")}),NF("journal","Journal","Journal","text"),NF("debit_account","Compte débit classé","Classified debit account","select",options={d,_->opts(d.rows("ledger_mapping_snapshot","accounts"),"id","code")}),NF("credit_account","Compte crédit classé","Classified credit account","select",options={d,_->opts(d.rows("ledger_mapping_snapshot","accounts"),"id","code")}),NF("reason","Motif de validation","Approval reason","reason")),build={b,d,v->b.put("expected_version",d.rows("ledger_mapping_snapshot","rules").filter{it.optString("kind")==v["kind"]&&it.optBoolean("active")}.maxOfOrNull{it.optInt("version")}?:0)}),
  NA("ledger_post_mapped","Comptabiliser selon une affectation validée","Post using approved mapping",listOf(NF("mapping_id","Affectation active","Active mapping","select",options={d,_->opts(d.rows("ledger_mapping_snapshot","rules").filter{it.optBoolean("active")},"id","kind")}),NF("source_id","Opération compatible","Matching source","select",options={d,v->opts(d.rows("ledger_snapshot","pending").filter{x->x.optString("kind")==d.find("ledger_mapping_snapshot","rules",v["mapping_id"]).optString("kind") },"source_id","label")}),NF("label","Libellé","Description","reason"))),
  NA("ledger_post","Comptabiliser une opération","Post operation",listOf(NF("source","Opération d'origine","Source operation","select",options={d,_->d.rows("ledger_snapshot","pending").map{(it.optString("kind")+":"+it.optString("source_id")) to display(it,"label")}}),NF("journal","Journal","Journal","text"),NF("debit_account","Compte débit","Debit account","select",options={d,v-> opts(d.rows("ledger_snapshot","accounts"),"id","code")}),NF("credit_account","Compte crédit","Credit account","select",options={d,v-> opts(d.rows("ledger_snapshot","accounts"),"id","code")}),NF("label","Libellé","Description","reason")),build={b,_,v->b.remove("source");val s=v.getValue("source").split(":");b.put("kind",s[0]).put("source_id",s[1])}),
  NA("ledger_post_split","Ventiler une écriture","Allocate journal entry",listOf(NF("source","Opération d'origine","Source operation","select",options={d,_->d.rows("ledger_snapshot","pending").map{(it.optString("kind")+":"+it.optString("source_id")) to display(it,"label")}}),NF("journal","Journal","Journal","text"),NF("label","Libellé","Description","reason")),build={b,_,v->b.remove("source");val s=v.getValue("source").split(":");b.put("kind",s[0]).put("source_id",s[1])},repeatFields=listOf(NF("account_id","Compte","Account","select",options={d,_->opts(d.rows("ledger_snapshot","accounts"),"id","code")}),NF("side","Sens","Side","select",options={_,_->listOf("debit" to "Débit / Debit","credit" to "Crédit / Credit")}),NF("amount_xaf","Montant FCFA","Amount XAF","exact")),arrayKey="lines",minRows=2,maxRows=20),
  NA("ledger_correct","Contrepasser et corriger","Reverse and correct",listOf(NF("entry_id","Écriture d'origine","Original entry","select",options={d,_->opts(d.rows("ledger_snapshot","entries").filter{!it.optBoolean("corrected")&&it.optString("source_kind")!="correction_reverse"},"id","label")}),NF("reason","Motif","Reason","reason")),repeatFields=listOf(NF("account_id","Compte","Account","select",options={d,_->opts(d.rows("ledger_snapshot","accounts"),"id","code")}),NF("side","Sens","Side","select",options={_,_->listOf("debit" to "Débit / Debit","credit" to "Crédit / Credit")}),NF("amount_xaf","Montant FCFA","Amount XAF","exact")),arrayKey="lines",minRows=2,maxRows=20),
  NA("ledger_classify","Classer un compte","Classify account",listOf(NF("account_id","Compte","Account","select",options={d,v-> opts(d.rows("ledger_snapshot","accounts"),"id","code")}),NF("kind","Classe","Class","select",options={_,_->listOf("asset" to "Actif / Asset","liability" to "Dettes / Liabilities","equity" to "Capitaux / Equity","revenue" to "Produits / Revenue","expense" to "Charges / Expenses")}),NF("reason","Motif","Reason","reason"))),
  NA("ledger_statement","Calculer les états de gestion","Calculate statements",listOf(NF("from","Début","From","date"),NF("to","Fin","To","date"))),
  NA("ledger_group_statement","Consolider les établissements autorisés","Consolidate authorized sites",listOf(NF("from","Début","From","date"),NF("to","Fin","To","date"))),
  NA("ledger_close","Clôturer une période","Close period",listOf(NF("through_date","Clôturé jusqu'au","Close through","date"),NF("reason","Motif","Reason","reason")))
 ),owner=true),
 NG("cash","Caisses et trésorerie","Cash desks and treasury",listOf("cash_desks_snapshot","cash_outflows_snapshot","treasury_snapshot","snapshot"),listOf(Triple("cash_desks_snapshot","desks","label"),Triple("cash_outflows_snapshot","outflows","reason"),Triple("treasury_snapshot","links","reference")),listOf(
  NA("cash_desk_add","Créer une caisse","Create cash desk",listOf(NF("label","Nom de la caisse","Desk name","text"),NF("member_id","Caissier affecté","Assigned cashier","select",options={d,_->opts(d.rows("cash_desks_snapshot","members"),"id","login")})),owner=true),
  NA("cash_desk_open","Ouvrir une caisse dédiée","Open dedicated cash desk",listOf(NF("desk_id","Caisse","Cash desk","select",options={d,v-> opts(d.rows("cash_desks_snapshot","desks").filter{it.isNull("cash_id")},"id","label")}),NF("opening_xaf","Fond initial FCFA","Opening XAF","zero"))),
  NA("cash_close","Clôturer une caisse dédiée","Close dedicated cash desk",listOf(NF("cash_id","Caisse ouverte","Open cash desk","select",options={d,v-> opts(d.rows("cash_desks_snapshot","desks").filter{!it.isNull("cash_id")},"cash_id","label")}),NF("counted_xaf","Espèces comptées FCFA","Counted XAF","zero"))),
  NA("cash_record","Encaisser sur caisse dédiée","Record dedicated desk sale",listOf(NF("cash_id","Caisse ouverte","Open cash desk","select",options={d,v-> opts(d.rows("cash_desks_snapshot","desks").filter{!it.isNull("cash_id")},"cash_id","label")}),NF("order_id","Commande servie","Served order","select",options={d,v-> opts(d.rows("snapshot","orders").filter{it.optString("status")=="served"&&!it.optBoolean("settled")&&!it.optBoolean("paid")},"id","number")}),NF("method","Moyen de règlement","Payment method","select",options={_,_->listOf("cash" to "Espèces / Cash","bank" to "Banque / Bank","mtn_momo" to "MTN MoMo","orange_money" to "Orange Money","card" to "Carte / Card")}),NF("reference","Référence (hors espèces)","Reference (noncash)","text",optional=true)),build={b,d,v->if(b.optString("method")=="cash")b.put("reference",JSONObject.NULL);b.put("amount_xaf",d.find("snapshot","orders",v["order_id"]).optLong("total_xaf"))}),
  NA("cash_record_mixed","Encaisser un paiement partagé","Record split payment",listOf(NF("cash_id","Caisse ouverte","Open desk","select",options={d,_->opts(d.rows("cash_desks_snapshot","desks").filter{!it.isNull("cash_id")},"cash_id","label")}),NF("order_id","Commande servie","Served order","select",options={d,_->opts(d.rows("snapshot","orders").filter{it.optString("status")=="served"&&!it.optBoolean("settled")&&!it.optBoolean("paid")},"id","number")})),repeatFields=listOf(NF("method","Moyen de paiement","Payment method","select",options={_,_->listOf("cash" to "Espèces / Cash","bank" to "Banque / Bank","mtn_momo" to "MTN MoMo","orange_money" to "Orange Money","card" to "Carte / Card")}),NF("amount_xaf","Montant FCFA","Amount XAF","int"),NF("reference","Référence hors espèces","Noncash reference","text",visible={it["method"]!="cash"})),arrayKey="tenders",minRows=2,maxRows=5),
  NA("cash_outflow_record","Retrait ou décaissement","Withdrawal or expense disbursement",listOf(NF("cash_id","Caisse ouverte","Open cash desk","select",options={d,v-> opts(d.rows("cash_outflows_snapshot","sessions"),"id","label")}),NF("kind","Sortie","Outflow","select",options={_,_->listOf("withdrawal" to "Retrait / Withdrawal","expense" to "Dépense / Expense","refund" to "Remboursement / Refund")}),NF("source_id","Opération d'origine","Original operation","select",options={d,v->opts(d.rows("cash_outflows_snapshot",if(v["kind"]=="expense")"expenses" else "refundable"),"id",if(v["kind"]=="expense")"label" else "order_id")},visible={it["kind"] in setOf("expense","refund")}),NF("method","Moyen de règlement","Payment method","select",options={_,_->listOf("cash" to "Espèces / Cash","bank" to "Banque / Bank","mtn_momo" to "MTN MoMo","orange_money" to "Orange Money","card" to "Carte / Card")}),NF("amount_xaf","Montant FCFA","Amount XAF","int"),NF("reference","Référence","Reference","text"),NF("reason","Motif","Reason","reason")),owner=true),
  NA("treasury_reconcile","Rapprocher un règlement","Reconcile settlement",listOf(NF("source","Opération d'origine","Source operation","select",options={d,_->d.rows("treasury_snapshot","pending").map{(it.optString("kind")+":"+it.optString("source_id")) to display(it,"label")}}),NF("cash_id","Caisse (espèces)","Cash desk (cash)","select",options={d,_->opts(d.rows("treasury_snapshot","sessions"),"id","label")},optional=true),NF("proof","Justification","Evidence","reason")),owner=true,build={b,_,v->b.remove("source");val s=v.getValue("source").split(":");b.put("kind",s[0]).put("source_id",s[1])})
 ),owner=true),
 NG("commercial","Avoirs et retours","Commercial credit notes and returns",listOf("commercial_snapshot"),listOf(Triple("commercial_snapshot","notes","reason"),Triple("commercial_snapshot","returns","name")),listOf(
  NA("credit_note_record","Réduire une créance","Reduce receivable",listOf(NF("sale_id","Créance","Receivable","select",options={d,v-> opts(d.rows("commercial_snapshot","credit_sales").filter{it.optLong("balance_xaf")>0},"id","order_id")}),NF("amount_xaf","Montant FCFA","Amount XAF","int"),NF("reason","Motif","Reason","reason"))),
  NA("credit_note_record","Rembourser un règlement de créance","Refund a credit payment",listOf(NF("sale_id","Vente à crédit","Credit sale","select",options={d,v-> opts(d.rows("commercial_snapshot","credit_sales"),"id","order_id")}),NF("payment_id","Règlement d'origine","Original payment","select",options={d,v-> opts(d.rows("commercial_snapshot","credit_sales").firstOrNull{it.optString("id")==v["sale_id"]}?.rows("payments").orEmpty(),"id","method")}),NF("cash_id","Caisse ouverte","Open cash desk","select",options={d,v-> opts(d.rows("commercial_snapshot","sessions"),"id","label")}),NF("amount_xaf","Montant FCFA","Amount XAF","int"),NF("reference","Référence","Reference","text"),NF("reason","Motif","Reason","reason"))),
  NA("sale_return_record","Enregistrer un retour physique","Record physical return",listOf(NF("receipt_id","Reçu d'origine","Original receipt","select",options={d,v-> opts(d.rows("commercial_snapshot","receipts"),"id","service_number")}),NF("item_id","Article retourné","Returned item","select",options={d,v-> opts(d.rows("commercial_snapshot","receipts").firstOrNull{it.optString("id")==v["receipt_id"]}?.rows("lines").orEmpty(),"item_id","name")}),NF("qty","Quantité","Quantity","int"),NF("disposition","État et destination","Condition and disposition","select",options={_,_->listOf("destroyed" to "Détruit / Destroyed","quarantine" to "Mise à l'écart / Quarantine","restock" to "Scellé et lot contrôlé / Sealed and verified")}),NF("lot_id","Lot original vérifié","Verified original lot","select",options={d,v->opts(d.find("commercial_snapshot","receipts",v["receipt_id"]).rows("lines").firstOrNull{it.optString("item_id")==v["item_id"]}?.rows("lots").orEmpty(),"id","label")},visible={it["disposition"]=="restock"}),NF("reason","Motif","Reason","reason")))
 ),owner=true)
)
private fun fieldBody(fields:List<NF>,data:ND,values:Map<String,String>):JSONObject{
 val body=JSONObject()
 for(f in fields){
  if(!f.visible(values)){body.put(f.key,JSONObject.NULL);continue}
  val raw=values[f.key].orEmpty().trim()
  if(raw.isEmpty()&&f.optional){body.put(f.key,JSONObject.NULL);continue}
  require(raw.isNotEmpty())
  val v:Any=when(f.type){
   "select"->{require(f.options(data,values).any{it.first==raw});raw}
   "int","zero"->{val n=ZippleErpNumbers.integer(raw)?:error("INVALID_AMOUNT");require(n>0||f.type=="zero");n}
   "milli","milli0"->{val n=ZippleErpNumbers.milli(raw)?:error("INVALID_QUANTITY");require(n in (if(f.type=="milli0")0L else 1L)..1000000000L);n}
   "exact"->{require(Regex("[1-9][0-9]{0,17}").matches(raw));raw}
   "date"->{LocalDate.parse(raw);raw}
   "reason"->{require(raw.length in 5..500);raw}
   else->{require(raw.length<=500);raw}
  }
  body.put(f.key,v)
 }
 return body
}
internal fun bulk3Body(form:NA,data:ND,values:Map<String,String>,repeated:List<Map<String,String>> = emptyList()):JSONObject{
 val body=form.build(fieldBody(form.fields,data,values),data,values)
 if(form.repeatFields.isNotEmpty()){
  require(repeated.size in form.minRows..form.maxRows)
  val rows=repeated.map{fieldBody(form.repeatFields,data,it)}
  if(form.arrayKey=="lines"&&form.action.startsWith("ledger")){
   require(rows.map{it.getString("account_id")}.distinct().size==rows.size)
   val amount=if(form.action=="ledger_correct")data.find("ledger_snapshot","entries",values["entry_id"]).getString("amount_xaf") else data.rows("ledger_snapshot","pending").first{it.optString("kind")+":"+it.optString("source_id")==values["source"]}.getString("amount_xaf")
   val total=java.math.BigInteger(amount)
   require(listOf("debit","credit").all{side->rows.filter{it.getString("side")==side}.fold(java.math.BigInteger.ZERO){sum,row->sum+java.math.BigInteger(row.getString("amount_xaf"))}==total})
  }
  if(form.arrayKey=="components")require(rows.map{it.getString("ingredient_id")}.distinct().size==rows.size)
  if(form.arrayKey=="tenders"){
   require(rows.sumOf{it.getLong("amount_xaf")}==data.find("snapshot","orders",values["order_id"]).getLong("total_xaf"))
   require(rows.all{it.getString("method")=="cash"||it.optString("reference").length>=4})
  }
  body.put(form.arrayKey,JSONArray().also{a->rows.forEach{a.put(it)}})
 }
 return body
}
@Composable private fun BulkChoice(label:String,options:List<Pair<String,String>>,value:String,change:(String)->Unit,enabled:Boolean){
 var open by remember{mutableStateOf(false)}
 Box{OutlinedButton(enabled=enabled&&options.isNotEmpty(),onClick={open=true}){Text(label+" : "+(options.firstOrNull{it.first==value}?.second?:"—"))};DropdownMenu(expanded=open,onDismissRequest={open=false}){options.forEach{(id,name)->DropdownMenuItem(text={Text(name)},onClick={change(id);open=false})}}}
}
@Composable internal fun ZippleNativeBulk3(api:ZippleBusiness,session:Session,site:String,en:Boolean,initialGroup:String="purchases"){
 Bulk3Screen(session.role,session.permits(site),en,{action,body->api.call(session,site,action,body)},initialGroup)
}
@Composable internal fun Bulk3Screen(role:String,allowed:Boolean,en:Boolean,call:suspend(String,JSONObject)->Any?){
 Bulk3Screen(role,allowed,en,call,"purchases")
}
@Composable private fun Bulk3Screen(role:String,allowed:Boolean,en:Boolean,call:suspend(String,JSONObject)->Any?,initialGroup:String){
 val tr:(String,String)->String={fr,eng->if(en)eng else fr}
 val scope=rememberCoroutineScope();val groups=bulk3Groups.filter{!it.owner||role=="promoteur"}
 var groupId by remember(initialGroup){mutableStateOf(initialGroup)};var formIndex by remember{mutableStateOf(0)}
 var data by remember{mutableStateOf(ND(emptyMap()))};var values by remember{mutableStateOf<Map<String,String>>(emptyMap())};var busy by remember{mutableStateOf(false)};var loaded by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var result by remember{mutableStateOf<JSONObject?>(null)}
 val group=groups.firstOrNull{it.id==groupId}?:groups.first()
 val forms=group.forms.filter{!it.owner||role=="promoteur"};val form=forms.getOrNull(formIndex)?:forms.first()
 // Keep unsent fields in memory only while this authorized workspace is mounted.
 val drafts=remember(role,allowed){mutableMapOf<Pair<String,Int>,Pair<Map<String,String>,List<Map<String,String>>>>()}
 var repeated by remember{mutableStateOf(List(form.minRows){emptyMap<String,String>()})}
 fun selectOperation(id:String,index:Int){
  if(busy||!allowed||id==group.id&&index==formIndex)return
  val target=groups.firstOrNull{it.id==id}?:return
  val next=target.forms.filter{!it.owner||role=="promoteur"}.getOrNull(index)?:return
  val original=group.id to formIndex
  if(values.isNotEmpty()||repeated.any{it.isNotEmpty()}||repeated.size!=form.minRows)drafts[original]=values to repeated
  else drafts.remove(original)
  if(group.id!=id){data=ND(emptyMap());loaded=false}
  groupId=id;formIndex=index
  val prior=drafts.remove(id to index)
  values=prior?.first?:emptyMap()
  repeated=prior?.second?:List(next.minRows){emptyMap()}
  result=null;message=""
 }
 val keys=remember{RequestKeys()}
 suspend fun refresh(){val map=mutableMapOf<String,JSONObject>();for(action in group.loads)map[action]=call(action,JSONObject()) as? JSONObject?:error("DATA_UNAVAILABLE");data=ND(map);loaded=true}
 fun run(block:suspend()->Unit){if(busy||!allowed)return;busy=true;message="";scope.launch{try{block()}catch(c:CancellationException){throw c}catch(_:Exception){message=tr("Opération non confirmée","Operation unconfirmed")}finally{busy=false}}}
 LaunchedEffect(group.id){data=ND(emptyMap());loaded=false;result=null;try{refresh()}catch(c:CancellationException){throw c}catch(_:Exception){message=tr("Données indisponibles","Data unavailable")}}
 Text(tr("Gestion des stocks et finances","Inventory and finance management"),style=MaterialTheme.typography.titleLarge)
 OperationPicker(role,en,allowed&&!busy){selectOperation(it.group,it.index)}
 BulkChoice(tr("Espace","Workspace"),groups.map{it.id to tr(it.fr,it.en)},group.id,{selectOperation(it,0)},!busy&&allowed)
 OutlinedButton(enabled=allowed&&!busy,onClick={run{refresh()}}){Text(tr("Actualiser les données","Refresh data"))}
 BulkChoice(tr("Action","Action"),forms.mapIndexed{i,a->i.toString() to tr(a.fr,a.en)},forms.indexOf(form).toString(),{selectOperation(group.id,it.toInt())},!busy&&allowed)
 Text(tr(form.fr,form.en),style=MaterialTheme.typography.titleMedium)
 for(f in form.fields.filter{it.visible(values)}){
  key(group.id,formIndex,f.key){
   val label=tr(f.fr,f.en);val value=values[f.key].orEmpty()
   if(f.type=="select")BulkChoice(label,f.options(data,values),value,{v->values=values+(f.key to v)},!busy&&loaded)
   else OutlinedTextField(value,{v->values=values+(f.key to v.take(500))},modifier=Modifier.fillMaxWidth(),label={Text(label)},singleLine=true,enabled=!busy&&loaded,keyboardOptions=KeyboardOptions(keyboardType=if(f.type in setOf("int","zero","milli","milli0"))KeyboardType.Decimal else KeyboardType.Text))
  }
 }
 if(form.repeatFields.isNotEmpty()){
  repeated.forEachIndexed{idx,row->
   key(group.id,formIndex,idx){
    Text(tr("Ligne","Line")+" "+(idx+1),style=MaterialTheme.typography.titleSmall)
    form.repeatFields.filter{it.visible(row)}.forEach{f->
     val label=tr(f.fr,f.en);val value=row[f.key].orEmpty()
     val change:(String)->Unit={v->repeated=repeated.mapIndexed{j,old->if(j==idx)old+(f.key to v)else old}}
     if(f.type=="select")BulkChoice(label,f.options(data,row),value,change,!busy&&loaded)
     else OutlinedTextField(value,change,modifier=Modifier.fillMaxWidth(),label={Text(label)},singleLine=true,enabled=!busy&&loaded,keyboardOptions=KeyboardOptions(keyboardType=if(f.type in setOf("int","zero","milli","milli0","exact"))KeyboardType.Decimal else KeyboardType.Text))
    }
    if(repeated.size>form.minRows)OutlinedButton(enabled=!busy,onClick={repeated=repeated.filterIndexed{j,_->j!=idx}}){Text(tr("Retirer la ligne","Remove line")+" "+(idx+1))}
   }
  }
  OutlinedButton(enabled=!busy&&repeated.size<form.maxRows,onClick={repeated=repeated+listOf(emptyMap())}){Text(tr("Ajouter une ligne","Add line"))}
 }
 val body=remember(form,data,values,repeated){runCatching{bulk3Body(form,data,values,repeated)}.getOrNull()}
 Button(enabled=allowed&&loaded&&!busy&&body!=null,onClick={run{
   val payload=bulk3Body(form,data,values,repeated);val response=call(form.action,keys.apply(form.action,payload));keys.confirmed(form.action)
   result=response as? JSONObject;values=emptyMap();repeated=List(form.minRows){emptyMap()};message=tr("Opération confirmée","Operation confirmed")
   try{refresh()}catch(c:CancellationException){throw c}catch(_:Exception){loaded=false;message=tr("Opération confirmée ; actualisation requise","Operation confirmed; refresh required")}
 }}){Text(tr("Confirmer","Confirm"))}
 result?.let{r->
  val fields=listOf("assets_xaf" to tr("Actifs","Assets"),"liabilities_xaf" to tr("Dettes","Liabilities"),"equity_xaf" to tr("Capitaux propres","Equity"),"revenue_xaf" to tr("Produits","Revenue"),"expenses_xaf" to tr("Charges","Expenses"),"result_xaf" to tr("Résultat","Result"),"variance_xaf" to tr("Écart caisse","Cash variance"),"unclassified" to tr("Comptes non classés","Unclassified accounts"),"pending_sources" to tr("Sources non comptabilisées","Unposted sources"))
  fields.forEach{(k,label)->if(r.has(k))Text(label+" : "+r.optString(k))}
  if(r.has("statutory_ready")){
   Text(tr("Gestion uniquement — aucune déclaration fiscale.","Management only — no tax filing."))
   Text(tr("Ventes brutes FCFA","Gross sales XAF")+" : "+r.optString("gross_xaf"))
   Text(tr("Reçus non couverts","Uncovered receipts")+" : "+r.optString("missing_receipts"))
   Text(tr("Lignes non classées","Unclassified lines")+" : "+r.optString("unclassified_lines"))
   Text(tr("Ajustements non ventilés FCFA","Unallocated adjustments XAF")+" : "+r.optString("unallocated_adjustments_xaf"))
   r.rows("categories").forEach{Text(it.optString("category")+" · "+it.optString("rate_bps")+" bps · "+it.optString("gross_xaf")+" FCFA · "+tr("Taxe","Tax")+" "+it.optString("tax_xaf"))}
  }
  if(r.has("sites_included")){Text(tr("Établissements couverts","Included sites")+" : "+r.optString("sites_included")+"/"+r.optString("sites_total"));r.rows("sites").forEach{Text(it.optString("site_name")+" · "+it.optString("result_xaf")+" FCFA")};if(!r.optBoolean("complete_scope")||!r.optBoolean("all_closed"))Text(tr("Consolidation provisoire ou partielle","Provisional or partial consolidation"))}
  if(r.has("closed_through")&&(r.isNull("closed_through")||r.optString("closed_through")<r.optString("to")))Text(tr("États provisoires, période non clôturée.","Provisional statements, period not closed."))
 }
 if(message.isNotBlank())Text(message)
 if(group.id=="purchases"&&loaded)NativePurchaseDocuments(data,allowed&&!busy,en)
 if(group.id=="credit"&&loaded){
  val accounts=data.rows("credit_snapshot","accounts");val sales=data.rows("credit_snapshot","sales");val today=LocalDate.now(java.time.ZoneId.of("Africa/Douala")).toString();val outstanding=sales.filter{it.optLong("balance_xaf")>0};val overdue=outstanding.filter{it.optString("due_on")<today}
  var search by remember{mutableStateOf("")};var status by remember{mutableStateOf("open")};var paymentFilter by remember{mutableStateOf("all")}
  Text(tr("Tableau de recouvrement","Collections dashboard"),style=MaterialTheme.typography.titleMedium)
  Text(tr("Créances ouvertes","Open receivables")+" : "+outstanding.sumOf{it.optLong("balance_xaf")}+" FCFA · "+outstanding.size)
  Text(tr("Créances en retard","Overdue receivables")+" : "+overdue.sumOf{it.optLong("balance_xaf")}+" FCFA · "+overdue.size)
  Text(tr("Totaux sur les créances reçues, non exhaustifs.","Totals from received receivables, not exhaustive."))
  OutlinedTextField(search,{search=it.take(160)},label={Text(tr("Rechercher une créance","Search receivables"))},modifier=Modifier.fillMaxWidth(),enabled=!busy)
  BulkChoice(tr("Statut de créance","Receivable status"),listOf("open" to tr("Ouvertes","Open"),"late" to tr("En retard","Overdue"),"settled" to tr("Soldées","Settled"),"all" to tr("Toutes","All")),status,{status=it},!busy)
  val matches=sales.filter{x->val n=accounts.find{it.optString("id")==x.optString("account_id")}?.optString("name").orEmpty();(status=="all"||(if(status=="settled")x.optLong("balance_xaf")==0L else x.optLong("balance_xaf")>0&&(status!="late"||x.optString("due_on")<today)))&&(n.contains(search.trim(),ignoreCase=true)||x.optString("due_on").contains(search.trim()))}
  if(matches.isEmpty())Text(tr("Aucune créance correspondante.","No matching receivable."))
  matches.forEach{x->Text((accounts.find{it.optString("id")==x.optString("account_id")}?.optString("name")?: "—")+" · "+x.optString("due_on")+" · "+x.optLong("balance_xaf")+" FCFA");if(x.optLong("balance_xaf")>0)OutlinedButton(enabled=allowed&&!busy,onClick={val idx=forms.indexOfFirst{it.action=="credit_collect"};if(idx>=0){formIndex=idx;values=mapOf("sale_id" to x.optString("id"));result=null}}){Text(tr("Sélectionner pour recouvrement","Select for collection"))}}
  Text(tr("Journal des encaissements de créances","Credit collection journal"),style=MaterialTheme.typography.titleMedium)
  BulkChoice(tr("Filtrer par moyen de règlement","Filter payment method"),listOf("all" to tr("Tous","All"),"cash" to tr("Espèces","Cash"),"bank" to tr("Banque","Bank"),"mtn_momo" to "MTN MoMo","orange_money" to "Orange Money","card" to tr("Carte","Card")),paymentFilter,{paymentFilter=it},!busy)
  val payments=data.rows("credit_snapshot","payments").filter{paymentFilter=="all"||it.optString("method")==paymentFilter}
  Text(tr("Total brut des règlements affichés","Gross total of displayed payments")+" : "+payments.sumOf{it.optLong("amount_xaf")}+" FCFA")
  if(payments.isEmpty())Text(tr("Aucun règlement correspondant.","No matching payment."))
  payments.forEach{Text(it.optLong("amount_xaf").toString()+" FCFA · "+it.optString("method")+" · "+it.optString("created_at")+" · "+it.optString("reference").takeUnless{v->v=="null"}.orEmpty())}
 }
 for((ds,arr,label) in group.summaries){if(group.id=="credit"&&arr=="payments")continue;val rows=data.rows(ds,arr);if(rows.isNotEmpty()){HorizontalDivider(Modifier.padding(vertical=6.dp));rows.take(40).forEach{x->Text(display(x,label)+" · "+x.optString("state").takeUnless{it=="null"}.orEmpty())}}}
}

internal data class OperationLink(val group:String,val index:Int,val title:String,val area:String)
internal fun operationLinks(role:String,en:Boolean):List<OperationLink> =
 if(role !in setOf("promoteur","manager"))emptyList() else bulk3Groups.filter{!it.owner||role=="promoteur"}.flatMap{group->
  group.forms.filter{!it.owner||role=="promoteur"}.mapIndexed{i,form->
   OperationLink(group.id,i,if(en)form.en else form.fr,if(en)group.en else group.fr)
  }
 }

@OptIn(ExperimentalMaterial3Api::class)
@Composable internal fun OperationPicker(role:String,en:Boolean,enabled:Boolean,onChoose:(OperationLink)->Unit){
 var open by remember(role,en){mutableStateOf(false)}
 OutlinedButton(onClick={open=true},enabled=enabled,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp)){
  Text(if(en)"Find an operation" else "Rechercher une opération")
 }
 if(!open)return
 val links=remember(role,en){operationLinks(role,en)}
 var query by remember{mutableStateOf("")}
 val matches=remember(links,query){
  val words=foldNavigation(query).split(' ').filter{it.isNotBlank()}
  links.filter{entry->
   val content=foldNavigation(entry.area+" "+entry.title)
   words.all{it in content}
  }
 }
 ModalBottomSheet(onDismissRequest={open=false},sheetState=rememberModalBottomSheetState(skipPartiallyExpanded=true)){
  Column(Modifier.fillMaxWidth().padding(horizontal=18.dp).imePadding(),verticalArrangement=Arrangement.spacedBy(10.dp)){
   Text(if(en)"Operations" else "Opérations",style=MaterialTheme.typography.headlineSmall)
   OutlinedTextField(query,{query=it.take(96)},label={Text(if(en)"Search by task" else "Rechercher une tâche")},
    modifier=Modifier.fillMaxWidth(),singleLine=true)
   if(matches.isEmpty())Text(if(en)"No matching operation." else "Aucune opération correspondante.")
   LazyColumn(Modifier.fillMaxWidth().weight(1f,fill=false)){
    items(matches,key={it.group+"-"+it.index}){entry->
     Surface(onClick={if(enabled){open=false;onChoose(entry)}},enabled=enabled,modifier=Modifier.fillMaxWidth()){
      Column(Modifier.padding(vertical=12.dp)){
       Text(entry.area,style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.primary)
       Text(entry.title,style=MaterialTheme.typography.titleMedium)
      }
     }
     HorizontalDivider()
    }
   }
  }
 }
}
