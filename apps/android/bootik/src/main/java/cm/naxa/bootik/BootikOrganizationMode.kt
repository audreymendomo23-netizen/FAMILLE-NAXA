package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

internal data class BootikOrgMode(val id:String,val title:String,val description:String,val quick:List<String>)
internal object BootikOrganizationPolicy {
 private val modes=listOf(
 BootikOrgMode("solo","Je travaille seul","Pilotez directement votre activité : caisse, stock, achats et clients.",listOf("cash","stock","purchases","customers")),
 BootikOrgMode("team","Je travaille avec une équipe","Organisez les collaborateurs et leurs responsabilités sans perdre vos propres accès.",listOf("team","stock","cash","purchases")),
 BootikOrgMode("multisite","Je gère plusieurs établissements","Naviguez entre vos sites autorisés et suivez leurs opérations séparément.",listOf("stock","finance","team","purchases")))
 fun choices(role:String)=if(role=="promoteur")modes else emptyList()
 fun resolve(role:String,requested:String,allowed:List<String>):BootikOrgMode?=choices(role).firstOrNull{it.id==requested}?.let{it.copy(quick=it.quick.filter{r->r in allowed})}
 fun siteSelection(allowed:List<String>,requested:String)=requested.takeIf{it.isNotBlank()&&it in allowed}
}
@OptIn(ExperimentalLayoutApi::class)
@Composable internal fun BootikOrganizationMode(api:BootikApi,session:BootikSession,site:String,busy:Boolean,onRoute:(String)->Unit,onSite:(String)->Unit){
 if(session.role!="promoteur")return
 val context=androidx.compose.ui.platform.LocalContext.current
 val prefs=remember(context){context.getSharedPreferences("bootik_organization_mode",0)}
 val preferenceKey=android.net.Uri.encode(session.organization)+":"+android.net.Uri.encode(session.member)
 var selected by remember(session.organization,session.member,session.token){mutableStateOf(runCatching{prefs.getString(preferenceKey,"").orEmpty()}.getOrDefault("").takeIf{v->BootikOrganizationPolicy.choices(session.role).any{it.id==v}}.orEmpty())}
 var editing by remember(session.organization,session.member,session.token){mutableStateOf(selected.isBlank())}
 val routes=BootikWorkspacePolicy.routes(session.role)
 Text("Comment travaillez-vous ?",style=MaterialTheme.typography.titleMedium)
 if(!editing&&selected.isNotBlank()){BootikOrganizationPolicy.choices(session.role).firstOrNull{it.id==selected}?.let{m->Card(Modifier.fillMaxWidth(),colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.primaryContainer)){Column(Modifier.padding(16.dp)){Text(m.title,style=MaterialTheme.typography.titleMedium);Text(m.description);TextButton(onClick={editing=true}){Text("Modifier le mode")}}}}}else Text("Choisissez votre mode de travail, sans modifier votre compte, abonnement ou droits.")
 if(editing||selected.isBlank())BootikOrganizationPolicy.choices(session.role).forEach{m->
  Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp)){Row{RadioButton(selected==m.id,{selected=m.id;editing=false;runCatching{prefs.edit().putString(preferenceKey,m.id).apply()}});Text(m.title,style=MaterialTheme.typography.titleSmall)};Text(m.description)}}
 }
 BootikOrganizationPolicy.resolve(session.role,selected,routes.map{it.id})?.let{m->
  FlowRow(horizontalArrangement=Arrangement.spacedBy(8.dp)){m.quick.forEach{id->OutlinedButton(onClick={onRoute(id)}){Text(routes.first{it.id==id}.label)}}}
  if(m.id=="multisite"){
   Text("Mes établissements autorisés ("+session.sites.size+")",style=MaterialTheme.typography.titleMedium)
   session.sites.forEach{s->OutlinedButton(enabled=!busy&&s.id!=site,onClick={BootikOrganizationPolicy.siteSelection(session.sites.map{it.id},s.id)?.let(onSite)}){Text(s.name+if(s.id==site)" — Site actif" else "")}}
   Text("Les sites supplémentaires sont ajoutés par l’administration autorisée.")
   BootikMultisiteSummary(api,session)
  }
 }
 Text("Préférence de présentation mémorisée sur cet appareil.",style=MaterialTheme.typography.bodySmall)
}
