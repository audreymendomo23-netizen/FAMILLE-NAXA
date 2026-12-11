package cm.naxa.duo.offline
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import kotlinx.coroutines.CancellationException
@Composable
fun NativeBusinessWorkspaceScreen(appId:String,host:NativeWorkspaceHost?,onBack:()->Unit){
 val coroutine=rememberCoroutineScope()
 val context=LocalContext.current
 val session=if(host!=null)host.session.collectAsState().value else null
 var now by remember {mutableLongStateOf(System.currentTimeMillis())}
 LaunchedEffect(Unit){while(true){now=System.currentTimeMillis();delay(1000)}}
 val live=session?.takeIf{it.scope.appId==appId&&it.expiresAt>now}
 val workspace=remember(host,live?.scope){if(host!=null&&live!=null)NativeBusinessWorkspace(context,host,live.scope) else null}
 DisposableEffect(workspace){onDispose{workspace?.close()}}
 var available by remember(workspace){mutableStateOf(emptyList<CommandV2>())}
 var pending by remember(workspace){mutableStateOf(emptyList<CommandOutboxV2Row>())}
 val online=remember(host,live?.scope){if(host is NativeOnlineBusinessHost&&live!=null)NativeOnlineBusiness(host,live.scope) else null}
 var onlineRefs by remember(online){mutableStateOf(emptyList<NativeBusinessReference>())}
 var onlineNotice by remember(online){mutableStateOf<NativeBusinessReceipt?>(null)}
 val p04=remember(host,live?.scope){if(host is NativeP04StatusHost&&live!=null)NativeP04Status(host,live.scope) else null}
 var p04Rows by remember(p04,live){mutableStateOf(emptyList<NativeP04Row>())}
 var busy by remember(workspace){mutableStateOf(false)}
 var error by remember(workspace){mutableStateOf(false)}
 suspend fun reload(){available=workspace?.available().orEmpty();pending=workspace?.pending().orEmpty();onlineRefs=online?.available().orEmpty();p04Rows=p04?.available().orEmpty()}
 LaunchedEffect(workspace,live){if(workspace!=null){try{reload()}catch(e:CancellationException){throw e}catch(e:Exception){available=emptyList();pending=emptyList();onlineRefs=emptyList();onlineNotice=null;p04Rows=emptyList();error=true}}}
 fun run(action:suspend ()->Unit){busy=true;error=false;coroutine.launch{try{action();reload()}catch(e:CancellationException){throw e}catch(e:Exception){available=emptyList();pending=emptyList();p04Rows=emptyList();error=true}finally{busy=false}}}
 fun label(action:String)=when(action){"room.transition"->"Chambre";"linen.transfer"->"Linge";"teacher.transition"->"Séance pédagogique";"library.return"->"Retour bibliothèque";"reception.checkin"->"Entrée séjour";"reception.checkout"->"Sortie séjour";"night.close"->"Clôture caisse";"school.payment"->"Règlement scolaire";"transfer.repair"->"Réparation dossier";else->"Opération"}
 Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
  Text(if(appId=="naxa-hotel")"NAXA HOTEL" else "CAMPUS237",style=MaterialTheme.typography.headlineMedium)
  OutlinedButton(onClick=onBack){Text("Retour à la démonstration")}
  Text("Espace professionnel")
  if(live==null)Text("Session indisponible. Connectez-vous via le service autorisé.") else Text("Session vérifiée. Une opération en attente n’est pas confirmée.")
  if(host!=null)Button(enabled=!busy,onClick={run{host.refresh()}}){Text("Actualiser la session")}
  if(live!=null){
   for(c in available.filter{it.action in live.permissions}){Text(label(c.action));Button(enabled=!busy,onClick={run{workspace?.enqueue(c.commandId)}}){Text("Enregistrer en attente")}}
   for(row in pending.filter{it.action in live.permissions}){Text(label(row.action)+" — "+when(row.state){"acknowledged"->"Confirmée";"conflict"->"Conflit";"review_required"->"À vérifier";else->"En attente"})}
   if(p04!=null){
    Text("Suivi des opérations")
    for(row in p04Rows.filter{"p04.read."+it.kind in live.permissions}){Text(when(row.kind){"folio"->"Folio";"invoice"->"Facture";"loyalty"->"Fidélité";"event"->"Événement";"group"->"Groupe";"portfolio"->"Livret scolaire";"transfer"->"Transfert";"gate"->"Accès";"bus"->"Transport";"recovery"->"Rattrapage";else->"Communauté"}+" — "+when(row.state){"committed"->"Confirmé par le serveur";"pending"->"En attente";"cancelled"->"Annulé";"expired"->"Expiré";"review_required"->"À vérifier";else->"Indisponible"})}
   }
   if(host is NativeTaskActionsHost&&(if(appId=="naxa-hotel")"hotel.tasks.read" else "campus.tasks.read") in live.permissions){key(live){NativeTaskActionsPanel(host,live)}}
   if(online!=null){
    Text("Opérations en ligne")
    for(ref in onlineRefs.filter{it.action in live.permissions}){Text(label(ref.action));Button(enabled=!busy,onClick={run{onlineNotice=null;onlineNotice=online.execute(ref)}}){Text("Valider en ligne")}}
    if(onlineNotice?.let{it.scope==live.scope&&it.reference.action in live.permissions&&it.status=="committed"}==true)Text("Opération confirmée par le serveur")
   }
   Button(enabled=!busy&&pending.any{it.state in setOf("pending","retry")},onClick={run{workspace?.synchronize()}}){Text("Synchroniser")}
  }
  if(error)Text("Opération indisponible",color=MaterialTheme.colorScheme.error)
 }
}

@Composable
fun NativeTaskActionsPanel(host:NativeTaskActionsHost,session:NativeWorkspaceSession){
 val currentSession by host.session.collectAsState()
 var now by remember{mutableLongStateOf(System.currentTimeMillis())}
 LaunchedEffect(session){while(true){now=System.currentTimeMillis();delay(1000)}}
 val scope=session.scope
 val engine=remember(host,scope){NativeTaskActions(host,scope)}
 val coroutine=rememberCoroutineScope()
 var rows by remember(session){mutableStateOf(emptyList<NativeTaskRow>())}
 var notice by remember(session){mutableStateOf<String?>(null)}
 var busy by remember(session){mutableStateOf(false)}
 var fr by remember{mutableStateOf(true)}
 var cursor by remember(session){mutableStateOf<String?>(null)}
 var next by remember(session){mutableStateOf<String?>(null)}
 var loaded by remember(session){mutableStateOf(false)}
 suspend fun load(){loaded=false;val page=engine.availablePage(cursor);rows=page.rows;next=page.nextCursor;loaded=true}
 fun run(action:suspend ()->Unit){if(busy)return;busy=true;notice=null;coroutine.launch{try{action();load()}catch(e:CancellationException){throw e}catch(e:Exception){rows=emptyList();next=null;loaded=false;notice="review"}finally{busy=false}}}
 LaunchedEffect(engine,session,cursor){busy=true;try{load()}catch(e:CancellationException){throw e}catch(e:Exception){rows=emptyList();next=null;notice="review"}finally{busy=false}}
 if(currentSession!=session||session.expiresAt<=now)return
 Text(if(fr)"Actions opérationnelles" else "Operational actions",style=MaterialTheme.typography.titleMedium)
 OutlinedButton(onClick={fr=!fr}){Text(if(fr)"English" else "Français")}
 OutlinedButton(enabled=!busy,onClick={run{}}){Text(if(fr)"Actualiser les tâches" else "Refresh tasks")}
 if(!loaded&&busy)Text(if(fr)"Chargement des tâches…" else "Loading tasks…")
 if(loaded&&rows.isEmpty())Text(if(fr)"Aucune tâche ouverte" else "No open tasks")
 val labels=mapOf("cleaning" to ("Nettoyage" to "Cleaning"),"maintenance" to ("Maintenance" to "Maintenance"),"booking_conflict" to ("Conflit de réservation" to "Booking conflict"),"cash_review" to ("Contrôle de caisse" to "Cash review"),"lesson_recovery" to ("Rattrapage de cours" to "Lesson recovery"),"admission_conflict" to ("Conflit d’admission" to "Admission conflict"),"library_return" to ("Retour bibliothèque" to "Library return"),"administrative_followup" to ("Suivi administratif" to "Administrative follow-up"))
 for(row in rows){val label=labels[row.kind];Text((if(fr)label?.first else label?.second).orEmpty()+" · "+row.id.takeLast(8))
  Text(when(row.state){"open"->if(fr)"À affecter" else "Unassigned";"assigned"->if(fr)"Affectée" else "Assigned";else->if(fr)"En cours" else "In progress"})
  Text((if(fr)"Échéance : " else "Due: ")+java.text.DateFormat.getDateTimeInstance(java.text.DateFormat.SHORT,java.text.DateFormat.SHORT,if(fr)java.util.Locale.FRANCE else java.util.Locale.UK).format(java.util.Date(row.dueAt)))
  for(option in row.options){val action=when(option.action){"assign"->if(fr)"Affecter" else "Assign";"start"->if(fr)"Démarrer" else "Start";else->if(fr)"Clôturer avec preuve" else "Complete with evidence"}
   Button(modifier=Modifier.testTag("native-task-"+row.id+"-"+option.action+"-"+(option.referenceId?:"")),enabled=!busy,onClick={run{engine.execute(row,option,cursor);notice="committed"}}){Text(action+(option.referenceId?.let{" · "+it.takeLast(8)}?:""))}
  }
 }
 if(cursor!=null)OutlinedButton(enabled=!busy,onClick={rows=emptyList();next=null;cursor=null}){Text(if(fr)"Première page" else "First page")}
 next?.let{n->OutlinedButton(enabled=!busy,onClick={rows=emptyList();next=null;cursor=n}){Text(if(fr)"Page suivante" else "Next page")}}
 if(notice=="committed")Text(if(fr)"Action confirmée par le serveur" else "Action confirmed by server")
 if(notice=="review")Text(if(fr)"Action indisponible ou à vérifier" else "Action unavailable or requires review",color=MaterialTheme.colorScheme.error)
}
