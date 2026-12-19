package cm.naxa.zipple
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.activity.compose.PredictiveBackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.graphics.graphicsLayer
import kotlinx.coroutines.flow.collect
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.Image
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.layout.ContentScale
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import kotlinx.coroutines.CancellationException
import org.json.JSONObject
import org.json.JSONArray
import java.util.UUID

internal fun JSONObject.rows(key:String):List<JSONObject> {
    val rows=optJSONArray(key)?:return emptyList()
    return (0 until rows.length()).mapNotNull{rows.optJSONObject(it)}
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ZippleBusinessWorkspace(api:ZippleBusiness,session:Session,site:String,en:Boolean,supportRequest:Int=0,onLogout:(()->Unit)?=null,collaborationCandidate:Boolean=false,experienceCandidate:Boolean=false,accountControls:@Composable ()->Unit={},onHelp:(()->Unit)?=null,onLanguage:(Boolean)->Unit={}){
    val tr:(String,String)->String={fr,eng->if(en)eng else fr}
    val scope=rememberCoroutineScope()
    val context=androidx.compose.ui.platform.LocalContext.current
    val draftVault=remember(context){SessionVault(context)}
    val draftScope=remember(session.organization,session.member,site){ZippleOrderDraftPolicy.scope(session.organization,session.member,site)}
    var draftReady by remember(draftScope,session.token){mutableStateOf(false)}
    var draftUncertain by remember(draftScope,session.token){mutableStateOf(false)}
    var snapshot by remember(session.member,site,session.token) { mutableStateOf<JSONObject?>(null) }
    var erp by remember(session.member,site,session.token) { mutableStateOf<JSONObject?>(null) }
    var route by remember(session.member,site,session.token) { mutableStateOf(ZippleRoute.HOME) }
    val tab=route.id
    var servicePage by remember(session.member,site,session.token){mutableStateOf("menu")}
    var category by remember(session.member,site,session.token){mutableStateOf("")}
    val focusManager=LocalFocusManager.current
    fun navigate(next:String){val key=ZippleRoute.parse(next)?:return;if(route!=key){focusManager.clearFocus();route=key}}
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var cart by remember(session.member,site) { mutableStateOf<Map<String,Int>>(emptyMap()) }
    var menuSearch by remember(session.member,site){mutableStateOf("")};var orderSearch by remember(session.member,site){mutableStateOf("")};var cashSearch by remember(session.member,site){mutableStateOf("")};var stockSearch by remember(session.member,site){mutableStateOf("")};var lowOnly by remember(session.member,site,session.token){mutableStateOf(false)}
    var orderKey by remember { mutableStateOf(UUID.randomUUID().toString()) }
    var quoteKey by remember(session.token,site,session.role) { mutableStateOf(UUID.randomUUID().toString()) }
    var plan by remember(session.token,site,session.role) { mutableStateOf("ACCESS") }
    var cadence by remember(session.token,site,session.role) { mutableStateOf("monthly") }
    var provider by remember(session.token,site,session.role) { mutableStateOf("mtn_momo") }
    var quoted by remember(session.token,site,session.role) { mutableStateOf<JSONObject?>(null) }
    var opening by remember { mutableStateOf("") };var counted by remember { mutableStateOf("") };var closeResult by remember { mutableStateOf<JSONObject?>(null) }
    var collecting by remember(session.token,site,tab){mutableStateOf<String?>(null)}
    var channel by remember { mutableStateOf("counter") };var tableSession by remember { mutableStateOf("") }
    var tableLabel by remember(session.member,site){mutableStateOf("")}
    var pickup by remember(session.member,site,session.token){mutableStateOf(false)}
    var tableQr by remember(session.member,site){mutableStateOf<Pair<String,String>?>(null)}
    val canManage=session.role in setOf("promoteur","manager")
    fun persistCart(next:Map<String,Int>,nextChannel:String=channel){
        if(!draftReady||draftUncertain||!session.permits(site)||ZippleSyncSession.current!==session)return
        val cleaned=next.filterValues{it>0};val request=UUID.randomUUID().toString()
        try{draftVault.saveOrderDraft(draftScope,ZippleOrderDraftPolicy.encode(ZippleOrderDraft(cleaned,nextChannel,request,System.currentTimeMillis())));cart=cleaned;channel=nextChannel;orderKey=request}catch(_:Exception){message=tr("Brouillon non enregistré : stockage indisponible","Draft not saved: storage unavailable")}
    }
    val online=rememberZippleConnectivity()
    var snapshotVerified by remember(draftScope,session.token,online){mutableStateOf(false)}
    var initialLoad by remember(draftScope,session.token,online){mutableStateOf(online)}
    suspend fun load(){try{val result=api.call(session,site,"snapshot") as? JSONObject;require(session.permits(site));snapshot=result;snapshotVerified=result?.optJSONObject("mode")!=null}catch(c:CancellationException){throw c}catch(e:Exception){snapshotVerified=false;if(!canManage||(e is ZippleHttpException&&e.status in listOf(401,403)))snapshot=null;throw e}finally{initialLoad=false}}
    suspend fun loadErp(){erp=api.call(session,site,"erp_snapshot") as? JSONObject}
    fun run(block:suspend ()->Unit){if(!online){message=tr("Connexion requise pour confirmer","Connection required for confirmation");return};if(busy||!session.permits(site))return;busy=true;message="";scope.launch{
        try{block()}catch(c:CancellationException){throw c}catch(_:Exception){message=tr("Opération non confirmée","Operation unconfirmed")}finally{busy=false}
    }}
    LaunchedEffect(session.token,site,tab,online){
        if(!online)return@LaunchedEffect
        do{if(!busy)try{load()}catch(c:CancellationException){throw c}catch(e:Exception){if(e is ZippleHttpException && e.status in listOf(401,403)||!canManage)snapshot=null;message=tr("Données non actualisées — connexion requise pour confirmer","Data not refreshed — connection required for confirmation")};if(tab=="orders"||session.role=="staff")delay(5000)}while(tab=="orders"||session.role=="staff")
    }
    val operationalRoles=snapshot?.optJSONArray("operation_roles")
    val canServe=canManage||(operationalRoles!=null&&(0 until operationalRoles.length()).any{operationalRoles.optString(it) in setOf("server","floor")})
    val canFloor=canManage||(operationalRoles!=null&&(0 until operationalRoles.length()).any{operationalRoles.optString(it)=="floor"})
    val canTable=canManage||(operationalRoles!=null&&(0 until operationalRoles.length()).any{operationalRoles.optString(it) in setOf("floor","server")})
    val canWrite=canManage&&!busy&&online&&session.permits(site)
    val canCash=canManage||(operationalRoles!=null&&(0 until operationalRoles.length()).any{operationalRoles.optString(it)=="cashier"})
    val canCashWrite=canCash&&snapshot?.optJSONObject("mode")!=null&&!busy&&online&&session.permits(site)
    val canOrderDraft=(canServe||canCash)&&snapshot?.optJSONObject("mode")!=null&&!busy&&session.permits(site)&&ZippleSyncSession.current===session&&draftReady&&!draftUncertain
    val canOrderWrite=canOrderDraft&&online&&snapshotVerified
    LaunchedEffect(draftScope,session.token,canServe,canCash,snapshot?.optJSONObject("mode")!=null){
        if(draftReady||!(canServe||canCash)||snapshot?.optJSONObject("mode")==null||!session.permits(site))return@LaunchedEffect
        try{val saved=draftVault.loadOrderDraft(draftScope)?.let{ZippleOrderDraftPolicy.decode(it,System.currentTimeMillis())};if(saved!=null){cart=saved.cart;channel=saved.channel;tableSession="";orderKey=saved.requestId;draftUncertain=saved.uncertain};draftReady=true}catch(_:Exception){message=tr("Brouillon sécurisé illisible — vérifiez avec le personnel","Secure draft unreadable — check with staff")}
    }
    val isSnack=snapshot?.optJSONObject("mode")?.optString("space")=="snack_bar"
    val knownMode=snapshot?.optJSONObject("mode")!=null
    var posts by remember(session.member,site,session.token){mutableStateOf<List<String>>(emptyList())}
    var assignedStation by remember(session.member,site,session.token){mutableStateOf(false)}
    var assignedCourier by remember(session.member,site,session.token){mutableStateOf(false)}
    LaunchedEffect(session.token,site,online,knownMode,isSnack){
        posts=emptyList();assignedStation=false;assignedCourier=false
        if(canManage||!online)return@LaunchedEffect
        while(true){
            try{
                val d=api.call(session,site,"station_snapshot") as? JSONObject
                val p=d?.optJSONArray("posts")
                posts=if(p==null)emptyList() else (0 until p.length()).map{p.optString(it)}.filter{it.isNotBlank()}
                assignedStation=posts.isNotEmpty()||d?.rows("items")?.isNotEmpty()==true||d?.rows("lines")?.isNotEmpty()==true
            }catch(c:CancellationException){throw c}catch(_:Exception){posts=emptyList();assignedStation=false}
            if(!isSnack)try{
                val d=api.call(session,site,"connection_snapshot",JSONObject().put("page","missions")) as? JSONObject
                assignedCourier=d?.optBoolean("restaurant")==true&&d.optBoolean("can_courier")
            }catch(c:CancellationException){throw c}catch(_:Exception){assignedCourier=false}
            delay(15000)
        }
    }
    // A focus is a presentation preference, never an authorization grant.
    val focusOptions=buildList<Pair<String,String>>{
        if(!canManage){
            if(canServe)add("service" to tr("Service","Service"))
            if(canCash)add("cash" to tr("Caisse","Checkout"))
            if(assignedStation)add("stations" to tr("Préparation","Preparation"))
            if(assignedCourier)add("missions" to tr("Livraison","Delivery"))
        }
    }
    var focus by remember(session.member,site,session.token){mutableStateOf("")}
    val activeFocus=focus.takeIf{value->focusOptions.any{it.first==value}}.orEmpty()
    LaunchedEffect(activeFocus,focus){if(focus!=activeFocus)focus=activeFocus}
    var dashboardContext by remember(session.member,site,session.token){mutableStateOf<ZippleDashboardContext?>(null)}
    val confirmedContext=dashboardContext.takeIf{experienceCandidate&&online&&tab=="home"}
    val specialist=confirmedContext?.roles.orEmpty().takeIf{!canManage&&!canServe&&!canCash&&!assignedStation&&!assignedCourier}.orEmpty()
    val specialistHeading=if(specialist.isNotEmpty())zippleSpecialistHeading(specialist.singleOrNull().orEmpty(),en) else null
    val title=when {
        activeFocus=="service"->tr("Espace service","Service workspace")
        activeFocus=="cash"->tr("Espace caisse","Cashier workspace")
        activeFocus=="stations"->tr("Espace préparation","Preparation workspace")
        activeFocus=="missions"->tr("Espace livreur","Courier workspace")
        session.role=="promoteur"->tr("Espace promoteur","Owner workspace")
        session.role=="manager"->tr("Espace responsable","Manager workspace")
        canServe&&canCash->tr("Service et caisse","Service and checkout")
        canServe->tr("Espace service","Service workspace")
        canCash->tr("Espace caisse","Cashier workspace")
        assignedStation&&assignedCourier->tr("Préparation et livraison","Preparation and delivery")
        assignedStation&&posts.toSet()==setOf("kitchen")->tr("Espace cuisine","Kitchen workspace")
        assignedStation&&posts.toSet()==setOf("bar")->tr("Espace bar","Bar workspace")
        assignedStation&&posts.toSet()==setOf("snack")->tr("Préparation Snack-Bar","Snack preparation")
        assignedStation->tr("Espace préparation","Preparation workspace")
        assignedCourier->tr("Espace livreur","Courier workspace")
        specialistHeading!=null->specialistHeading.first
        else->tr("Mon espace professionnel","My workspace")
    }
    // Presentation only: existing permission checks and endpoints remain authoritative.
    val preferences=remember(session.member,site,session.token){ZippleOwnPreferencesState()}
    LaunchedEffect(session.member,site,session.token,online){
        preferences.photo=null;preferences.ready=false;preferences.failed=false
        if(online){preferences.busy=true;try{preferences.photo=zippleOwnPreferences(api,session,site,"get");preferences.ready=true}
        catch(c:CancellationException){throw c}catch(_:Exception){preferences.failed=true}finally{preferences.busy=false}}
    }
    val drawerState=rememberDrawerState(DrawerValue.Closed)
    data class Destination(val id:String,val label:String,val action:()->Unit)
    val destinations=mutableListOf<Destination>()
    fun add(id:String,label:String,action:()->Unit={navigate(id)}){destinations.add(Destination(id,label,action))}
    add("home",tr("Accueil","Home"))
    if(canManage||canServe||canCash)add("orders",tr("Commandes","Orders"))
    if(canManage)add("stock",tr("Stock","Stock")){navigate("stock");run{loadErp()}}
    if(canManage)add("billing",tr("Abonnement","Subscription"))
    if(canTable)add("tables",tr("Tables","Tables")){navigate("tables");run{load()}}
    if(canCash)add("cash",tr("Caisse","Cash")){navigate("cash");run{load()}}
    if(canManage){add("erp_write",tr("Opérations stock","Stock operations"));add("crm",tr("Clients","Customers"))}
    if(canFloor)add("floor",if(isSnack)tr("Salle","Service area")else tr("Salles et réservations","Rooms and reservations"))
    if(canTable||canCash)add("table_bill",tr("Additions de table","Table bills"))
    if(canManage||assignedStation)add("stations",tr("Préparation","Preparation"))
    if(canCash)add("split",tr("Addition fractionnée","Split bill"))
    if(canManage){add("bulk3",tr("Gestion de l’activité","Business management"));add("credit",tr("Ardoises et recouvrement","Credit and collections"))}
    if(canServe)add("support",tr("Assistance commandes","Order assistance"))
    if(canManage){add("pilotage",tr("Performance service","Service performance"));add("documents",tr("Justificatifs","Documents"));add("offline_review",tr("Opérations en attente","Pending operations"))}
    add("attendance",tr("Pointage","Attendance"))
    for(page in portalPages.filter{!it.manager||canManage})add(page.id,if(en)page.en else page.fr){navigate(page.id)}
    if(!isSnack&&((knownMode&&canManage)||assignedCourier))add("missions",tr("Missions livraison","Delivery missions"))
    if(canManage)for(page in commercePages.filter{it.id!="delivery"||(knownMode&&!isSnack&&session.role=="promoteur")})add(page.id,if(en)page.en else page.fr){navigate(page.id)}
    val priority=when{
        activeFocus=="service"->listOf("home","orders","tables","support")
        activeFocus=="cash"->listOf("home","cash","table_bill","orders")
        activeFocus=="stations"->listOf("home","stations","attendance","notifications")
        activeFocus=="missions"->listOf("home","missions","attendance","notifications")
        session.role=="promoteur"->listOf("home","pilotage","orders","stock")
        session.role=="manager"->listOf("home","orders","team","pilotage")
        canServe&&canCash->listOf("home","orders","tables","cash")
        canServe->listOf("home","orders","tables","support")
        canCash->listOf("home","cash","table_bill","orders")
        assignedStation&&assignedCourier->listOf("home","stations","missions","attendance")
        assignedStation->listOf("home","stations","attendance","notifications")
        assignedCourier->listOf("home","missions","attendance","notifications")
        else->listOf("home","attendance","notifications","planning")
    }
    val projection=zippleNavigationProjection(destinations.map{it.id},priority)
    val primary=projection.primary.mapNotNull{key->destinations.firstOrNull{it.id==key.id}}
    val secondary=projection.secondary.mapNotNull{key->destinations.firstOrNull{it.id==key.id}}
    val allowedIds=projection.allowed.map{it.id}
    LaunchedEffect(route,projection.allowed){val safe=zippleSafeRoute(route,projection.allowed);if(safe!=route)navigate(safe.id)}
    LaunchedEffect(supportRequest){if(supportRequest>0&&"tickets" in allowedIds)navigate("tickets")}
    val effectiveRoute=zippleSafeRoute(route,projection.allowed)
    val currentRoute by rememberUpdatedState(effectiveRoute)
    val currentAllowed by rememberUpdatedState(projection.allowed)
    val entrance=remember(session.member,site,session.token,effectiveRoute){Animatable(0f)}
    val backMotion=remember(session.member,site,session.token,effectiveRoute){Animatable(0f)}
    LaunchedEffect(entrance){
        if(!ZIPPLE_NAV3_HOST&&android.animation.ValueAnimator.areAnimatorsEnabled())entrance.animateTo(1f,tween(180))
        else entrance.snapTo(1f)
    }
    PredictiveBackHandler(enabled=!ZIPPLE_NAV3_HOST&&zippleShouldHandleBack(route,drawerState.isOpen)){ events ->
        val start=currentRoute
        try {
            backMotion.snapTo(0f)
            events.collect { event -> backMotion.snapTo(zippleBackProgress(event.progress,android.animation.ValueAnimator.areAnimatorsEnabled())) }
            if(zippleCanCommitBack(start,currentRoute,currentAllowed,drawerState.isOpen)){
                if(start==ZippleRoute.ORDERS&&servicePage!="menu"){servicePage="menu";backMotion.snapTo(0f)}
                else navigate("home")
            }
            else backMotion.snapTo(0f)
        } catch(c:CancellationException){
            // Only the current route can recover visually; cancellation never changes navigation.
            scope.launch {
                if(start==currentRoute && android.animation.ValueAnimator.areAnimatorsEnabled())backMotion.animateTo(0f,tween(140))
                else backMotion.snapTo(0f)
            }
            throw c
        }
    }
    var catalogWindow by remember(session.token,session.member,site,category,menuSearch){mutableStateOf(12)}
    val scrolls=remember(session.member,site,session.token,projection.allowed){mutableMapOf<String,androidx.compose.foundation.ScrollState>()}
    ModalNavigationDrawer(drawerState=drawerState,gesturesEnabled=drawerState.isOpen,drawerContent={
        ModalDrawerSheet(windowInsets=WindowInsets(0,0,0,0)){
            key(session.member,site,session.token,projection.allowed,drawerState.currentValue){
                ServiceDirectory(secondary.mapNotNull{d->ZippleRoute.parse(d.id)?.let{it to d.label}},effectiveRoute,en,
                    open={key->
                        if(key in currentAllowed)secondary.firstOrNull{it.id==key.id}?.action?.invoke()
                        focusManager.clearFocus()
                        scope.launch{drawerState.close()}
                    }){
                if("profile" in allowedIds)NavigationDrawerItem(label={Text(tr("Mon profil","My profile"))},selected=tab=="profile",modifier=Modifier.testTag("zipple-drawer-profile"),onClick={navigate("profile");scope.launch{drawerState.close()}})
                accountControls()
                HorizontalDivider()
                }
            }
        }
    }){
        Scaffold(contentWindowInsets=WindowInsets(0,0,0,0),
            topBar={
            Column {
                Row(Modifier.fillMaxWidth().padding(horizontal=12.dp,vertical=4.dp),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){
                    TextButton(onClick={scope.launch{drawerState.open()}}){Text(tr("Menu","Menu"))}
                    TextButton(enabled=!busy,onClick={run{if(tab=="stock")loadErp() else load()}}){Text(tr("Actualiser","Refresh"))}
                }
                if(tab=="orders"&&tab in allowedIds&&snapshot?.optJSONObject("mode")!=null)
                    ServiceSwitch(servicePage,cart.values.sum(),en){focusManager.clearFocus();servicePage=it}
            }
            },
            bottomBar={
                ProfessionalBar(primary.mapNotNull{d->ZippleRoute.parse(d.id)?.let{it to d.label}},effectiveRoute,en){key->
                    if(key in currentAllowed){
                        if(key==ZippleRoute.ORDERS&&effectiveRoute==key)servicePage="menu"
                        primary.firstOrNull{it.id==key.id}?.action?.invoke()
                    }
                }
            },
            floatingActionButton={if(onHelp!=null)SmallFloatingActionButton(onClick=onHelp){Text(tr("Aide","Help"),modifier=Modifier.padding(horizontal=8.dp))}}
        ){insets->
            ZippleRouteHost(effectiveRoute,projection.allowed,drawerState.isOpen,{if(effectiveRoute==ZippleRoute.ORDERS&&servicePage!="menu")servicePage="menu" else navigate("home")}){renderRoute->
            val workspaceScroll=scrolls.getOrPut(if(renderRoute==ZippleRoute.ORDERS)"orders/$servicePage" else renderRoute.id){androidx.compose.foundation.ScrollState(0)}
            val routeLabel=destinations.firstOrNull{it.id==renderRoute.id}?.label?:tr("Accueil","Home")
            Column(Modifier.fillMaxSize().padding(insets).graphicsLayer { val frame=zippleMotionFrame(entrance.value,backMotion.value,!ZIPPLE_NAV3_HOST&&android.animation.ValueAnimator.areAnimatorsEnabled());alpha=frame.alpha;scaleX=frame.scale;scaleY=frame.scale;translationY=frame.offsetDp.dp.toPx() }.semantics { paneTitle=routeLabel }.verticalScroll(workspaceScroll).padding(horizontal=12.dp).padding(bottom=if(onHelp!=null)80.dp else 16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
    Surface(color=MaterialTheme.colorScheme.surface,modifier=Modifier.fillMaxWidth()){
        Column(Modifier.padding(vertical=4.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
            if(tab!="orders"){
            if(tab=="home")VenueCover(api,session,site,online,title,en)
            Text(if(isSnack)"Snack-Bar" else if(knownMode){if(snapshot?.optJSONObject("mode")?.optBoolean("bar_enabled")==true)"Restaurant-Bar" else "Restaurant"} else if(assignedCourier)"Restaurant" else if(confirmedContext?.space=="snack_bar")"Snack-Bar" else if(confirmedContext?.space=="restaurant")"Restaurant" else "ZIPPLE",style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.onSurface)
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){Text(if(tab=="home"){if(online)tr("Connecté","Connected")else tr("Hors connexion","Offline")}else routeLabel,style=if(tab=="home")MaterialTheme.typography.labelLarge else MaterialTheme.typography.headlineSmall,color=MaterialTheme.colorScheme.onSurface,modifier=Modifier.weight(1f));TextButton(onClick={navigate("profile")}){val photo=remember(preferences.photo){runCatching{zippleProfileImage(preferences.photo)}.getOrNull()};DisposableEffect(photo){onDispose{photo?.recycle()}};if(photo!=null)androidx.compose.foundation.Image(photo.asImageBitmap(),null,Modifier.size(32.dp).clip(androidx.compose.foundation.shape.CircleShape),contentScale=androidx.compose.ui.layout.ContentScale.Crop);Text(tr("Mon profil","My profile"))}}
            if(tab!="home")Text(if(online)tr("Connecté","Connected")else tr("Hors connexion","Offline"),style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurface)
            }
        }
    }
    if(tab=="home"&&focusOptions.size>1){
        Text(tr("Mon activité actuelle","My current assignment"),style=MaterialTheme.typography.labelLarge)
        FlowRow(horizontalArrangement=Arrangement.spacedBy(8.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
            (listOf("" to tr("Toutes mes affectations","All my assignments"))+focusOptions).forEach{(id,label)->
                FilterChip(selected=activeFocus==id,onClick={focus=id;navigate("home")},label={Text(label)})
            }
        }
    }

    when(zippleSafeRoute(renderRoute,projection.allowed).id){
        "home"->{
            val specialistFirst=experienceCandidate&&!canManage&&!canServe&&!canCash&&!assignedStation&&!assignedCourier
            if(snapshotVerified&&online&&canTable&&activeFocus in listOf("","service")&&snapshot?.optJSONArray("tables")!=null){
                val places=snapshot?.rows("tables").orEmpty().filter{it.optString("kind")=="table"}
                val open=places.count{!it.isNull("session_id")&&it.optString("session_id").isNotBlank()&&it.optString("session_id")!="null"}
                ServicePulse(tr("Tables ouvertes","Open tables"),open,places.size,tr("Sur ","Out of ")+places.size+tr(" tables"," tables"))
            }
            if(specialistFirst)ZippleSpecialistWorkspace(api,session,site,en,online){dashboardContext=it}
            Text(tr("Votre service","Your shift"),style=MaterialTheme.typography.headlineMedium)
            Text(when{
                activeFocus=="service"->tr("Retrouvez vos tables et les demandes des clients.","Find your tables and customer requests.")
                activeFocus=="cash"->tr("Retrouvez les encaissements et additions.","Find payments and bills.")
                activeFocus=="stations"->tr("Suivez les préparations de vos postes.","Follow your assigned stations.")
                activeFocus=="missions"->tr("Retrouvez vos missions attribuées.","Find your assigned deliveries.")
                session.role=="promoteur"&&((confirmedContext?.siteCount?:0)>1)->tr("Pilotez vos établissements autorisés.","Manage your authorized sites.")
                session.role=="promoteur"&&isSnack->tr("Pilotez les ventes et le stock de votre Snack-Bar.","Manage Snack-Bar sales and stock.")
                session.role=="manager"&&isSnack->tr("Organisez le comptoir et votre équipe.","Organize the counter and your team.")
                canManage->tr("Pilotez votre activité et votre équipe.","Manage your business and team.")
                canServe&&canCash->tr("Suivez le service et les encaissements.","Follow service and payments.")
                canServe&&isSnack->tr("Suivez le comptoir, les tables et les commandes.","Follow counter service, tables and orders.")
                canServe->tr("Retrouvez vos tables et les demandes des clients.","Find your tables and customer requests.")
                canCash->tr("Retrouvez les encaissements et additions.","Find payments and bills.")
                assignedStation&&assignedCourier->tr("Retrouvez vos préparations et livraisons attribuées.","Find your assigned preparations and deliveries.")
                assignedStation->tr("Suivez les préparations de vos postes.","Follow your assigned stations.")
                assignedCourier->tr("Retrouvez vos missions attribuées.","Find your assigned deliveries.")
                specialistHeading!=null->specialistHeading.second
                else->tr("Consultez vos informations et tâches attribuées.","Find your information and assigned tasks.")
            })
            val essentials=primary.filter{it.id!="home"&&it.id!="profile"}
            val quick=essentials.firstOrNull{it.id=="orders"&&activeFocus in listOf("","service")}?:essentials.firstOrNull()
            quick?.let{d->
                val sale=d.id=="orders"
                Button(onClick={if(sale)servicePage="menu";d.action()},modifier=Modifier.fillMaxWidth().heightIn(min=58.dp),
                    colors=if(sale)ButtonDefaults.buttonColors(containerColor=DiningInk.sale,contentColor=DiningInk.ink) else ButtonDefaults.buttonColors()){
                    Text(if(sale)tr("Nouvelle commande","New order") else d.label,style=MaterialTheme.typography.titleMedium)
                }
            }
            FlowRow(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(12.dp)){
                essentials.filter{it.id!=quick?.id}.forEach{d->
                    OutlinedButton(onClick=d.action,modifier=Modifier.heightIn(min=48.dp)){
                        ZippleDestinationIcon(d.id,false)
                        Spacer(Modifier.width(8.dp))
                        Text(d.label)
                    }
                }
            }
            if(experienceCandidate&&!specialistFirst)ZippleSpecialistWorkspace(api,session,site,en,online){dashboardContext=it}
        }
        "missions"->{if(!isSnack&&((knownMode&&canManage)||assignedCourier))key(session.member,site,tab){ZippleMissionWorkspace(api,session,site,en)}}
        "loyalty","delivery","connections"->{if(canManage)key(session.member,site,tab){ZippleCommerceWorkspace(api,session,site,en,tab)}}
        "profile"->{key(session.member,site,tab){
            ZippleProfilePhoto(api,session,site,en,preferences,online)
            ZipplePortalWorkspace(api,session,site,en,tab,onLanguage){next->if(next in allowedIds)navigate(next)}
            Text(tr("Préférences et assistance","Preferences and help"),style=MaterialTheme.typography.titleMedium)
            val context=androidx.compose.ui.platform.LocalContext.current
            OutlinedButton(onClick={try{context.startActivity(android.content.Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS))}catch(_:android.content.ActivityNotFoundException){message=tr("Ouvrez les paramètres d’accessibilité Android.","Open Android accessibility settings.")}}){Text(tr("Accessibilité de l’appareil","Device accessibility"))}
            OutlinedButton(onClick={navigate("tickets")}){Text(tr("FAQ et historique de mes demandes","FAQ and support history"))}
            OutlinedButton(onClick={navigate("notifications")}){Text(tr("Mes notifications","My notifications"))}
            ZipplePersonalHistory(api,session,site,en,online)
            if(onLogout!=null)TextButton(onClick=onLogout,modifier=Modifier.testTag("zipple-profile-sign-out")){Text(tr("Déconnexion","Sign out"))}
        }}
        "hr","tickets","notifications","team","planning","objectives","training","incidents","intelligence"->{key(session.member,site,tab){ZipplePortalWorkspace(api,session,site,en,tab,onLanguage){next->when(next){"station"->navigate("stations");"erp"->if(canManage)navigate("bulk3");"cash"->if(canCash)navigate("cash");"crm","billing"->if(canManage)navigate(next);else->if(portalPages.any{it.id==next&&(!it.manager||canManage)})navigate(next)}}}}
        "split"->{if(canCash)key(session.member,site){ZippleNativeSplitBill(api,session,site,en)}}
        "stations"->{key(session.member,site,session.token,session.role){ZippleNativeStations(api,session,site,en,if(snapshotVerified)snapshot?.optJSONObject("mode") else null)}}
        "floor"->{if(canFloor)key(session.member,site){ZippleNativeFloor(api,session,site,en,snapshot?.optJSONObject("mode")?.optString("space")=="restaurant",canFloor,canManage)}}
        "table_bill"->{if(canTable||canCash)key(session.member,site){ZippleNativeTableBill(api,session,site,en,canFloor||canCash,canCash)}}
        "offline_review"->{key(session.member,site){ZippleNativeOfflineReview(api,session,site,en)}}
        "attendance"->{key(session.member,site){ZippleAttendance(api,session,site,en)}}
        "support"->{key(session.member,site){ZippleNativeOrderSupport(api,session,site,en)}}
        "pilotage"->{key(session.member,site){ZippleNativeServicePerformance(api,session,site,en)}}
        "documents"->{key(session.member,site){ZippleNativeDocuments(api,session,site,en)}}
        "bulk3","credit"->{if(canManage)key(session.member,site,session.token,session.role,tab){
            var fiscal by remember{mutableStateOf(false)}
            if(tab=="bulk3"&&canPrepareDsf(session,site))DiningFilterRail(listOf("manage" to tr("Gestion","Management"),"dsf" to "DSF"),if(fiscal)"dsf" else "manage"){fiscal=it=="dsf"}
            if(fiscal)DsfPanel(session,site,en){action,body->api.call(session,site,action,body)}
            else ZippleNativeBulk3(api,session,site,en,if(tab=="credit")"credit" else "purchases")
        }}
        "erp_write","crm"->{key(session.member,site,tab){ZippleNativeErp(api,session,site,en,tab)}}
        "tables"->{
            val points=snapshot?.rows("tables").orEmpty()
            var selectedPoint by remember(session.member,site,session.token){mutableStateOf("")}
            val currentPoint=points.firstOrNull{it.optString("id")==selectedPoint}
            if(snapshot==null&&busy)DiningLoading(en)
            else if(snapshot!=null&&points.isEmpty())Text(tr("Aucun point de commande.","No order points."))
            if(points.isNotEmpty()){
                Text(tr("Choisir un point","Choose an order point"),style=MaterialTheme.typography.titleMedium)
                ServicePoints(points,currentPoint?.optString("id").orEmpty(),en){selectedPoint=it}
            }
            currentPoint?.let{x->
                val active=x.optString("session_id").takeIf{it.isNotBlank()&&it!="null"}
                Text(x.optString("label")+" · "+if(active!=null)tr("Session ouverte","Session open")else tr("Sans session","No session"),style=MaterialTheme.typography.titleLarge)
                OutlinedButton(enabled=canTable&&online&&!busy&&session.permits(site),onClick={run{
                    if(active==null)api.call(session,site,"table_open",JSONObject().put("table_id",x.optString("id")))
                    else api.call(session,site,"table_close",JSONObject().put("table_session_id",active))
                    load()
                }}){Text(if(active==null)tr("Ouvrir","Open")else tr("Fermer","Close"))}
                if(collaborationCandidate&&canTable&&active!=null&&x.optString("kind")=="table")key(session.member,site,session.token,active){
                    ZippleCollaborativeTableStaff(api,session,site,active,en,online&&!busy&&session.permits(site))
                }
                if(canManage&&active==null)OutlinedButton(enabled=canWrite,onClick={run{
                    val result=api.call(session,site,"table_rotate_qr",JSONObject().put("table_id",x.getString("id"))) as JSONObject
                    tableQr=result.getString("id") to requireNotNull(zippleTableLink(result.getString("qr")))
                    load()
                }}){Text(tr("Renouveler le QR : ","Rotate QR: ")+x.optString("label"))}
            }
            if(canManage){
                val snack=snapshot?.optJSONObject("mode")?.optString("space")=="snack_bar"
                if(snack)Row{Checkbox(checked=pickup,onCheckedChange={pickup=it},enabled=canWrite);Text(tr("Comptoir / retrait","Counter / pickup"))}
                OutlinedTextField(tableLabel,{tableLabel=it.take(80)},label={Text(tr("Nom de la table ou du point","Table or pickup label"))},enabled=canWrite,singleLine=true,keyboardOptions=KeyboardOptions(imeAction=ImeAction.Done),keyboardActions=KeyboardActions(onDone={focusManager.clearFocus()}),modifier=Modifier.testTag("zipple-order-point-label"))
                Button(modifier=Modifier.testTag("zipple-order-point-create"),enabled=canWrite&&snapshot?.optJSONObject("mode")!=null&&tableLabel.trim().isNotEmpty(),onClick={run{
                    val result=api.call(session,site,if(snack&&pickup)"pickup_create" else "table_create",JSONObject().put("label",tableLabel.trim())) as JSONObject
                    tableQr=result.getString("id") to requireNotNull(zippleTableLink(result.getString("qr")))
                    selectedPoint=result.getString("id");tableLabel="";load()
                }}){Text(tr("Créer un point de commande","Create order point"))}
                tableQr?.let{(id,link)->
                    if(snapshot?.rows("tables")?.any{it.optString("id")==id}==true){
                        Text(tr("Lien invité à conserver — code affiché une seule fois","Guest link — displayed once"))
                        Text(link)
                        ZippleOpaqueQr(link,tr("QR de commande","Order QR"),table=true)
                        key(link){ZippleQrActions(link,false,en,canWrite,table=true)}
                    }
                }
            }
        }
        "cash"->{
            var cashView by remember(session.member,site,session.token){mutableStateOf("payments")}
            val cashModes=listOf("payments" to tr("Règlements","Payments"))+
                (if(collaborationCandidate&&canCash)listOf("groups" to tr("Groupes","Groups")) else emptyList())+
                listOf("closing" to tr("Clôture","Closing"))
            val activeCash=if(cashModes.any{it.first==cashView})cashView else "payments"
            val cash=snapshot?.optJSONObject("cash_session")?.optString("id").orEmpty()
            if(cash.isNotBlank())DiningFilterRail(cashModes,activeCash){cashView=it}
            if(cash.isBlank()||activeCash=="groups"){
            if(collaborationCandidate&&canCash)key(session.member,site,session.token){ZippleCollaborativeCashHistory(api,session,site,en,online&&!busy&&session.permits(site))}
            if(collaborationCandidate&&canCash&&session.role in listOf("promoteur","manager"))key(session.member,site,session.token){ZippleCollaborativeReview(api,session,site,en,online&&!busy&&session.permits(site))}
            }
            if(cash.isBlank()){
                OutlinedTextField(opening,{opening=it.filter(Char::isDigit).take(10)},label={Text(tr("Fond initial FCFA","Opening cash XAF"))},keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number))
                Button(enabled=canCashWrite&&opening.toLongOrNull()?.let{it in 0..2147483647L}==true,onClick={run{api.call(session,site,"cash_open",JSONObject().put("opening_xaf",opening.toLong()));load()}}){Text(tr("Ouvrir la caisse","Open cash session"))}
            }else if(activeCash=="groups"){
                if(collaborationCandidate&&canCash)key(session.member,site,session.token){ZippleCollaborativeCash(api,session,site,snapshot?.rows("tables").orEmpty(),cash,en,canCashWrite){load()}}
            }else if(activeCash=="payments"){
                val payable=snapshot?.rows("orders").orEmpty().filter{it.optString("status")=="served"&&!it.optBoolean("settled",it.optBoolean("paid"))}
                DiningAmount(tr("Commandes à encaisser","Orders awaiting payment")+" · "+payable.size,if(payable.all{it.optString("total_xaf").toLongOrNull()!=null})payable.sumOf{it.optLong("total_xaf")} else null)
                Text(tr("Enregistrez uniquement un règlement reçu. Aucun débit ne sera effectué.","Record only a payment already received. No money will be debited."))
                OutlinedTextField(cashSearch,{cashSearch=it.take(100)},label={Text(tr("Rechercher une commande à encaisser","Search order to collect"))},modifier=Modifier.fillMaxWidth())
                val visible=payable.filter{it.optString("number").contains(cashSearch.trim(),ignoreCase=true)||it.optString("id").contains(cashSearch.trim(),ignoreCase=true)}
                if(visible.isEmpty())Text(tr("Aucune commande correspondante.","No matching order."))
                visible.forEach{o->
                    val oid=o.optString("id")
                    Text("#"+o.optString("number")+" · "+o.optLong("total_xaf")+" FCFA",style=MaterialTheme.typography.titleLarge)
                    val total=o.optString("total_xaf").toLongOrNull()
                    Button(enabled=canCashWrite&&snapshotVerified&&total!=null&&total>0&&oid.isNotBlank(),
                        onClick={collecting=oid}){Text(tr("Encaisser","Collect payment"))}
                }
                val selected=payable.singleOrNull{it.optString("id")==collecting}
                val due=selected?.optString("total_xaf")?.toLongOrNull()
                if(selected!=null&&due!=null&&due>0)key(session.token,site,cash,collecting,due){
                    SalePayment(session,site,cash,selected.getString("id"),selected.optString("number"),due,en,
                        canCashWrite&&snapshotVerified,{collecting=null},{block->run{block();load()}}){action,body->
                        checkNotNull(api.call(session,site,action,body))
                    }
                }
            }else{
                Text(tr("Clôturer la caisse","Close the register"),style=MaterialTheme.typography.headlineSmall)
                OutlinedTextField(counted,{counted=it.filter(Char::isDigit).take(10)},label={Text(tr("Espèces comptées","Counted cash"))},keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number))
                Button(enabled=canCashWrite&&counted.toLongOrNull()?.let{it in 0..2147483647L}==true,onClick={run{closeResult=api.call(session,site,"cash_close",JSONObject().put("cash_id",cash).put("counted_xaf",counted.toLong())) as? JSONObject;load()}}){Text(tr("Clôturer","Close cash session"))}
            }
            closeResult?.let{Text(tr("Écart de caisse","Cash variance")+" : "+it.optLong("variance_xaf")+" FCFA")}
        }
        "billing"->{
            Text(tr("Abonnement","Subscription"),style=MaterialTheme.typography.headlineMedium)
            if(session.role=="promoteur"){
                fun resetQuote(){quoteKey=UUID.randomUUID().toString();quoted=null}
                Text(tr("Offre et période","Plan and period"))
                DiningFilterRail(listOf("ACCESS" to "ACCESS","PREMIUM" to "PREMIUM"),plan,!busy){if(it!=plan){plan=it;resetQuote()}}
                DiningFilterRail(listOf("monthly" to tr("Mensuel","Monthly"),"annual" to tr("Annuel","Annual")),cadence,!busy){if(it!=cadence){cadence=it;resetQuote()}}
                DiningFilterRail(listOf("mtn_momo" to "MTN MoMo","orange_money" to "Orange Money"),provider,!busy){if(it!=provider){provider=it;resetQuote()}}
                Button(enabled=!busy&&online&&session.permits(site),onClick={run{
                    val quote=api.call(session,site,"quote",JSONObject().put("plan",plan).put("cadence",cadence).put("provider",provider).put("request_id",quoteKey)) as JSONObject
                    require(quote.optString("amount_xaf").toLongOrNull()?.let{it>=0}==true)
                    quoted=quote
                }}){Text(if(quoted==null)tr("Obtenir le montant","Get quote") else tr("Revoir le devis","Check quote"))}
                quoted?.let{
                    DiningAmount(tr("Montant du devis","Quote amount"),it.getLong("amount_xaf"))
                    Text(tr("Devis en attente. Aucun débit ni activation.","Pending quote. No charge or activation."))
                }
            }else Text(tr("Le promoteur gère les souscriptions.","The owner manages subscriptions."))

        }
        "stock"->{
            Text(tr("Matières disponibles","Available ingredients"))
            val ingredients=erp?.rows("ingredients").orEmpty()
            val known=ingredients.filter{it.optString("available_milli").toLongOrNull()!=null&&it.optString("reorder_milli").toLongOrNull()!=null}
            if(known.isNotEmpty())ServicePulse(tr("Seuil atteint","At threshold"),known.count{it.optLong("available_milli")<=it.optLong("reorder_milli")},known.size,
                known.size.toString()+tr(" matières évaluées"," ingredients checked"))
            OutlinedTextField(stockSearch,{stockSearch=it.take(160)},label={Text(tr("Rechercher une matière","Search ingredient"))},modifier=Modifier.fillMaxWidth())
            Row{Checkbox(checked=lowOnly,onCheckedChange={lowOnly=it});Text(tr("Uniquement les seuils atteints","Only reorder thresholds reached"))}
            val visible=ingredients.filter{i->(!lowOnly||i.optLong("available_milli")<=i.optLong("reorder_milli"))&&listOf("name","sku").any{i.optString(it).contains(stockSearch.trim(),ignoreCase=true)}}
            Text(visible.size.toString()+" / "+ingredients.size+" "+tr("matières reçues","received ingredients"));if(erp!=null&&visible.isEmpty())Text(tr("Aucune matière correspondante.","No matching ingredient."))
            visible.forEach{i->
                val qty=i.optLong("available_milli");Text(i.optString("name")+" · "+java.math.BigDecimal.valueOf(qty,3).stripTrailingZeros().toPlainString()+" "+i.optString("unit"))
                if(qty<=i.optLong("reorder_milli"))Text(tr("Seuil atteint","Reorder threshold reached"))
            }
            erp?.let{Text(tr("Ventes enregistrées","Recorded sales")+" : "+it.optLong("recorded_sales_xaf")+" FCFA");Text(tr("Encaissements enregistrés","Recorded collections")+" : "+it.optLong("recorded_receipts_xaf",it.optLong("recorded_sales_xaf"))+" FCFA");Text(tr("Charges enregistrées","Recorded expenses")+" : "+it.optLong("recorded_expenses_xaf")+" FCFA");if(it.isNull("recorded_cost_xaf"))Text(tr("Marge non déterminée sans coût des ventes.","Margin unavailable without cost of sales."))else{Text(tr("Coût des ventes enregistrées","Cost of recorded sales")+" : "+it.optLong("recorded_cost_xaf")+" FCFA");Text(tr("Marge brute enregistrée","Recorded gross margin")+" : "+(it.optLong("recorded_sales_xaf")-it.optLong("recorded_cost_xaf"))+" FCFA")}}
        }
        else->{
            val current=snapshot
            if(current==null&&initialLoad&&online&&message.isBlank()){if(android.animation.ValueAnimator.areAnimatorsEnabled())DiningLoading(en) else Text(tr("Chargement","Loading"))}
            else if(current==null){Text(tr("Droits métier non confirmés. Consultez Abonnement.","Business rights unconfirmed. See Subscription."))}
            else if(current.isNull("mode")){Text(tr("Configurer l'établissement sur le Web.","Configure the site on Web."))}
            else{
                if(message.isNotBlank())Text(message,Modifier.semantics{liveRegion=LiveRegionMode.Polite})
                if(servicePage=="tickets"&&!online)Text(tr("Hors connexion · tickets non actualisés","Offline · tickets may be outdated"))
                val items=remember(current){current.rows("items").filter{it.optBoolean("active")&&it.optInt("available_qty")>0}}
                val selected=remember(items,cart){items.filter{(cart[it.optString("id")]?:0)>0}}
                val stocks=remember(items){items.associate{it.optString("id") to it.optInt("available_qty")}}
                val unavailable=remember(stocks,cart){cart.keys.filter{id->id !in stocks||(cart[id]?:0)>stocks.getValue(id)}}
                val estimate=if(unavailable.isEmpty()&&selected.all{it.optString("price_xaf").toLongOrNull()!=null})selected.sumOf{it.optLong("price_xaf")*(cart[it.optString("id")]?:0)} else null
                if(servicePage!="tickets"){
                Text(if(servicePage=="cart")tr("Mon panier","My basket") else tr("Nouvelle commande","New order"),style=MaterialTheme.typography.titleMedium)
                if(!online)Text(tr("Panier local : prix et stock à vérifier à la reconnexion.","Local basket: prices and stock must be checked on reconnect."))
                if(draftUncertain){Text(tr("Commande précédente à vérifier avec le personnel. Aucun renvoi automatique.","Previous order requires staff verification. No automatic resend."));OutlinedButton(enabled=online&&!busy&&session.permits(site),onClick={try{draftVault.clearOrderDraft(draftScope);cart=emptyMap();orderKey=UUID.randomUUID().toString();tableSession="";draftUncertain=false}catch(_:Exception){message=tr("Brouillon non effacé","Draft not cleared")}}){Text(tr("Après vérification, abandonner le brouillon","After verification, discard draft"))}}
                DiningFilterRail(listOf("counter" to tr("Comptoir","Counter"),"takeaway" to tr("À emporter","Takeaway"),"table" to tr("À table","Table")),channel,canOrderDraft){c->persistCart(cart,c);tableSession=""}
                if(channel=="table")current.rows("tables").filter{!it.isNull("session_id")&&it.optString("kind")!="pickup"}.forEach{x->val ts=x.optString("session_id");OutlinedButton(enabled=canOrderWrite,onClick={tableSession=ts;orderKey=UUID.randomUUID().toString()}){Text((if(tableSession==ts)"✓ " else "")+x.optString("label"))}}
                if(servicePage=="menu"){
                val categories=remember(items){items.map{it.optString("category")}.filter{it.isNotBlank()&&it!="null"}.distinct()}
                val activeCategory=category.takeIf{it in categories}.orEmpty()
                if(categories.size>1)DiningFilterRail(listOf("" to tr("Tout","All"))+categories.map{it to it},activeCategory){category=it}
                OutlinedTextField(menuSearch,{menuSearch=it.take(160)},label={Text(tr("Rechercher un produit","Search product"))},modifier=Modifier.fillMaxWidth())
                val library=rememberDiningLibrary()
                val searchIndex=remember(items){menuIndex(items)}
                val visibleItems=remember(searchIndex,menuSearch,activeCategory){
                    menuMatches(searchIndex,menuSearch,if(categories.size<2)"" else activeCategory)
                }
                if(visibleItems.isEmpty()){
                    Text(tr("Aucun produit correspondant.","No matching product."))
                    if(menuSearch.isNotEmpty()||activeCategory.isNotEmpty())TextButton(onClick={menuSearch="";category=""}){
                        Text(tr("Voir toute la carte","Show full menu"))
                    }
                }
                visibleItems.take(catalogWindow).forEach{i->
                    val id=i.optString("id")
                    key(id){
                        val itemName=i.optString("name")
                        remember(library,itemName){library?.model(itemName)}?.let{model->DiningPreview(itemName,model,en)}
                        DiningQuantity(i.optString("name"),i.optString("price_xaf").toLongOrNull(),cart[id]?:0,
                            minOf(1000,i.optInt("available_qty")),canOrderDraft,en){next->persistCart(cart+(id to next))}
                    }
                }
                if(visibleItems.size>catalogWindow)OutlinedButton(onClick={catalogWindow+=12},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){
                    Text(tr("Voir la suite","Show more")+" · "+catalogWindow+" / "+visibleItems.size)
                }
                if(cart.isNotEmpty())Button(onClick={servicePage="cart"},modifier=Modifier.fillMaxWidth().heightIn(min=56.dp),
                    colors=ButtonDefaults.buttonColors(containerColor=DiningInk.sale,contentColor=DiningInk.ink)){
                    Text(tr("Voir le panier","Review basket")+(estimate?.let{" · $it FCFA"}?:""))
                }
                }else{
                DiningAmount(tr("Total indicatif","Estimated total"),estimate)
                BasketScenes(selected.map{it.optString("name") to (cart[it.optString("id")]?:0)},en)
                if(cart.isEmpty())Text(tr("Votre panier est vide.","Your basket is empty."))
                selected.forEach{i->
                    val id=i.optString("id")
                    key(id){DiningQuantity(i.optString("name"),i.optString("price_xaf").toLongOrNull(),cart[id]?:0,
                        minOf(1000,i.optInt("available_qty")),canOrderDraft,en){next->persistCart(cart+(id to next))}}
                }
                OutlinedButton(onClick={servicePage="menu"}){Text(tr("Retour à la carte","Back to menu"))}

                unavailable.forEach{id->Text(tr("Un article du brouillon est indisponible ou sa quantité a changé.","A draft item is unavailable or its quantity has changed."));OutlinedButton(enabled=canOrderDraft,onClick={persistCart(cart-id)}){Text(tr("Retirer l’article indisponible","Remove unavailable item"))}}
                if(cart.isNotEmpty()){OutlinedButton(enabled=canOrderDraft,onClick={persistCart(emptyMap())}){Text(tr("Vider le panier","Clear cart"))}}

                Button(enabled=canOrderWrite&&selected.isNotEmpty()&&cart.keys.all{id->items.any{it.optString("id")==id&&(cart[id]?:0)<=it.optInt("available_qty")}}&&(channel!="table"||tableSession.isNotBlank()),onClick={run{
                    require(ZippleSyncSession.current===session&&session.permits(site));draftVault.saveOrderDraft(draftScope,ZippleOrderDraftPolicy.encode(ZippleOrderDraft(cart,channel,orderKey,System.currentTimeMillis(),true)));draftUncertain=true
                    val lines=JSONArray();selected.forEach{val id=it.optString("id");lines.put(JSONObject().put("item_id",id).put("qty",cart[id]))}
                    val result=api.call(session,site,"order_create",JSONObject().put("channel",channel).put("table_session_id",if(channel=="table")tableSession else JSONObject.NULL).put("request_id",orderKey).put("lines",lines)) as? JSONObject?:error("Missing receipt")
                    require(result.optString("id").isNotBlank()&&result.has("total_xaf")){"INVALID_ORDER_RECEIPT"}
                    message=tr("Commande confirmée","Order confirmed")+" : "+result.getLong("total_xaf")+" FCFA"
                    draftVault.clearOrderDraft(draftScope);draftUncertain=false;cart=emptyMap();servicePage="tickets";orderKey=UUID.randomUUID().toString();load()
                }}){Text(tr("Envoyer en préparation","Send to preparation"))}
                }
                }else{
                Text(tr("Tickets et préparation","Tickets and preparation"),style=MaterialTheme.typography.titleMedium)
                OutlinedTextField(orderSearch,{orderSearch=it.take(100)},label={Text(tr("Rechercher un ticket","Search ticket"))},modifier=Modifier.fillMaxWidth())
                val matchingOrders=current.rows("orders").filter{o->listOf("number","id","status").any{o.optString(it).contains(orderSearch.trim(),ignoreCase=true)}}
                if(matchingOrders.isEmpty())Text(tr("Aucun ticket correspondant.","No matching ticket."))
                matchingOrders.forEach{o->
                    Text("#"+o.optString("number")+" · "+o.optString("status")+" · "+o.optLong("total_xaf")+" FCFA")
                    ZippleServerClock(o,current.optString("server_now"),en)
                    if(o.optString("channel")=="table")Text(tr("Table : ","Table: ")+(current.rows("tables").find{it.optString("session_id")==o.optString("table_session_id")}?.optString("label")?:"—"))
                    o.rows("lines").forEach{l->
                        val state=l.optString("state");val next=mapOf("received" to "preparing","preparing" to "ready","ready" to "served")[state]
                        LineProgress(l.optString("name")+" × "+l.optInt("qty")+" · "+l.optString("substation_label").takeUnless{it.isBlank()||it=="null"}.orEmpty().ifBlank{l.optString("post")},state,en)
                        if(next!=null&&o.optString("status")!="cancelled"&&(canManage||(canServe&&next=="served")))OutlinedButton(enabled=online&&!busy&&session.permits(site),onClick={run{
                            api.call(session,site,"line_advance",JSONObject().put("order_id",o.optString("id")).put("item_id",l.optString("item_id")).put("next",next));load()
                        }}){Text(if(current.optJSONObject("mode")?.optString("space")=="snack_bar"&&o.optString("channel")=="table"&&next=="served")tr("Remettre au client","Hand to customer")else tr("Étape suivante","Next step"))}
                    }
                    HorizontalDivider()
                }
                }
            }
        }
    }
    if(tab!="orders"&&message.isNotBlank())Text(message)
            }
            }
        }
    }
}
