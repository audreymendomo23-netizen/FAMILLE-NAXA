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
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.platform.testTag
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.animation.animateColorAsState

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
// Stable Material3 implementation of RC experience; no experimental dependency added.
internal fun compactRouteLabel(item:BootikNavItem)=when(item.id){"overview"->"Accueil";"cash"->"Caisse";"stock"->"Stocks";"catalog"->"Catalogue";"purchases"->"Achats";"customers"->"Clients";"finance"->"Finances";"team"->if(item.label=="Mon pointage")"Pointage" else "Équipe";"billing"->"Droits";"security"->"Sécurité";"profile"->"Profil";else->item.label}
@Composable internal fun BootikWorkspaceNav(role:String,route:String,onSelect:(String)->Unit,functionCode:String?=null){
 val primary=BootikWorkspacePolicy.primary(role,functionCode)
 NavigationBar(modifier=Modifier.fillMaxWidth().testTag("workspace-primary-navigation"),windowInsets=WindowInsets(0,0,0,0)){
  primary.forEach{item->NavigationBarItem(selected=route==item.id,onClick={onSelect(item.id)},icon={
   val glyph=when(item.id){"overview"->"⌂";"cash"->"▣";"stock"->"▤";"catalog"->"▦";"purchases"->"↓";"customers"->"◎";"finance"->"∑";"team"->"◉";else->"•"}
   Text(glyph,style=MaterialTheme.typography.titleLarge,modifier=Modifier.clearAndSetSemantics{})
  },label={Text(compactRouteLabel(item),maxLines=1,overflow=TextOverflow.Ellipsis)},alwaysShowLabel=true,modifier=Modifier.testTag("route-"+item.id).semantics{contentDescription=item.label})}
 }
}
@Composable internal fun BootikSecondaryDrawer(role:String,route:String,functionCode:String?,onSelect:(String)->Unit){
 ModalDrawerSheet(modifier=Modifier.widthIn(max=320.dp)){
  Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text("BOOTIK",style=MaterialTheme.typography.headlineSmall)
   Text("Autres rubriques",style=MaterialTheme.typography.titleMedium)
   BootikWorkspacePolicy.secondary(role,functionCode).forEach{item->NavigationDrawerItem(label={Text(item.label)},selected=route==item.id,onClick={onSelect(item.id)},modifier=Modifier.testTag("drawer-"+item.id))}
  }
 }
}
@Composable internal fun BootikWorkspaceHeader(session:BootikSession,site:String,online:Boolean,route:String,onMenu:()->Unit){
 val indicator by animateColorAsState(if(online)MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.errorContainer,label="network-indicator")
 Surface(color=MaterialTheme.colorScheme.surface,tonalElevation=2.dp){
  Column(Modifier.fillMaxWidth().padding(horizontal=16.dp,vertical=8.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
    Column(Modifier.weight(1f)){Text("BOOTIK",style=MaterialTheme.typography.titleLarge);Text(session.sites.firstOrNull{it.id==site}?.name.orEmpty(),style=MaterialTheme.typography.bodySmall,maxLines=2,overflow=TextOverflow.Ellipsis)}
    TextButton(onClick=onMenu,modifier=Modifier.testTag("workspace-drawer-open").semantics{selected=BootikWorkspacePolicy.secondary(session.role,session.functionCode).any{it.id==route}}){Text("Autres rubriques")}
   }
   Surface(color=indicator,shape=MaterialTheme.shapes.small){Text(if(online)"Réseau disponible" else "Hors connexion",modifier=Modifier.padding(horizontal=12.dp,vertical=6.dp),color=if(online)MaterialTheme.colorScheme.onSecondaryContainer else MaterialTheme.colorScheme.onErrorContainer,style=MaterialTheme.typography.labelMedium)}
  }
 }
}
@OptIn(ExperimentalLayoutApi::class)
@Composable internal fun BootikRoleDashboard(session:BootikSession,site:String,onSelect:(String)->Unit){
 Card(Modifier.fillMaxWidth(),colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.primaryContainer)){
  Column(Modifier.padding(18.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
   Text(BootikWorkspacePolicy.title(session.role),style=MaterialTheme.typography.titleLarge)
   Text(BootikAccountCatalog.memberLabel(session.functionCode.orEmpty(),session.role),style=MaterialTheme.typography.titleMedium)
   Text(session.sites.firstOrNull{it.id==site}?.name.orEmpty(),style=MaterialTheme.typography.bodyMedium)
   FlowRow(horizontalArrangement=Arrangement.spacedBy(8.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){BootikWorkspacePolicy.quick(session.role,session.functionCode).forEach{item->OutlinedButton(onClick={onSelect(item.id)}){Text(item.label)}}}
  }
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
