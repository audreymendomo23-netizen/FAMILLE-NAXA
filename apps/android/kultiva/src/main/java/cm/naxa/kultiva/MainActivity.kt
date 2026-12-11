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
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.ArrowBack
import kotlinx.coroutines.launch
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
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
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
    val labels = if(shellEnglish) listOf("Today","Farm","Market","Assistant") else listOf("Accueil", "Exploitation", "Marché", "Assistant")
    val icons = listOf(Icons.Default.Home, Icons.Default.List, Icons.Default.ShoppingCart, Icons.Default.Info)
    var input by rememberSaveable { mutableStateOf("") }
    var showTask by rememberSaveable { mutableStateOf(false) }
    val open: (String) -> Unit = { if (stack.lastOrNull() != Detail(it)) stack.add(Detail(it)) }
    val drawerState=rememberDrawerState(DrawerValue.Closed)
    val drawerScope=rememberCoroutineScope()
    if (showTask) AlertDialog(onDismissRequest = { showTask = false }, title = { Text("Nouvelle tâche de démonstration") },
        text = { OutlinedTextField(value = input, onValueChange = { input = it.take(120) }, label = { Text("Libellé fictif") }) },
        confirmButton = { TextButton(enabled = input.isNotBlank(), onClick = {
            tasks = tasks + DemoTask(UUID.randomUUID().toString(), input.trim(), createdAt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(Date())); store.save(tasks); input = ""; showTask = false
        }) { Text("Enregistrer") } }, dismissButton = { TextButton(onClick = { showTask = false }) { Text("Annuler") } })
    ModalNavigationDrawer(drawerState=drawerState,drawerContent={ModalDrawerSheet{Column(Modifier.verticalScroll(rememberScrollState()).padding(14.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){Text("AGRICOLTE",style=MaterialTheme.typography.headlineSmall,color=MaterialTheme.colorScheme.primary,modifier=Modifier.padding(12.dp));(AgrNavigation.spaces+AgrNavigation.market.take(1)).forEach{o->NavigationDrawerItem(label={Text(o.title)},selected=false,icon={Icon(o.icon,null)},onClick={open(o.route);drawerScope.launch{drawerState.close()}})};HorizontalDivider();NavigationDrawerItem(label={Text("Sauvegarde")},selected=false,onClick={open("Local backup");drawerScope.launch{drawerState.close()}})}}}) {
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val wide = maxWidth >= 840.dp
        val enlargedText = LocalDensity.current.fontScale >= 1.5f
        Scaffold(containerColor = MaterialTheme.colorScheme.background,
            topBar = { Row(Modifier.fillMaxWidth().statusBarsPadding().padding(16.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                IconButton(onClick={if(stack.size>1)stack.removeAt(stack.lastIndex) else drawerScope.launch{drawerState.open()}}){Icon(if(stack.size>1)Icons.Default.ArrowBack else Icons.Default.Menu,if(stack.size>1)"Retour" else "Menu")}; Column(Modifier.weight(1f)) { Text("AGRICOLTE", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary); farmError?.let{Text(it,color=MaterialTheme.colorScheme.error)} }
                Row { IconButton(onClick = { open("Notifications") }) { Icon(Icons.Default.Notifications, "Notifications") }; IconButton(onClick = { open("Profil") }) { Icon(Icons.Default.Person, "Profil") } }
            } },
            bottomBar = { if (!wide) {
                if(enlargedText) Column(Modifier.navigationBarsPadding()) {
                    labels.indices.chunked(2).forEach { group ->
                        NavigationBar(windowInsets=WindowInsets(0,0,0,0)) {
                            group.forEach { index -> NavigationBarItem(selected == index, { selected = index }, { Icon(icons[index], null) }, modifier=Modifier.semantics{contentDescription="Onglet "+labels[index]}, label = { Text(labels[index]) }) }
                        }
                    }
                } else NavigationBar { labels.forEachIndexed { index, label -> NavigationBarItem(selected == index, { selected = index }, { Icon(icons[index], null) }, modifier=Modifier.semantics{contentDescription="Onglet "+label}, label = { Text(label) }) } }
            } }
        ) { padding ->
            Row(Modifier.fillMaxSize().padding(padding)) {
                if (wide) NavigationRail { labels.forEachIndexed { index, label -> NavigationRailItem(selected == index, { selected = index }, { Icon(icons[index], null) }, modifier=Modifier.semantics{contentDescription="Onglet "+label}, label = { Text(label) }) } }
                Box(Modifier.weight(1f).fillMaxHeight()) {
                    holder.SaveableStateProvider(selected) {
                        NavDisplay(backStack = stack, onBack = { if (stack.size > 1) stack.removeAt(stack.lastIndex) },
                            entryDecorators = listOf(rememberSaveableStateHolderNavEntryDecorator()),
                            entryProvider = entryProvider {
                                entry<Today> { Dashboard(tasks, shellEnglish, { showTask = true }, open, { id -> tasks = tasks.map { if (it.id == id) it.copy(completed = !it.completed) else it }; store.save(tasks) }) }
                                entry<Farm> { AgrHub("Mon exploitation","Choisissez une activité",AgrNavigation.farm,open) }
                                entry<Market> { AgrHub("Marché agricole","Vendre et gérer vos échanges",AgrNavigation.market,open) }
                                entry<Assistant> { AgrHub("Assistant agricole","Vos services et outils intelligents",AgrNavigation.groups.getValue("hub:assistant"),open) }
                                entry<Detail> { key ->
                                    if (key.section in AgrNavigation.groups) {
                                        AgrHub(AgrNavigation.title(key.section),"Choisissez une option",AgrNavigation.groups.getValue(key.section),open)
                                    } else if(key.section.startsWith("farm:")) { FarmScreen(farmState,farmEnabled,applyFarm,key.section.substringAfter(":")) }
                                    else if(key.section.startsWith("market:")) { MarketScreen(farmState,farmEnabled,applyFarm,key.section.substringAfter(":")) }
                                    else if(key.section.startsWith("studio:")) { NativeStudioScreen(farmState,farmEnabled,applyFarm,{open("Local backup")},{open("Farm Twin")},key.section.substringAfter(":")) }
                                    else if (key.section == "Local backup") {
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
}
@Composable private fun Dashboard(tasks: List<DemoTask>, english: Boolean, add: () -> Unit, open: (String) -> Unit, toggle: (String) -> Unit) {
    var showJournal by rememberSaveable { mutableStateOf(false) }
    LazyColumn(state=rememberLazyListState(),contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
        item{AgrHero()}
        item{Text("Mes actions rapides",style=MaterialTheme.typography.titleLarge);Spacer(Modifier.height(8.dp));AgrQuickActions(add,open)}
        item{Text("Mes espaces",style=MaterialTheme.typography.titleLarge)}
        item{AgrMenuGrid(AgrNavigation.spaces,open)}
        item{Card(onClick={showJournal=!showJournal},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(20.dp)){Row(Modifier.padding(16.dp),horizontalArrangement=Arrangement.SpaceBetween){Text("Mes tâches",style=MaterialTheme.typography.titleMedium);Text(tasks.count{!it.completed}.toString())}}}
        if(showJournal){if(tasks.isEmpty())item{Text("Aucune tâche enregistrée.")};items(tasks,key={it.id}){task->Row{Checkbox(task.completed,{toggle(task.id)});Text(task.title,Modifier.padding(top=12.dp))}}}
    }
}
@Composable private fun Module(title: String, body: String, action: () -> Unit, label: String = "Ouvrir") {
    Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Text(title, style = MaterialTheme.typography.headlineMedium); Text(body); Button(onClick = action) { Text(label) }
    }
}
