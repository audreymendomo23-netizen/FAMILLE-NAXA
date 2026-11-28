package cm.naxa.bootik
import org.json.JSONObject
internal fun bootikBusinessReportRows(o:JSONObject,siteName:String,activityName:String):List<List<Any?>>{
 require(o.getString("universe") in setOf("retailer","distributor")&&o.getInt("days") in setOf(1,7,30))
 fun money(k:String)=if(o.isNull(k))"Indéterminé (coûts manquants)" else o.getString(k)+" FCFA"
 val rows=mutableListOf<List<Any?>>(listOf("BOOTIK — Rapport de pilotage indicatif"),listOf("Univers",if(o.getString("universe")=="retailer")"Détaillants" else "Distributeurs"),listOf("Site",siteName),listOf("Activité",activityName),listOf("Arrêté serveur",o.getString("as_of")),listOf("Période",o.getString("days")+" jour(s) — Africa/Douala"),listOf("Ventes enregistrées",money("revenue_fcfa")),listOf("Lignes de vente",o.getString("sales_lines")),listOf("Coût des ventes",money("cost_fcfa")),listOf("Marge brute",money("gross_margin_fcfa")),listOf("Lignes sans coût",o.getString("missing_cost_lines")),listOf("Commandes ouvertes",o.getString("open_purchase_orders")),listOf("Dette fournisseurs",money("supplier_payable_fcfa")),listOf("Alertes stock",o.getString("low_stock_count")),listOf("SKU","Article","Unité","Disponible","En commande","Suggestion"))
 val a=o.getJSONArray("replenishment")
 for(i in 0 until a.length()){val x=a.getJSONObject(i);rows.add(listOf("sku","name","unit","available","open_purchase_quantity","suggested_quantity").map{x.getString(it)})}
 rows.add(listOf("200 premières alertes au maximum. Suggestion indicative, aucun achat automatique."))
 rows.add(listOf("Hors charges et retours non raccordés ; ne vaut ni solde de caisse ni clôture comptable."))
 return rows
}
