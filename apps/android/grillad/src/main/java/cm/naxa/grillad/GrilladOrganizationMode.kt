package cm.naxa.grillad
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import org.json.JSONObject
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException

internal data class GrilladOrganizationContext(val owner:Boolean,val premium:Boolean,val sites:Int,val team:Boolean?,val centralized:Boolean,val complete:Boolean=true){
 val actual:String? get()=if(sites>1)"multisite" else if(team==true)"team" else if(complete&&sites==1&&team==false)"solo" else null
 val modes:List<String> get()=if(owner)listOf("solo","team")+(if(premium)listOf("multisite") else emptyList()) else emptyList()
 fun preference(requested:String):String?=when{
  !owner->null
  actual=="multisite"->"multisite"
  actual=="team"&&requested=="solo"->"team"
  requested in modes->requested
  else->actual
 }
}
internal fun grilladOrganizationContext(site:JSONObject?,session:JSONObject?,pilotage:JSONObject?):GrilladOrganizationContext{
 val org=site?.optString("org")
 val count=rows(session?.optJSONArray("sites")).filter{it.optString("org")==org&&it.optString("site").isNotBlank()}.map{it.optString("site")}.distinct().size
 val premium=pilotage?.optString("plan") in listOf("grillad_premium_month","grillad_premium_year")
 val team=pilotage?.optJSONArray("team")?.let{rows(it).any{m->m.optString("role") in listOf("seller","manager")}}
 val owner=site?.optString("role")=="owner"
 val structure=pilotage?.optJSONObject("organization_structure")
 val verified=owner&&structure?.optBoolean("complete")==true&&structure.optInt("active_sites",0)>0&&structure.optInt("active_collaborators",-1)>=0
 return GrilladOrganizationContext(owner,premium,if(verified)structure!!.optInt("active_sites") else count,if(verified)structure!!.optInt("active_collaborators")>0 else team,premium&&pilotage?.optBoolean("network_allowed")==true,complete=verified)
}
@Composable internal fun GrilladOrganizationMode(user:String,org:String,site:String,context:GrilladOrganizationContext,enabled:Boolean,navigate:(String)->Unit,request:suspend(JSONObject)->JSONObject){
 if(!context.owner)return
 val appContext=LocalContext.current
 val prefs=remember(appContext){appContext.getSharedPreferences("grillad-organization-mode-v1",0)}
 val key=remember(user,org){android.net.Uri.encode(user)+":"+android.net.Uri.encode(org)}
 var choice by remember(key){mutableStateOf(prefs.getString(key,"").orEmpty())}
 var editing by remember(key){mutableStateOf(false)}
 var selectedMode by remember(key){mutableStateOf("")}
 var revision by remember(key,site){mutableStateOf<Int?>(null)}
 var loading by remember(key,site){mutableStateOf(true)}
 var uncertain by remember(key,site){mutableStateOf(false)}
 var message by remember(key,site){mutableStateOf("")}
 val currentRequest by rememberUpdatedState(request)
 val scope=rememberCoroutineScope()
 LaunchedEffect(key,site){
  loading=true;revision=null;uncertain=false
  try{
   val v=currentRequest(obj("action" to "organization_preference_get"))
   val r=v.optInt("revision",-1);val m=if(v.isNull("mode"))"" else v.optString("mode")
   check(r>=0&&m in listOf("","solo","team","multisite"))
   revision=r;choice=m;selectedMode=context.preference(m).orEmpty();editing=m.isBlank()&&r==0&&!prefs.getBoolean(key+":deferred",false)
   if(m.isBlank())prefs.edit().remove(key).apply() else prefs.edit().putString(key,m).apply()
   message=""
  }catch(e:CancellationException){throw e}catch(_:Exception){message="Synchronisation indisponible. Le mode affiché reste local."}finally{loading=false}
 }
 fun save(m:String){
  if(!enabled||loading||uncertain||m !in context.modes)return
  val r=revision
  if(r==null){choice=m;editing=false;prefs.edit().putString(key,m).apply();message="Préférence locale, non synchronisée.";return}
  loading=true;message=""
  scope.launch{
   try{
    val v=currentRequest(obj("action" to "organization_preference_set","mode" to m,"revision" to r))
    val n=v.optInt("revision",-1);check(v.optString("mode")==m&&n>=r)
    choice=m;revision=n;editing=false;prefs.edit().putString(key,m).remove(key+":deferred").apply();message="Préférence synchronisée."
   }catch(e:CancellationException){throw e}catch(_:Exception){uncertain=true;message="Modification non confirmée. Actualisez pour vérifier le mode enregistré."}finally{loading=false}
  }
 }
 val mode=context.preference(choice)
 fun label(m:String?)=when(m){"team"->"Je travaille avec une équipe";"multisite"->"Je gère plusieurs points de vente";"solo"->"Je travaille seul";else->"Organisation à confirmer"}
 fun permitted(m:String)=m in context.modes&&!(context.actual=="multisite"&&m!="multisite")&&!(context.actual=="team"&&m=="solo")
 fun description(m:String?)=when(m){
  "team"->"Pilotez les ventes, les objectifs et les collaborateurs du point actif."
  "multisite"->"Suivez les établissements, leurs équipes et les résultats autorisés."
  "solo"->"Concentrez-vous sur vos ventes, votre caisse et votre rentabilité."
  else->"Configurez votre expérience sans modifier les droits réels."
 }
 fun defer(){editing=false;prefs.edit().putBoolean(key+":deferred",true).apply()}
 GrilladRecord(Modifier.testTag(if(loading)"grillad.organization.loading" else "grillad.organization.ready")){
  GrilladSecondaryHero(when(mode){"team"->"Équipe";"multisite"->"Points de vente";else->"Accueil"},label(mode),description(mode))
  Text(if(context.complete)"${context.sites} point(s) actif(s) · Organisation vérifiée" else "Organisation en cours de vérification · périmètre partiel.")
  if(mode=="multisite")Text(if(context.centralized)"Centralisé" else "Indépendant")
  TextButton({selectedMode=mode.orEmpty();editing=true},enabled=enabled&&!loading&&!uncertain){Text(if(choice.isBlank())"Configurer mon organisation" else "Modifier le mode")}
  when(mode){
   "solo"->{OutlinedButton({navigate("Caisse")},enabled=enabled,modifier=Modifier.fillMaxWidth()){Text("Ma caisse")};TextButton({navigate("Équipe")},enabled=enabled){Text("Ajouter un collaborateur")}}
   "team"->{OutlinedButton({navigate("Équipe")},enabled=enabled,modifier=Modifier.fillMaxWidth()){Text("Gérer les collaborateurs")};TextButton({navigate("Rapports")},enabled=enabled){Text("Consulter les résultats")}}
   "multisite"->{OutlinedButton({navigate("Points de vente")},enabled=enabled,modifier=Modifier.fillMaxWidth()){Text("Gérer les points de vente")};TextButton({navigate("Rapports")},enabled=enabled){Text("Consulter les résultats")};TextButton({navigate("Équipe")},enabled=enabled){Text("Gérer les collaborateurs")}}
  }
  if(message.isNotBlank())Text(message)
  Text("Le mode de présentation ne modifie ni les droits ni la formule.",style=MaterialTheme.typography.bodySmall)
 }
 if(editing)Dialog(onDismissRequest={if(!loading)defer()},properties=DialogProperties(usePlatformDefaultWidth=false,dismissOnBackPress=!loading,dismissOnClickOutside=false)){
  Surface(Modifier.fillMaxSize().safeDrawingPadding().testTag("grillad.organization.setup"),color=MaterialTheme.colorScheme.surface){
   Column(Modifier.fillMaxSize()){
    Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
    GrilladSectionTitle("Comment travaillez-vous ?")
    Text("Choisissez votre expérience. Votre organisation évoluera avec les points et les collaborateurs réellement autorisés.")
    context.modes.forEach{m->
     val active=selectedMode==m
     GrilladChoice(label(m),active,enabled&&!loading&&!uncertain&&permitted(m),{selectedMode=m},Modifier.fillMaxWidth())
     Text(description(m),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
    }
    if(!context.complete)Text("Organisation en cours de vérification.")
    if(message.isNotBlank())Text(message)
    Button({save(selectedMode)},enabled=enabled&&!loading&&!uncertain&&permitted(selectedMode),modifier=Modifier.fillMaxWidth().heightIn(min=56.dp).testTag("grillad.organization.confirm")){Text("Confirmer mon organisation")}
    }
    HorizontalDivider()
    TextButton({defer()},enabled=!loading,modifier=Modifier.fillMaxWidth().padding(horizontal=20.dp,vertical=8.dp).heightIn(min=48.dp).testTag("grillad.organization.defer")){Text("Plus tard")}
   }
  }
 }
}
