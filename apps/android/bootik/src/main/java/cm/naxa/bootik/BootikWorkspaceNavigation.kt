package cm.naxa.bootik

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.unit.dp

internal data class BootikNavItem(val id:String,val label:String)
internal object BootikWorkspacePolicy {
 private val items=mapOf("overview" to "Accueil","cash" to "Caisse et ventes","stock" to "Stocks et inventaires","catalog" to "Catalogue et tiers","purchases" to "Achats et fournisseurs","customers" to "Clients et fidélité","finance" to "Finances","team" to "Équipe et pointage","billing" to "Abonnement","security" to "Sécurité et accès","profile" to "Mon profil","assistance" to "Assistance")
 private val orders=mapOf(
 "promoteur" to listOf("overview","finance","customers","stock","cash","catalog","purchases","team","billing","security","profile","assistance"),
 "manager" to listOf("overview","cash","stock","purchases","catalog","customers","finance","team","billing","security","profile","assistance"),
 "staff" to listOf("overview","cash","stock","team","profile","security","billing","assistance"))
 fun routes(role:String)=orders[role].orEmpty().map { id->BootikNavItem(id,if(role=="staff"&&id=="billing")"Mes droits" else if(role=="staff"&&id=="team")"Mon pointage" else items.getValue(id)) }
 private val professionalQuick=mapOf("director" to listOf("finance","customers","stock","team"),"site_manager" to listOf("stock","cash","purchases","team"),"stock_manager" to listOf("stock","catalog","purchases"),"buyer" to listOf("purchases","catalog","stock"),"cashier" to listOf("cash","stock","team"),"accountant" to listOf("finance","cash","purchases"),"auditor" to listOf("finance","stock","security"),"delivery" to listOf("stock","team","assistance"),"territory_manager" to listOf("customers","team","stock"),"sales" to listOf("stock","team","assistance"),"picker" to listOf("stock","catalog"),"collection" to listOf("cash","team"),"crm" to listOf("stock","team","assistance"))
 fun quick(role:String,functionCode:String?)=if(role=="promoteur"||functionCode==null)routes(role).drop(1).take(3) else (professionalQuick[functionCode]?:emptyList()).mapNotNull{id->routes(role).firstOrNull{it.id==id}}
 fun ordered(role:String,functionCode:String?):List<BootikNavItem>{val original=routes(role);if(role=="promoteur"||!professionalQuick.containsKey(functionCode))return original;return (original.filter{it.id=="overview"}+quick(role,functionCode)+original).distinctBy{it.id}}
 fun primary(role:String,functionCode:String?)=ordered(role,functionCode).take(4)
 fun secondary(role:String,functionCode:String?)=ordered(role,functionCode).drop(4)
 fun safe(role:String,id:String)=if(routes(role).any{it.id==id})id else "overview"
 fun title(role:String)=when(role){"promoteur"->"Pilotage de votre entreprise";"manager"->"Gestion de votre site";else->"Votre espace de travail"}
}
@OptIn(ExperimentalLayoutApi::class)
@Composable internal fun BootikWorkspaceNav(role:String,route:String,onSelect:(String)->Unit,functionCode:String?=null){
 val primary=BootikWorkspacePolicy.primary(role,functionCode)
 val secondary=BootikWorkspacePolicy.secondary(role,functionCode)
 var expanded by remember{mutableStateOf(false)}
 Text("Rubriques principales",style=MaterialTheme.typography.titleMedium)
 FlowRow(horizontalArrangement=Arrangement.spacedBy(8.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
  primary.forEach{item->val choice=Modifier.semantics{selected=route==item.id};if(route==item.id)Button(onClick={onSelect(item.id)},modifier=choice){Text(item.label)}else OutlinedButton(onClick={onSelect(item.id)},modifier=choice){Text(item.label)}}
  if(secondary.isNotEmpty())Box{OutlinedButton(onClick={expanded=true},modifier=Modifier.semantics{selected=secondary.any{it.id==route}}){Text("Autres rubriques")};DropdownMenu(expanded=expanded,onDismissRequest={expanded=false}){secondary.forEach{item->DropdownMenuItem(text={Text(item.label)},onClick={expanded=false;onSelect(item.id)},modifier=Modifier.semantics{selected=route==item.id})}}}
 }
}
// Keep the existing composable state and its in-flight requests when switching
// destinations, but do not measure, place or expose hidden controls.
@Composable internal fun BootikWorkspaceSection(visible:Boolean,content:@Composable ColumnScope.()->Unit){
 val modifier=if(visible)Modifier.fillMaxWidth() else Modifier.clearAndSetSemantics{}
 Layout(modifier=modifier,content={Column(verticalArrangement=Arrangement.spacedBy(10.dp),content=content)}){measurables,constraints->
  if(!visible)layout(constraints.minWidth,constraints.minHeight){}
  else {val child=measurables.single().measure(constraints);layout(child.width,child.height){child.placeRelative(0,0)}}
 }
}
