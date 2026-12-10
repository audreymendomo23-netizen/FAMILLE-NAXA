package cm.naxa.campus237
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.room.Room
import cm.naxa.duo.offline.*
import kotlinx.coroutines.launch
import java.util.UUID

class MainActivity: ComponentActivity() {
    private val db by lazy { Room.databaseBuilder(applicationContext,ScopedOutboxDb::class.java,"duo_synthetic_outbox_v1.db").build() }
    override fun onCreate(savedInstanceState:Bundle?) {
        super.onCreate(savedInstanceState)
        // Synthetic validation only. No real account or business payload can enter this screen.
        val scope=OutboxScope("campus237","00000000-0000-4000-8000-000000000001","00000000-0000-4000-8000-000000000002","00000000-0000-4000-8000-000000000003","00000000-0000-4000-8000-000000000004")
        val outbox=ScopedOutbox(db.outbox(),scope)
        setContent { MaterialTheme {
            var connected by remember { mutableStateOf(false) }
            var books by remember { mutableStateOf(false) }
            if(books) BookExchangeNativeScreen((application as? NativeWorkspaceHostProvider)?.workspaceHost("campus237") as? BookExchangeNativeHost) {books=false}
            else if(connected) NativeBusinessWorkspaceScreen("campus237",(application as? NativeWorkspaceHostProvider)?.workspaceHost("campus237")) { connected=false }
            else {
            var count by remember { mutableIntStateOf(0) }
            var ready by remember { mutableStateOf(false) }
            var busy by remember { mutableStateOf(false) }
            var failed by remember { mutableStateOf(false) }
            val coroutine=rememberCoroutineScope()
            LaunchedEffect(Unit) {
                try { count=outbox.list().count { it.state=="queued" };ready=true }
                catch(e:kotlinx.coroutines.CancellationException){throw e}
                catch(e:Exception){failed=true}
            }
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),verticalArrangement=Arrangement.spacedBy(16.dp)) {
                Text("CAMPUS237",style=MaterialTheme.typography.headlineMedium)
                Text(stringResource(R.string.duo_demo_notice))
                OutlinedButton(onClick={books=true}) { Text("Bourse aux manuels scolaires") }
                OutlinedButton(onClick={connected=true}) { Text("Ouvrir l’espace professionnel") }
                Text(stringResource(R.string.duo_queue_count,count),style=MaterialTheme.typography.titleLarge)
                Button(enabled=ready&&!busy,onClick={
                    busy=true;failed=false
                    coroutine.launch {
                        try {
                            outbox.enqueue(OutboxIntent(UUID.randomUUID().toString(),scope,"fee_allocation_review",UUID.randomUUID().toString(),System.currentTimeMillis()))
                            count=outbox.list().count { it.state=="queued" }
                        } catch(e:kotlinx.coroutines.CancellationException){throw e}
                        catch(e:Exception){failed=true}
                        finally {busy=false}
                    }
                }) {Text(stringResource(R.string.duo_enqueue))}
                Text(stringResource(R.string.duo_pending))
                if(failed)Text(stringResource(R.string.duo_error),color=MaterialTheme.colorScheme.error)
            }
        }}}
    }
}
