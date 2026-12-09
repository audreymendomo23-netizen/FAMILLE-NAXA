package cm.naxa.kultiva

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun NativeBackupScreen(
    english:Boolean, enabled:Boolean,
    exportNotebook:suspend ()->ByteArray?,
    restoreNotebook:suspend (NativeLocalBackup)->Boolean,
    back:()->Unit
){
    val context=LocalContext.current
    val scope=rememberCoroutineScope()
    val latestExport by rememberUpdatedState(exportNotebook)
    val latestRestore by rememberUpdatedState(restoreNotebook)
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<Pair<String,String>?>(null) }
    fun say(fr:String,en:String){message=fr to en}
    fun tr(fr:String,en:String)=if(english)en else fr
    val create=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")){uri->
        if(uri==null)return@rememberLauncherForActivityResult
        busy=true
        scope.launch {
            try {
                val bytes=latestExport()
                if(bytes==null) say("Export refusé : carnet invalide ou trop volumineux.","Export refused: invalid or oversized notebook.")
                else {
                    withContext(Dispatchers.IO) {
                        val stream=context.contentResolver.openOutputStream(uri,"wt")?:error("Unavailable destination")
                        stream.use{it.write(bytes);it.flush()}
                    }
                    say("Sauvegarde locale exportée. Aucune confirmation distante.","Local backup exported. No remote confirmation.")
                }
            }catch(e:CancellationException){throw e}
            catch(_:Exception){say("Export non confirmé. Vérifiez le fichier de destination.","Export not confirmed. Check the destination file.")}
            finally{busy=false}
        }
    }
    val open=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->
        if(uri==null)return@rememberLauncherForActivityResult
        busy=true
        scope.launch {
            try {
                val backup=withContext(Dispatchers.IO) {
                    val bytes=context.contentResolver.openInputStream(uri)?.use{NativeLocalRecovery.readBounded(it)}
                    bytes?.let{NativeLocalRecovery.decode(it)}
                }
                if(backup==null) say("Sauvegarde invalide, incompatible ou trop volumineuse.","Invalid, incompatible or oversized backup.")
                else if(latestRestore(backup))say("Carnet local restauré. Aucune confirmation distante.","Local notebook restored. No remote confirmation.")
                else say("Restauration refusée : carnet non vide ou indisponible.","Restore refused: notebook not empty or unavailable.")
            }catch(e:CancellationException){throw e}
            catch(_:Exception){say("Restauration non confirmée. Vérifiez le carnet.","Restore not confirmed. Check the notebook.")}
            finally{busy=false}
        }
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
        Text(tr("Sauvegarde locale","Local backup"),style=MaterialTheme.typography.headlineMedium)
        Text(tr("Carnet agricole Android uniquement. Les tâches de démonstration, sessions, reçus distants et sauvegardes Web ne sont pas inclus.","Android farm notebook only. Demo tasks, sessions, remote receipts and Web backups are not included."))
        Text(tr("Le fichier contient des données privées non chiffrées. Choisissez un emplacement local de confiance. La vérification du journal ne prouve pas son authenticité.","The file contains unencrypted private data. Choose a trusted local destination. Journal verification does not prove authenticity."))
        Button(modifier=Modifier.fillMaxWidth(),enabled=enabled&&!busy,onClick={create.launch("agricolte-carnet-android.json")}){Text(tr("Exporter le carnet vérifié","Export verified notebook"))}
        Text(tr("La restauration ne remplace jamais un carnet existant.","Restoration never overwrites an existing notebook."))
        OutlinedButton(modifier=Modifier.fillMaxWidth(),enabled=enabled&&!busy,onClick={open.launch(arrayOf("application/json","application/octet-stream"))}){Text(tr("Restaurer dans un carnet vide","Restore into an empty notebook"))}
        if(busy)LinearProgressIndicator(Modifier.fillMaxWidth())
        message?.let{Text(if(english)it.second else it.first,Modifier.semantics{liveRegion=LiveRegionMode.Polite})}
        OutlinedButton(enabled=!busy,onClick=back){Text(tr("Retour","Back"))}
    }
}
