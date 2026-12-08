package cm.naxa.bootik

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

internal data class BootikAccountType(val code:String,val label:String,val focus:String)
internal object BootikAccountCatalog {
 val nativeFunctions=listOf("director" to "Directeur / Gérant","site_manager" to "Responsable site / dépôt","stock_manager" to "Responsable de stock","buyer" to "Responsable achats / Approvisionneur","cashier" to "Caissier / Vendeur","accountant" to "Comptable","auditor" to "Auditeur / Contrôleur","delivery" to "Chauffeur / Livreur","territory_manager" to "Responsable territorial","sales" to "Commercial terrain","picker" to "Préparateur de commandes","collection" to "Agent de recouvrement","crm" to "Responsable CRM")
 private val retailer=listOf(
  BootikAccountType("promoteur","Promoteur / Propriétaire","Pilotage et organisation"),
  BootikAccountType("director","Directeur / Gérant","Gestion opérationnelle"),
  BootikAccountType("site_manager","Responsable de site","Équipe et opérations du site"),
  BootikAccountType("stock_manager","Responsable de stock","Stocks, inventaires, ruptures"),
  BootikAccountType("buyer","Responsable achats","Approvisionnement et réception"),
  BootikAccountType("cashier","Caissier / Vendeur","Ventes et caisse"),
  BootikAccountType("accountant","Comptable","Lecture financière selon droits"),
  BootikAccountType("delivery","Livreur","Missions et réception"),
  BootikAccountType("auditor","Auditeur / Contrôleur","Contrôle en lecture limitée"))
 private val distributor=listOf(
  BootikAccountType("promoteur","Promoteur / Administrateur","Pilotage de l'organisation"),
  BootikAccountType("director","Directeur commercial","Objectifs et performance"),
  BootikAccountType("territory_manager","Responsable régional / Territorial","Supervision des zones"),
  BootikAccountType("site_manager","Responsable dépôt / Entrepôt","Opérations du dépôt"),
  BootikAccountType("buyer","Approvisionneur / Acheteur","Achats et réceptions"),
  BootikAccountType("stock_manager","Gestionnaire de stock","Disponibilités et inventaires"),
  BootikAccountType("crm","Responsable CRM","Portefeuille et réseau de commerces"),
  BootikAccountType("sales","Commercial terrain","Prospection et commandes"),
  BootikAccountType("picker","Préparateur de commandes","Picking et chargement"),
  BootikAccountType("delivery","Chauffeur / Livreur","Tournées et preuves de réception"),
  BootikAccountType("collection","Caissier / Agent de recouvrement","Créances et encaissements autorisés"),
  BootikAccountType("accountant","Comptable","Lecture financière selon droits"),
  BootikAccountType("auditor","Auditeur / Contrôleur","Contrôle en lecture limitée"))
 private val accessRetail=listOf(BootikAccountType("promoteur","Promoteur","Toutes les opérations autorisées"),BootikAccountType("site_manager","Gestionnaire","Stock, achats, fournisseurs et gestion courante"),BootikAccountType("cashier","Vendeur / Caissier","Ventes et caisse"))
 private val accessDistributor=listOf(BootikAccountType("promoteur","Promoteur","Toutes les opérations autorisées"),BootikAccountType("site_manager","Gestionnaire","Stock, entrepôts et opérations courantes"),BootikAccountType("sales","Commercial","Prospection, réseau et commandes"),BootikAccountType("delivery","Livreur","Missions et livraisons"))
 fun accounts(universe:String,plan:String="premium")=when(plan){"access"->when(universe){"retailer"->accessRetail;"distributor"->accessDistributor;else->emptyList()};"premium"->when(universe){"retailer"->retailer;"distributor"->distributor;else->emptyList()};else->emptyList()}
 fun memberLabel(code:String,role:String)=if(role=="promoteur")"Promoteur" else nativeFunctions.firstOrNull{it.first==code}?.second?:if(role=="manager")"Manager" else "Employé"
 private val stockFocus=mapOf(
  "boutique" to "Articles, seuils et réassort",
  "superette" to "Rayons, lots et péremptions",
  "poissonnerie" to "Poids, lots et conservation",
  "boulangerie" to "Matières premières, produits et invendus",
  "shopping" to "Variantes, tailles et collections",
  "alimentation" to "Conditionnements, lots et dates",
  "cave" to "Bouteilles, casiers et consignes",
  "quincaillerie" to "Références, dimensions et unités",
  "parfumerie" to "Gammes, formats et lots",
  "boucherie" to "Poids, morceaux et conservation",
  "ferme" to "Production, collecte et lots",
  "depot_gaz" to "Marques, capacités, pleines et vides",
  "supermarche" to "Rayons, inventaires et seuils",
  "brocante" to "Articles uniques, état et provenance",
  "boissons_brasseries" to "Caisses, fûts, consignes et réservations",
  "gaz_energie" to "Bouteilles, dépôts, vides et consignes",
  "alimentaire_fmcg" to "Palettes, cartons, lots et réassort",
  "frais_surgeles" to "Lots, températures et dates",
  "hygiene_entretien" to "Formats, palettes et lots",
  "beaute_soins" to "Gammes, formats et lots",
  "importateur_marques" to "Origine, transit, lots et coût rendu",
  "agro_intrants" to "Familles, lots et stockage")
 fun stockFocus(code:String)=stockFocus[code]
}
@OptIn(ExperimentalLayoutApi::class)
@Composable internal fun BootikAccountGuide(api:BootikApi,session:BootikSession,site:String,onManage:()->Unit){
 var universe by remember{mutableStateOf("retailer")}
 var plan by remember{mutableStateOf("access")}
 val scope=rememberCoroutineScope();var checking by remember{mutableStateOf(false)};var verified by remember(session.token,site){mutableStateOf<Map<String,String>>(emptyMap())}
 Text("Comptes professionnels par univers",style=MaterialTheme.typography.titleMedium)
 Text("Les fonctions nécessitent une affectation et des droits validés. Ce référentiel ne crée aucun compte.")
 FlowRow(horizontalArrangement=Arrangement.spacedBy(8.dp)){
  listOf("retailer" to "Détaillants","distributor" to "Distributeurs").forEach{(id,label)->FilterChip(selected=universe==id,onClick={universe=id},label={Text(label)})}
 }
 FlowRow(horizontalArrangement=Arrangement.spacedBy(8.dp)){listOf("access" to "ACCÈS","premium" to "PREMIUM").forEach{(id,label)->FilterChip(selected=plan==id,onClick={plan=id},label={Text(label)})}}
 Text("Comparaison des formules, sans modification de votre abonnement.")
 Button(enabled=!checking,onClick={val u=universe;checking=true;verified=verified-u;scope.launch{try{val r=api.operation(session,site,"entitlement",org.json.JSONObject().put("universe",u));val p=r.optString("plan");verified=verified+(u to (if(r.optBoolean("active")&&p in listOf("access","premium"))"Formule active : "+p.uppercase() else if(r.has("active")&&!r.optBoolean("active"))"Aucune formule active confirmée" else "Formule non confirmée"))}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(_:Exception){verified=verified+(u to "Vérification indisponible")}finally{checking=false}}}){Text("Vérifier la formule active")}
 Text(verified[universe]?:"Formule active non vérifiée")
 BootikAccountCatalog.accounts(universe,plan).forEach{x->
  Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
   Text(x.label,style=MaterialTheme.typography.titleSmall);Text(x.focus);Text(if(x.code=="promoteur")"Création centrale du propriétaire" else "Demande de compte par le promoteur",style=MaterialTheme.typography.bodySmall)
  }}
 }
 if(universe=="distributor"&&plan=="premium")Text("Le caissier peut être distinct du recouvrement. Support interne dédié à spécifier.")
 Text("Fonctions cibles : les opérations spécialisées restent soumises aux droits et à la qualification.")
 Button(onClick=onManage){Text("Gérer les demandes de comptes")}
}
