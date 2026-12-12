package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.delay
private val accountCopy=mapOf(
 "fr" to listOf("Gestion des comptes","Nom du collaborateur","Responsable","Concierge","Sites autorisés","Créer le compte","Demandes de récupération","Afficher les demandes","Contrôle d’identité effectué (10 caractères minimum)","Réinitialiser le compte","Identifiant et mot de passe temporaire","Remettre ces informations uniquement à la personne vérifiée. Elles ne seront plus affichées.","Masquer définitivement","Aucune demande","Impossible de traiter la demande."),
 "en" to listOf("Account management","Staff member name","Manager","Caretaker","Authorized sites","Create account","Recovery requests","Show requests","Identity check performed (at least 10 characters)","Reset account","ID and temporary password","Hand these details only to the verified person. They will not be shown again.","Hide permanently","No requests","Unable to complete the request."),
 "ff-CM" to listOf("Toppitagol konte","Innde gollotooɗo","Hooreejo","Reenooɗo","Nokkuuji yamiraaɗi","Sos konte","Ɗaɓɓitanɗe heɓtugol","Hollu ɗaɓɓitanɗe","Ƴeewtagol innol (binndi sappo walla ɓuri)","Waylu konte","Innol e finnde arande","Hokku ɗum neɗɗo ƴeewtaaɗo tan. Hollitataake.","Suuɗu haa abada","Alaa ɗaɓɓitannde","Gollal ngal waawaa timmude.")
)
@Composable internal fun OwnerAccounts(api:LoyableAuth,session:NativeSession,locale:String){
 val t=accountCopy.getValue(locale)
 val scope=rememberCoroutineScope()
 val window=(LocalContext.current as? android.app.Activity)?.window
 val actions=when(locale){"en"->listOf("New collaborator","Recover a collaborator account");"ff-CM"->listOf("Gollotooɗo keso","Heɓtu konte gollotooɗo");else->listOf("Nouveau collaborateur","Récupérer un compte")}
 var panel by remember{mutableIntStateOf(0)}
 var architecture by remember{mutableStateOf<org.json.JSONObject?>(null)}
 var name by remember{mutableStateOf("")};var role by remember{mutableStateOf("manager")}
 var sites by remember{mutableStateOf<Set<String>>(emptySet())}
 var rows by remember{mutableStateOf<List<NativeRecovery>?>(null)}
 var target by remember{mutableStateOf<NativeRecovery?>(null)}
 var note by remember{mutableStateOf("")}
 var credential by remember{mutableStateOf<NativeCredential?>(null)}
 var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")}
 DisposableEffect(credential!=null){
  val flag=android.view.WindowManager.LayoutParams.FLAG_SECURE
  val already=(window?.attributes?.flags?.and(flag)?:0)!=0
  if(credential!=null)window?.addFlags(flag)
  onDispose{if(!already)window?.clearFlags(flag)}
 }
 LaunchedEffect(credential){if(credential!=null){delay(60_000);credential=null}}
 fun run(action:suspend ()->Unit){if(busy||credential!=null)return;busy=true;message="";scope.launch{try{action()}catch(e:CancellationException){throw e}catch(e:Exception){message=t[14]}finally{busy=false}}}
 LivingSectionTitle(t[0])
 val secret=credential
 if(secret!=null){
  Text(t[10],style=MaterialTheme.typography.titleMedium);Text(t[11]);Text(secret.login);Text(secret.password)
  Button(onClick={credential=null}){Text(t[12])}
 }else{
  Button(enabled=!busy,onClick={panel=if(panel==1)0 else 1},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-collaborator-create")){Text(actions[0])}
  if(panel==1)LivingRecord(Modifier.testTag("owner-collaborator-form")){
  OutlinedTextField(name,{name=it.take(120)},label={Text(t[1])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("owner-collaborator-name"))
  Row(verticalAlignment=Alignment.CenterVertically){RadioButton(selected=role=="manager",onClick={role="manager"},enabled=!busy);Text(t[2]);RadioButton(selected=role=="concierge",onClick={role="concierge"},enabled=!busy);Text(t[3])}
  if(architecture?.optBoolean("premium_entitled")==true&&architecture?.optBoolean("multi_associate")==true)Row(verticalAlignment=Alignment.CenterVertically){RadioButton(selected=role=="associate",onClick={role="associate"},enabled=!busy);Text(if(locale=="en")"Associate" else if(locale=="ff-CM")"Renndiiɗo" else "Associé")}
  Text(t[4]);(architecture?.optJSONArray("sites")?.let{arr->(0 until arr.length()).map{val x=arr.getJSONObject(it);NativeSite(x.getString("id"),x.getString("name"))}}?:session.sites).forEach{s->Row(verticalAlignment=Alignment.CenterVertically){Checkbox(s.id in sites,{checked->sites=if(checked)sites+s.id else sites-s.id},enabled=!busy);Text(s.name)}}
  Button(enabled=!busy&&name.trim().isNotEmpty()&&sites.isNotEmpty(),onClick={val n=name.trim();val r=role;val ids=sites.toList();run{credential=withContext(Dispatchers.IO){api.provisionMember(session,n,r,ids)};name="";sites=emptySet()}},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-collaborator-submit")){Text(t[5])}
  }
  OutlinedButton(enabled=!busy,onClick={panel=if(panel==2)0 else 2},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-collaborator-recovery")){Text(actions[1])}
  if(panel==2)LivingRecord(Modifier.testTag("owner-collaborator-recovery-panel")){
  Text(t[6],style=MaterialTheme.typography.titleMedium)
  Button(enabled=!busy,onClick={run{rows=withContext(Dispatchers.IO){api.recoveryRequests(session)}}}){Text(t[7])}
  if(rows?.isEmpty()==true)Text(t[13])
  rows?.forEach{r->LivingRecord{TextButton(enabled=!busy,onClick={target=r;note=""},modifier=Modifier.fillMaxWidth()){Text(r.name+" — "+r.login)}}}
  target?.let{r->
   Text(r.name+" — "+r.login);OutlinedTextField(note,{note=it.take(500)},label={Text(t[8])},enabled=!busy,modifier=Modifier.fillMaxWidth())
   Button(enabled=!busy&&note.trim().length>=10,onClick={val verified=note.trim();run{credential=withContext(Dispatchers.IO){api.completeRecovery(session,r,verified)};rows=null;target=null;note=""}}){Text(t[9])}
  }
  }
 }
 if(credential==null)ArchitecturePanel(api,session,locale){cfg->architecture=cfg;if(role=="associate"&&!cfg.optBoolean("multi_associate"))role="manager"}
 if(message.isNotBlank())Text(message,color=MaterialTheme.colorScheme.error)
}
