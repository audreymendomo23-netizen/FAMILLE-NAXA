package cm.naxa.duo.offline
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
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
