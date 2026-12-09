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
 var busy by remember(workspace){mutableStateOf(false)}
 var error by remember(workspace){mutableStateOf(false)}
 suspend fun reload(){available=workspace?.available().orEmpty();pending=workspace?.pending().orEmpty()}
 LaunchedEffect(workspace,live){if(workspace!=null){try{reload()}catch(e:CancellationException){throw e}catch(e:Exception){available=emptyList();pending=emptyList();error=true}}}
 fun run(action:suspend ()->Unit){busy=true;error=false;coroutine.launch{try{action();reload()}catch(e:CancellationException){throw e}catch(e:Exception){available=emptyList();pending=emptyList();error=true}finally{busy=false}}}
 fun label(action:String)=when(action){"room.transition"->"Chambre";"linen.transfer"->"Linge";"teacher.transition"->"Séance pédagogique";"library.return"->"Retour bibliothèque";else->"Opération"}
 Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
  Text(if(appId=="naxa-hotel")"NAXA HOTEL" else "CAMPUS237",style=MaterialTheme.typography.headlineMedium)
  OutlinedButton(onClick=onBack){Text("Retour à la démonstration")}
  Text("Espace professionnel")
  if(live==null)Text("Session indisponible. Connectez-vous via le service autorisé.") else Text("Session vérifiée. Une opération en attente n’est pas confirmée.")
  if(host!=null)Button(enabled=!busy,onClick={run{host.refresh()}}){Text("Actualiser la session")}
  if(live!=null){
   for(c in available.filter{it.action in live.permissions}){Text(label(c.action));Button(enabled=!busy,onClick={run{workspace?.enqueue(c.commandId)}}){Text("Enregistrer en attente")}}
   for(row in pending.filter{it.action in live.permissions}){Text(label(row.action)+" — "+when(row.state){"acknowledged"->"Confirmée";"conflict"->"Conflit";"review_required"->"À vérifier";else->"En attente"})}
   Button(enabled=!busy&&pending.any{it.state in setOf("pending","retry")},onClick={run{workspace?.synchronize()}}){Text("Synchroniser")}
  }
  if(error)Text("Opération indisponible",color=MaterialTheme.colorScheme.error)
 }
}
