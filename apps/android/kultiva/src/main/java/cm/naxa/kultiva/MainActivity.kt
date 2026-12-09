package cm.naxa.kultiva

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.core.spring
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.List
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.runtime.rememberSaveableStateHolderNavEntryDecorator
import androidx.navigation3.ui.NavDisplay
import kotlinx.coroutines.delay
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.util.UUID
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            var dynamic by rememberSaveable { mutableStateOf(false) }
            KultivaTheme(dynamic) { KultivaApp(dynamic, { dynamic = it }) }
        }
    }
}
@Composable private fun KultivaTheme(dynamic: Boolean, content: @Composable () -> Unit) {
    val context = LocalContext.current
    val dark = isSystemInDarkTheme()
    val scheme = if (dynamic && android.os.Build.VERSION.SDK_INT >= 31) {
        if (dark) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
    } else if (dark) darkColorScheme(primary = Color(0xFFA9D3AD), background = Color(0xFF101C17), surface = Color(0xFF182820))
    else lightColorScheme(primary = Color(0xFF386A4B), secondaryContainer = Color(0xFFDCEAD9), background = Color(0xFFF5F7F1), surface = Color.White)
    MaterialTheme(colorScheme = scheme, content = content)
}
@Composable private fun KultivaApp(dynamic: Boolean, setDynamic: (Boolean) -> Unit) {
    val context = LocalContext.current
    val store = remember { DemoTasks(context) }
    var tasks by remember { mutableStateOf(store.load()) }
    val farmStore = remember { FarmStore(context) }
    val database = remember(context.applicationContext) { KultivaRoom.open(context.applicationContext) }
    val repository = remember(database) { RoomFarmRepository(database, "local-demo") }
    val lock = remember { Mutex() }
    var snapshot by remember { mutableStateOf<LocalFarmSnapshot?>(null) }
    var farmError by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(repository) {
        try { snapshot = withContext(Dispatchers.IO) { repository.loadOrImport { farmStore.load() } } }
        catch (e: kotlinx.coroutines.CancellationException) { throw e }
        catch (_: Exception) { farmError = "Stockage indisponible : anciennes données conservées." }
    }
    val farmState = snapshot?.state ?: FarmState()
    val farmEnabled = snapshot != null
    val applyFarm: suspend (FarmCommand) -> String? = { command ->
        lock.withLock {
            val current = snapshot
            if (current == null) "Stockage indisponible"
            else {
                val result = Agriculture.apply(current.state, command)
                val next = result.state
                if (next == null) result.reason
                else if (result.duplicate) null
                else try {
                    val saved = withContext(Dispatchers.IO) { repository.save(current.revision, next) }
                    if (saved) { snapshot = LocalFarmSnapshot(current.revision + 1, next); null }
                    else {
                        snapshot = withContext(Dispatchers.IO) { repository.loadOrImport { error("Snapshot perdu") } }
                        "Modification concurrente : données rechargées"
                    }
                } catch (e: kotlinx.coroutines.CancellationException) { throw e }
                catch (_: Exception) { "Échec de l'enregistrement local" }
            }
        }
    }
    // Reuse the same mutex as all farm writes. Never restore over an existing Room snapshot.
    val exportNotebook: suspend () -> ByteArray? = {
        lock.withLock {
            if (snapshot == null) null else withContext(Dispatchers.IO) {
                val latest = repository.loadOrImport { error("Snapshot lost") }
                NativeLocalRecovery.encode(latest.state)
            }
        }
    }
    val restoreNotebook: suspend (NativeLocalBackup) -> Boolean = { backup ->
        lock.withLock {
            if (snapshot == null) false else withContext(NonCancellable) {
                val restored = withContext(Dispatchers.IO) { repository.restoreEmpty(backup) }
                snapshot = withContext(Dispatchers.IO) { repository.loadOrImport { error("Snapshot lost") } }
                restored
            }
        }
    }
    var selected by rememberSaveable { mutableIntStateOf(0) }
    val today = rememberNavBackStack(Today)
    val farm = rememberNavBackStack(Farm)
    val market = rememberNavBackStack(Market)
    val assistant = rememberNavBackStack(Assistant)
    val stacks = listOf(today, farm, market, assistant)
    val stack = stacks[selected]
    val holder = rememberSaveableStateHolder()
    var shellEnglish by rememberSaveable { mutableStateOf(context.getSharedPreferences("agricolte-ui",0).getBoolean("shellEnglish",false)) }
    val labels = if(shellEnglish) listOf("Today","Farm","Market","Assistant") else listOf("Aujourd’hui", "Exploitation", "Marché", "Assistant")
    val icons = listOf(Icons.Default.Home, Icons.Default.List, Icons.Default.ShoppingCart, Icons.Default.Info)
    var input by rememberSaveable { mutableStateOf("") }
    var showTask by rememberSaveable { mutableStateOf(false) }
    val open: (String) -> Unit = { if (stack.lastOrNull() != Detail(it)) stack.add(Detail(it)) }
    if (showTask) AlertDialog(onDismissRequest = { showTask = false }, title = { Text("Nouvelle tâche de démonstration") },
        text = { OutlinedTextField(value = input, onValueChange = { input = it.take(120) }, label = { Text("Libellé fictif") }) },
        confirmButton = { TextButton(enabled = input.isNotBlank(), onClick = {
            tasks = tasks + DemoTask(UUID.randomUUID().toString(), input.trim(), createdAt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(Date())); store.save(tasks); input = ""; showTask = false
        }) { Text("Enregistrer") } }, dismissButton = { TextButton(onClick = { showTask = false }) { Text("Annuler") } })
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val wide = maxWidth >= 840.dp
        val enlargedText = LocalDensity.current.fontScale >= 1.5f
        Scaffold(containerColor = MaterialTheme.colorScheme.background,
            topBar = { Row(Modifier.fillMaxWidth().statusBarsPadding().padding(16.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                Column(Modifier.weight(1f)) { Text("AGRICOLTE", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary); Text(farmError ?: if (farmEnabled) "Carnet local" else "Chargement du carnet") }
                Row { IconButton(onClick = { open("Notifications") }) { Icon(Icons.Default.Notifications, "Notifications") }; IconButton(onClick = { open("Profil") }) { Icon(Icons.Default.Person, "Profil") } }
            } },
            bottomBar = { if (!wide) {
                if(enlargedText) Column(Modifier.navigationBarsPadding()) {
                    labels.indices.chunked(2).forEach { group ->
                        NavigationBar(windowInsets=WindowInsets(0,0,0,0)) {
                            group.forEach { index -> NavigationBarItem(selected == index, { selected = index }, { Icon(icons[index], null) }, label = { Text(labels[index]) }) }
                        }
                    }
                } else NavigationBar { labels.forEachIndexed { index, label -> NavigationBarItem(selected == index, { selected = index }, { Icon(icons[index], null) }, label = { Text(label) }) } }
            } }
        ) { padding ->
            Row(Modifier.fillMaxSize().padding(padding)) {
                if (wide) NavigationRail { labels.forEachIndexed { index, label -> NavigationRailItem(selected == index, { selected = index }, { Icon(icons[index], null) }, label = { Text(label) }) } }
                Box(Modifier.weight(1f).fillMaxHeight()) {
                    holder.SaveableStateProvider(selected) {
                        NavDisplay(backStack = stack, onBack = { if (stack.size > 1) stack.removeAt(stack.lastIndex) },
                            entryDecorators = listOf(rememberSaveableStateHolderNavEntryDecorator()),
                            entryProvider = entryProvider {
                                entry<Today> { Dashboard(tasks, shellEnglish, { showTask = true }, { target -> when(target) { "Observer" -> selected=1; "Vendre" -> selected=2; else -> open(target) } }, { id -> tasks = tasks.map { if (it.id == id) it.copy(completed = !it.completed) else it }; store.save(tasks) }) }
                                entry<Farm> { FarmScreen(farmState, farmEnabled, applyFarm) }
                                entry<Market> { MarketScreen(farmState, farmEnabled, applyFarm) }
                                entry<Assistant> { NativeStudioScreen(farmState, farmEnabled, applyFarm, { open("Local backup") }) { open("Farm Twin") } }
                                entry<Detail> { key ->
                                    if (key.section == "Local backup") {
                                        NativeBackupScreen(shellEnglish, farmEnabled, exportNotebook, restoreNotebook) { if (stack.size > 1) stack.removeAt(stack.lastIndex) }
                                    } else if (key.section == "Farm Twin") { FarmTwinScreen(farmState) } else if (key.section == "Profil") {
                                        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                                            Text("Profil", style = MaterialTheme.typography.headlineMedium)
                                            Text("Espace de démonstration — aucun compte connecté.")
                                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                Text("English navigation / Navigation anglaise", Modifier.weight(1f))
                                                Switch(checked = shellEnglish, onCheckedChange = { shellEnglish=it;context.getSharedPreferences("agricolte-ui",0).edit().putBoolean("shellEnglish",it).apply() })
                                            }
                                            Text(if(shellEnglish) "Business screens remain partly in French." else "Les écrans métier restent partiellement en français.")
                                            OutlinedButton(onClick = { open("Local backup") }) { Text(if(shellEnglish) "Local backup" else "Sauvegarde locale") }
                                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                Text("Couleurs du téléphone", Modifier.weight(1f))
                                                Switch(checked = dynamic, onCheckedChange = setDynamic, enabled = android.os.Build.VERSION.SDK_INT >= 31)
                                            }
                                            Button(onClick = { if (stack.size > 1) stack.removeAt(stack.lastIndex) }) { Text("Retour") }
                                        }
                                    } else Module(key.section, "Fonction de démonstration ; intégration métier à construire.", { if (stack.size > 1) stack.removeAt(stack.lastIndex) }, "Retour")
                                }
                            })
                    }
                }
                if (wide) Column(Modifier.weight(0.65f).fillMaxHeight().padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("Vue complémentaire", style = MaterialTheme.typography.headlineSmall)
                    Text("Tâches locales : ${tasks.count { !it.completed }} à faire")
                    Text("Aucune donnée serveur ni satellite connectée.")
                }
            }
        }
    }
}
@Composable private fun Dashboard(tasks: List<DemoTask>, english: Boolean, add: () -> Unit, open: (String) -> Unit, toggle: (String) -> Unit) {
    var reveal by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { delay(40); reveal = true }
    LazyColumn(state = rememberLazyListState(), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item { Text(if(english) "Hello, grower" else "Bonjour, cultivateur", style = MaterialTheme.typography.headlineMedium); Text(if(english) "Your day at a glance" else "Votre journée, en un regard") }
        item {
            AnimatedVisibility(reveal, enter = fadeIn() + slideInVertically(animationSpec = spring()) { it / 4 }) {
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primary), shape = RoundedCornerShape(28.dp)) {
                    Column(Modifier.fillMaxWidth().padding(24.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(if(english) "MY FARM" else "MON EXPLOITATION", color = MaterialTheme.colorScheme.onPrimary)
                        Text(if(english) "Prepare the next action" else "Préparer la prochaine action", color = MaterialTheme.colorScheme.onPrimary, style = MaterialTheme.typography.headlineSmall)
                        Text(if(english) "Demo data • no live measurements" else "Données fictives • aucune mesure en direct", color = MaterialTheme.colorScheme.onPrimary)
                    }
                }
            }
        }
        item { Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OutlinedButton(onClick = { open("Observer") }, modifier = Modifier.weight(1f)) { Text(if(english) "Observe" else "Observer") }
            OutlinedButton(onClick = add, modifier = Modifier.weight(1f)) { Text(if(english) "Task" else "Tâche") }
            OutlinedButton(onClick = { open("Vendre") }, modifier = Modifier.weight(1f)) { Text(if(english) "Sell" else "Vendre") }
        } }
        item { Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Card(Modifier.weight(1f)) { Column(Modifier.padding(16.dp)) { Text(if(english) "Pending tasks" else "Tâches à faire"); Text(tasks.count { !it.completed }.toString(), style = MaterialTheme.typography.headlineMedium) } }
            Card(Modifier.weight(1f)) { Column(Modifier.padding(16.dp)) { Text(if(english) "Harvest" else "Récolte"); Text("—", style = MaterialTheme.typography.headlineMedium) } }
        } }
        item { Text(if(english) "My local journal" else "Mon journal local", style = MaterialTheme.typography.titleLarge); if (tasks.isEmpty()) Text(if(english) "No tasks recorded." else "Aucune tâche enregistrée.") }
        items(tasks, key = { it.id }) { task -> Row { Checkbox(task.completed, { toggle(task.id) }); Text(task.title, Modifier.padding(top = 12.dp)) } }
    }
}
@Composable private fun Module(title: String, body: String, action: () -> Unit, label: String = "Ouvrir") {
    Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Text(title, style = MaterialTheme.typography.headlineMedium); Text(body); Button(onClick = action) { Text(label) }
    }
}
