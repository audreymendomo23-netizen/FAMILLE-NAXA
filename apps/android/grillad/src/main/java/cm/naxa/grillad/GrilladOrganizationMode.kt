package cm.naxa.grillad
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import org.json.JSONObject

internal data class GrilladOrganizationContext(val owner:Boolean,val premium:Boolean,val sites:Int,val team:Boolean?,val centralized:Boolean){
 val actual:String? get()=if(sites>1)"multisite" else if(team==true)"team" else if(team==false)"solo" else null
 val modes:List<String> get()=if(owner)listOf("solo","team")+(if(premium)listOf("multisite") else emptyList()) else emptyList()
 fun preference(requested:String):String?=when{
  !owner->null
  actual=="multisite"->"multisite"
  actual=="team"&&requested=="solo"->"team"
  requested in modes->requested
  else->actual?:"solo"
 }
}
internal fun grilladOrganizationContext(site:JSONObject?,session:JSONObject?,pilotage:JSONObject?):GrilladOrganizationContext{
 val org=site?.optString("org")
 val count=rows(session?.optJSONArray("sites")).filter{it.optString("org")==org&&it.optString("site").isNotBlank()}.map{it.optString("site")}.distinct().size
 val premium=pilotage?.optString("plan") in listOf("grillad_premium_month","grillad_premium_year")
 val team=pilotage?.optJSONArray("team")?.let{rows(it).any{m->m.optString("role") in listOf("seller","manager")}}
 return GrilladOrganizationContext(site?.optString("role")=="owner",premium,count,team,premium&&pilotage?.optBoolean("network_allowed")==true)
}
@Composable internal fun GrilladOrganizationMode(user:String,org:String,context:GrilladOrganizationContext,enabled:Boolean,navigate:(String)->Unit){
 if(!context.owner)return
 val appContext=LocalContext.current
 val prefs=remember(appContext){appContext.getSharedPreferences("grillad-organization-mode-v1",0)}
 val key=remember(user,org){android.net.Uri.encode(user)+":"+android.net.Uri.encode(org)}
 var choice by remember(key){mutableStateOf(prefs.getString(key,"").orEmpty())}
 var editing by remember(key){mutableStateOf(choice.isBlank())}
 val mode=context.preference(choice)?:return
 fun label(m:String)=when(m){"team"->"Je travaille avec une équipe";"multisite"->"Je gère plusieurs points de vente";else->"Je travaille seul"}
 GrilladRecord{
  Text("Comment travaillez-vous ?",style=MaterialTheme.typography.titleMedium)
  Text(label(mode)+(if(mode=="multisite")if(context.centralized)" · Centralisé" else " · Indépendant" else ""))
  Text(if(context.actual==null)"Organisation en cours de vérification." else "${context.sites} point(s) autorisé(s)")
  TextButton({editing=!editing},enabled=enabled){Text(if(editing)"Fermer" else "Modifier le mode")}
  if(editing)context.modes.forEach{m->FilterChip(selected=mode==m,onClick={choice=m;editing=false;prefs.edit().putString(key,m).apply()},enabled=enabled&&!(context.actual=="multisite"&&m!="multisite")&&!(context.actual=="team"&&m=="solo"),label={Text(label(m))})}
  TextButton({navigate("Équipe")},enabled=enabled){Text(if(mode=="solo")"Ajouter un collaborateur" else "Gérer les collaborateurs")}
  if(mode=="multisite"){TextButton({navigate("Points de vente")},enabled=enabled){Text("Gérer les points de vente")};TextButton({navigate("Rapports")},enabled=enabled){Text("Consulter les résultats")}}
  Text("Préférence de présentation sur cet appareil. Les droits et la formule restent vérifiés par le serveur.",style=MaterialTheme.typography.bodySmall)
 }
}
