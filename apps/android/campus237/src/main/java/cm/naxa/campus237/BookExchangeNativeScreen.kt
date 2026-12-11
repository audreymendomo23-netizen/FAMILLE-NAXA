package cm.naxa.campus237

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import cm.naxa.duo.offline.NativeWorkspaceSession
import kotlinx.coroutines.*
import org.json.JSONArray
import org.json.JSONObject

private fun JSONObject.rows(key:String):List<JSONObject> {
    val a=optJSONArray(key)?:return emptyList()
    require(a.length()<=5000)
    return (0 until a.length()).mapNotNull{a.optJSONObject(it)}
}
private fun JSONObject.args(vararg values:Pair<String,Any?>):JSONObject=apply{values.forEach{(k,v)->put(k,v?:JSONObject.NULL)}}
@Composable
fun BookExchangeNativeScreen(host:BookExchangeNativeHost?,onBack:()->Unit){
    val context=LocalContext.current
    val vault=remember{BookDraftVault(context)}
    var fr by remember{mutableStateOf(true)}
    fun t(a:String,b:String)=bookText(fr,a,b)
    val session=if(host!=null)host.session.collectAsState().value else null
    var now by remember{mutableLongStateOf(System.currentTimeMillis())}
    LaunchedEffect(Unit){while(true){now=System.currentTimeMillis();delay(1000)}}
    val live=session?.takeIf{it.scope.appId=="campus237"&&it.permissions.any{p->p=="campus.books.access"||p=="campus.books.moderate"}&&it.expiresAt>now}
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
        Text("CAMPUS237 BOOK EXCHANGE",style=MaterialTheme.typography.headlineMedium)
        TextButton(onClick={fr=!fr}){Text(if(fr)"English" else "Français")}
        OutlinedButton(onClick=onBack){Text(t("Retour","Back"))}
        Text(t("ACCESS gratuit • Aucun encaissement par CAMPUS237","Free ACCESS • No funds collected by CAMPUS237"))
        if(live==null||host==null){Text(t("Session vérifiée indisponible. Aucun échange possible.","Verified session unavailable. No exchange possible."));return@Column}
        key(live.scope,live.expiresAt,live.permissions){
            var moderate by remember{mutableStateOf("campus.books.access" !in live.permissions)}
            if("campus.books.access" in live.permissions&&"campus.books.moderate" in live.permissions)TextButton(onClick={moderate=!moderate}){Text(if(moderate)t("Espace parent","Parent workspace") else t("Espace direction","School administration"))}
            if(moderate)BookNativeModeration(host,live,fr) else BookNativeContent(host,live,vault,fr)
        }
    }
}
@Composable
private fun BookNativeContent(host:BookExchangeNativeHost,session:NativeWorkspaceSession,vault:BookDraftVault,fr:Boolean){
    val scope=session.scope
    val coroutine=rememberCoroutineScope()
    fun t(a:String,b:String)=if(fr)a else b
    var catalogue by remember{mutableStateOf<JSONObject?>(null)}
    var mine by remember{mutableStateOf<JSONObject?>(null)}
    var historyCursors by remember{mutableStateOf<Map<String,JSONObject>>(emptyMap())}
    var results by remember{mutableStateOf(emptyList<JSONObject>())}
    var nextCursor by remember{mutableStateOf<JSONObject?>(null)}
    var searchArgs by remember{mutableStateOf<JSONObject?>(null)}
    var alerts by remember{mutableStateOf(emptyList<JSONObject>())}
    var mode by remember{mutableStateOf("barter")}
    var price by remember{mutableStateOf("")}
    var items by remember{mutableStateOf(setOf<String>())}
    var wanted by remember{mutableStateOf(setOf<String>())}
    var details by remember{mutableStateOf<Map<String,BookItemCondition>>(emptyMap())}
    var filterMode by remember{mutableStateOf("")};var filterGrade by remember{mutableStateOf("")};var filterSubject by remember{mutableStateOf("")};var filterEdition by remember{mutableStateOf("")};var filterCondition by remember{mutableStateOf("")};var maxPrice by remember{mutableStateOf("")}
    var network by remember{mutableStateOf(false)}
    var own by remember{mutableStateOf("")}
    var allowPartial by remember{mutableStateOf(false)}
    var ownSelection by remember{mutableStateOf(setOf<String>())}
    var compensation by remember{mutableStateOf("")}
    var payer by remember{mutableStateOf("proposer")}
    var selectedYear by remember{mutableStateOf("")}
    var busy by remember{mutableStateOf(false)}
    var status by remember{mutableStateOf("")}
    var online by remember{mutableStateOf(false)}
    var serverExpiry by remember{mutableLongStateOf(session.expiresAt)}
    LaunchedEffect(serverExpiry){delay((serverExpiry-System.currentTimeMillis()).coerceAtLeast(0));catalogue=null;mine=null;historyCursors=emptyMap();results=emptyList();nextCursor=null;searchArgs=null;alerts=emptyList();online=false;items=emptySet();details=emptyMap();wanted=emptySet();own="";ownSelection=emptySet();status=t("Session expirée. Actualisez.","Session expired. Refresh.") }
    fun live()=host.session.value?.let{it.scope==scope&&it.expiresAt==session.expiresAt&&it.expiresAt>System.currentTimeMillis()&&"campus.books.access" in it.permissions}==true
    suspend fun call(action:String,args:JSONObject=JSONObject()):JSONObject{
        check(live());val r=host.bookRequest(scope,action,args)?:error("UNAVAILABLE")
        check(live()&&r.optString("status") in setOf("available","committed"))
        val expiry=r.optLong("sessionExpiresAt",0)
        check(expiry>System.currentTimeMillis());serverExpiry=minOf(session.expiresAt,expiry);return r
    }
    suspend fun reload(){
        catalogue=call("catalogue",JSONObject().apply{if(selectedYear.isNotBlank())put("yearId",selectedYear)})
        selectedYear=catalogue?.optString("yearId").orEmpty()
        val history=JSONObject();val cursors=mutableMapOf<String,JSONObject>();for(section in listOf("offers","exchanges","watches")){val p=call("mine",bookArgs("section" to section,"pageSize" to 50));history.put(section,p.getJSONArray(section));p.optJSONObject("nextCursor")?.let{cursors[section]=it}};mine=history;historyCursors=cursors;alerts=call("alerts").rows("alerts");online=true
    }
    fun run(block:suspend ()->Unit){
        if(busy)return
        busy=true;status=""
        coroutine.launch{try{block();status=t("Opération enregistrée","Operation recorded")}catch(e:CancellationException){throw e}catch(_:Exception){online=false;catalogue=null;mine=null;historyCursors=emptyMap();results=emptyList();nextCursor=null;searchArgs=null;alerts=emptyList();status=t("Non confirmé. Brouillon uniquement.","Not confirmed. Draft only.")}finally{busy=false}}
    }
    fun draft()=JSONObject().args("yearId" to selectedYear,"mode" to mode,"price" to price,"items" to JSONArray(items.sorted().map{(details[it]?:BookItemCondition()).json(it)}),"allowPartial" to (mode=="barter"&&allowPartial),"wanted" to JSONArray(wanted.toList()),"network" to network)
    LaunchedEffect(Unit){
        withContext(Dispatchers.IO){vault.load(scope)}?.let{d->
            selectedYear=d.optString("yearId").takeIf(BookNativePolicy::reference).orEmpty()
            mode=d.optString("mode").takeIf{it in BookNativePolicy.modes}?:"barter"
            price=d.optString("price").take(16);allowPartial=d.optBoolean("allowPartial")
            fun refs(k:String):Set<String>{val a=d.optJSONArray(k)?:return emptySet();return (0 until minOf(a.length(),40)).map{a.optString(it)}.filter(BookNativePolicy::reference).toSet()}
            val saved=bookRows(d,"items");items=if(saved.isEmpty())refs("items") else saved.map{it.optString("catalogueId")}.filter(BookNativePolicy::reference).toSet();details=runCatching{saved.associate{it.optString("catalogueId") to BookItemCondition.from(it)}}.getOrDefault(emptyMap());wanted=refs("wanted");network=d.optBoolean("network")
        }
        try{reload()}catch(e:CancellationException){throw e}catch(_:Exception){online=false;catalogue=null;mine=null}
    }
    Button(enabled=!busy,onClick={run{reload()}}){Text(t("Actualiser / reconnecter","Refresh / reconnect"))}
    Text(if(online)t("Session connectée","Connected session") else t("Hors connexion : aucun envoi automatique","Offline: no automatic submission"))
    Text(t("Brouillon de mon offre","My offer draft"),style=MaterialTheme.typography.titleLarge)
    for(m in BookNativePolicy.modes){FilterChip(selected=mode==m,onClick={mode=m;if(m in setOf("sale","donation"))wanted=emptySet()},label={Text(when(m){"sale"->t("Vente","Sale");"donation"->t("Don","Donation");"compensation"->t("Compensation","Adjustment");else->t("Échange","Swap")})})}
    if(mode=="barter")Row{Checkbox(checked=allowPartial,onCheckedChange={allowPartial=it});Text(t("Accepter les propositions de troc partiel","Allow partial swaps"))}
    if(mode=="sale")OutlinedTextField(value=price,onValueChange={price=it.take(16)},label={Text("FCFA")})
    BookNativeChoice(t("Année scolaire","School year"),selectedYear,catalogue?.rows("years").orEmpty().map{it.optString("id") to it.optString("label")},!busy&&online){v->if(v!=selectedYear)run{selectedYear=v;items=emptySet();details=emptyMap();wanted=emptySet();own="";ownSelection=emptySet();results=emptyList();nextCursor=null;searchArgs=null;filterGrade="";filterSubject="";filterEdition="";reload()}}
    val available=catalogue?.rows("books").orEmpty()
    for(b in available){val id=b.optString("id");if(!BookNativePolicy.reference(id))continue
        Text(listOf(b.optString("title"),b.optString("edition"),b.optString("author"),b.optString("publisher")).filter{it.isNotBlank()&&it!="null"}.joinToString(" — "))
        Row{Checkbox(modifier=Modifier.testTag("book-offer-"+id),checked=id in items,onCheckedChange={items=if(it)items+id else items-id;details=if(it)details+(id to BookItemCondition()) else details-id});Text(t("Proposer","Offer"))}
        if(id in items){val d=details[id]?:BookItemCondition();BookNativeChoice(t("État du manuel","Book condition"),d.condition,BookNativePolicy.conditions.map{it to bookConditionLabel(it,fr)},!busy){v->details=details+(id to d.copy(condition=v,missingPages=d.missingPages&&v=="damaged"))};Row{Checkbox(modifier=Modifier.testTag("book-annotated-"+id),checked=d.annotated,onCheckedChange={details=details+(id to d.copy(annotated=it))});Text(t("Annotations","Annotations"))};Row{Checkbox(modifier=Modifier.testTag("book-missing-"+id),checked=d.missingPages,enabled=d.condition=="damaged",onCheckedChange={details=details+(id to d.copy(missingPages=it))});Text(t("Pages manquantes","Missing pages"))}}
        if(mode in setOf("barter","compensation"))Row{Checkbox(checked=id in wanted,onCheckedChange={wanted=if(it)wanted+id else wanted-id});Text(t("Rechercher","Want"))}
    }
    if(!online)Text(t("Références du brouillon : ","Draft references: ")+items.size+" / "+wanted.size)
    Row{Checkbox(checked=network,onCheckedChange={network=it},enabled=catalogue?.optBoolean("networkAvailable")==true);Text(t("Réseau autorisé","Authorized network"))}
    Button(enabled=!busy&&live(),onClick={run{val d=draft();withContext(Dispatchers.IO){vault.save(scope,d)}}}){Text(t("Enregistrer le brouillon local","Save local draft"))}
    OutlinedButton(enabled=!busy,onClick={run{withContext(Dispatchers.IO){vault.clear(scope)};items=emptySet();details=emptyMap();wanted=emptySet();price=""}}){Text(t("Effacer le brouillon","Delete draft"))}
    val amount=if(mode=="sale")price.toLongOrNull()?:-1 else 0L
    val approved=available.map{it.optString("id")}.toSet()
    Button(enabled=online&&!busy&&BookNativePolicy.canDraft(mode,amount,items.toList(),wanted.toList())&&approved.containsAll(items+wanted)&&BookNativePolicy.reference(selectedYear),onClick={run{
        val lot=JSONArray(items.sorted().map{(details[it]?:BookItemCondition()).json(it)})
        call("publish",JSONObject().args("offer" to JSONObject().args("id" to BookNativePolicy.newId(),"yearId" to selectedYear,"mode" to mode,"priceXaf" to amount,"visibility" to if(network)"network" else "school","items" to lot,"wanted" to JSONArray(wanted.toList()),"allowPartial" to (mode=="barter"&&allowPartial))))
        withContext(Dispatchers.IO){vault.clear(scope)};items=emptySet();details=emptyMap();wanted=emptySet();reload()
    }}){Text(t("Publier en ligne","Publish online"))}
    if(online){
        Text(t("Mes offres et échanges","My offers and exchanges"),style=MaterialTheme.typography.titleLarge)
        for(o in mine?.rows("offers").orEmpty()){val id=o.optString("id");Text(bookLabel(o.optString("mode"),fr)+" — "+bookLabel(o.optString("state"),fr));if(o.optString("state")=="published"&&o.optString("mode") in setOf("barter","compensation"))FilterChip(selected=own==id,onClick={own=if(own==id)"" else id;ownSelection=emptySet()},label={Text(t("Choisir mon lot","Select my lot"))});key(id){BookNativePhotos(o,true,busy,::call,::run,fr);if(o.optString("state")=="suspended")BookNativeAppeal(o,busy,::call,::run,fr){reload()}};if(o.optString("state")=="published")OutlinedButton(enabled=!busy,onClick={run{call("withdraw",bookArgs("offerId" to id,"expectedVersion" to o.optInt("version")));reload()}}){Text(t("Retirer","Withdraw"))}}
        val ownLot=mine?.rows("offers")?.find{it.optString("id")==own}
        if(ownLot?.optBoolean("allowPartial")==true)for(i in ownLot.rows("items")){val ref=i.optString("catalogueId");Row{Checkbox(checked=ref in ownSelection,onCheckedChange={ownSelection=if(it)ownSelection+ref else ownSelection-ref});Text(i.optString("title"))}}
        fun resetSearch(){results=emptyList();nextCursor=null;searchArgs=null}
        BookNativeChoice(t("Mode","Mode"),filterMode,listOf("" to t("Tous","All"))+BookNativePolicy.modes.map{it to bookLabel(it,fr)},!busy){filterMode=it;resetSearch()}
        for((field,label) in listOf("grade" to t("Classe","Grade"),"subject" to t("Matière","Subject"),"edition" to t("Édition","Edition"))){val current=when(field){"grade"->filterGrade;"subject"->filterSubject;else->filterEdition};BookNativeChoice(label,current,listOf("" to t("Toutes","All"))+available.map{it.optString(field)}.filter{it.isNotBlank()}.distinct().sorted().map{it to it},!busy,"filter-"+field){v->when(field){"grade"->filterGrade=v;"subject"->filterSubject=v;else->filterEdition=v};resetSearch()}}
        BookNativeChoice(t("État","Condition"),filterCondition,listOf("" to t("Tous","All"))+BookNativePolicy.conditions.map{it to bookConditionLabel(it,fr)},!busy){filterCondition=it;resetSearch()}
        OutlinedTextField(value=maxPrice,onValueChange={maxPrice=it.filter(Char::isDigit).take(15);resetSearch()},label={Text(t("Prix maximal FCFA","Maximum price XAF"))})
        Button(enabled=!busy&&(maxPrice.isEmpty()||maxPrice.toLongOrNull()!=null),onClick={run{
            val query=JSONObject().args("yearId" to selectedYear,"network" to network,"pageSize" to 20).apply{if(own.isNotBlank()&&ownSelection.isEmpty())put("ownOfferId",own);for((k,v) in listOf("mode" to filterMode,"grade" to filterGrade,"subject" to filterSubject,"edition" to filterEdition,"condition" to filterCondition))if(v.isNotBlank())put(k,v);maxPrice.toLongOrNull()?.let{put("maxPriceXaf",it)}}
            val page=call("browse",query);results=page.rows("offers");nextCursor=page.optJSONObject("nextCursor");searchArgs=query
        }}){Text(t("Rechercher","Search"))}
        if(nextCursor!=null&&searchArgs!=null)OutlinedButton(enabled=!busy,onClick={run{
            val page=call("browse",JSONObject(searchArgs!!.toString()).put("cursor",nextCursor))
            results=(results+page.rows("offers")).distinctBy{it.optString("schoolId")+":"+it.optString("id")};nextCursor=page.optJSONObject("nextCursor")
        }}){Text(t("Afficher plus","Show more"))}
        Button(enabled=!busy&&wanted.isNotEmpty(),onClick={run{call("subscribe",JSONObject().args("watch" to JSONObject().args("id" to BookNativePolicy.newId(),"yearId" to selectedYear,"wanted" to JSONArray(wanted.toList()),"modes" to JSONArray(if(filterMode.isBlank())BookNativePolicy.modes.toList() else listOf(filterMode)),"network" to network,"maxPriceXaf" to maxPrice.toLongOrNull())));reload()}}){Text(t("Créer une alerte","Create alert"))}
        OutlinedTextField(value=compensation,onValueChange={compensation=it.take(16)},label={Text(t("Compensation FCFA","Adjustment XAF"))})
        FilterChip(selected=payer=="proposer",onClick={payer=if(payer=="proposer")"recipient" else "proposer"},label={Text(if(payer=="proposer")t("Je verse","I pay") else t("L'autre parent verse","Other parent pays"))})
        for(o in results){val m=o.optString("mode");Text(o.rows("items").joinToString{it.optString("title")+" "+it.optString("edition")+" — "+bookConditionLabel(it.optString("condition"),fr)+(if(it.optBoolean("annotated"))t(" / Annoté"," / Annotated") else "")+(if(it.optBoolean("missingPages"))t(" / Pages manquantes"," / Missing pages") else "")});Text(bookLabel(m,fr)+" • "+o.optLong("priceXaf")+" FCFA")
            key(o.optString("schoolId"),o.optString("id")){BookNativePhotos(o,false,busy,::call,::run,fr);if(o.optString("schoolId")==scope.siteId)BookNativeListingReport(o,busy,::call,::run,fr)}
            Button(enabled=!busy&&(m in setOf("sale","donation")||own.isNotBlank())&&(m!="compensation"||(compensation.toLongOrNull()?:0)>0),onClick={run{
                val p=JSONObject().args("exchangeId" to BookNativePolicy.newId(),"otherOfferId" to o.optString("id"),"targetSchoolId" to o.optString("schoolId"))
                if(m in setOf("barter","compensation"))p.put("ownOfferId",own);if(m=="compensation"){p.put("compensationXaf",compensation.toLong());p.put("payer",payer)}
                call("propose",p);results=emptyList();nextCursor=null;searchArgs=null;reload()
            }}){Text(t("Proposer","Propose"))}
            if(o.optBoolean("allowPartial")&&ownLot?.optBoolean("allowPartial")==true ){
                var selected by remember(o.optString("schoolId"),o.optString("id"),own){mutableStateOf(setOf<String>())}
                for(i in o.rows("items")){val ref=i.optString("catalogueId");Row{Checkbox(checked=ref in selected,onCheckedChange={selected=if(it)selected+ref else selected-ref});Text(i.optString("title"))}}
                OutlinedButton(enabled=!busy&&ownSelection.isNotEmpty()&&selected.isNotEmpty(),onClick={run{
                    call("propose",bookArgs("exchangeId" to BookNativePolicy.newId(),"ownOfferId" to own,"otherOfferId" to o.optString("id"),"targetSchoolId" to o.optString("schoolId"),"partial" to bookArgs("own" to JSONArray(ownSelection.sorted()),"other" to JSONArray(selected.sorted()))));results=emptyList();reload()
                }}){Text(t("Proposer un troc partiel","Propose partial swap"))}
            }
        }
        for(x in mine?.rows("exchanges").orEmpty()){
            val a=x.optJSONObject("agreement")?:continue;val state=x.optString("state");val sum=a.optLong("amountXaf")
            Text(bookLabel(a.optString("mode"),fr)+" — "+bookLabel(state,fr)+" • "+sum+" FCFA")
            val partial=x.optJSONObject("partial");val selectedBooks=x.optJSONObject("partialBooks");if(selectedBooks!=null){Text(t("Troc partiel — livres remis / reçus","Partial swap — books given / received"));val ownSide=if(x.optString("role")=="proposer")"own" else "other";val otherSide=if(ownSide=="own")"other" else "own";Text(selectedBooks.rows(ownSide).joinToString{it.optString("title")+" ("+it.optString("edition")+")"}+" / "+selectedBooks.rows(otherSide).joinToString{it.optString("title")+" ("+it.optString("edition")+")"})}
            var declared by remember(x.optString("id"),x.optInt("version")){mutableStateOf(false)}
            fun action(name:String){run{val event=JSONObject().args("id" to BookNativePolicy.newId(),"action" to name,"expectedVersion" to x.optInt("version"));if(name=="accept"&&partial!=null)event.put("partialConsent",bookArgs("own" to partial.getJSONArray("own"),"other" to partial.getJSONArray("other")));if(name=="accept"&&sum>0)event.args("agreementAmountXaf" to sum,"agreementPayer" to a.optString("payer"));if(name=="confirm_handover"&&sum>0)event.put("paymentDeclared",declared);call("transition",JSONObject().args("exchangeId" to x.optString("id"),"exchangeSchoolId" to x.optString("exchangeSchoolId"),"event" to event));reload()}}
            if(state=="proposed"&&x.optString("role")=="recipient"){Button(enabled=!busy&&(partial==null||selectedBooks!=null),onClick={action("accept")}){Text(t("Accepter","Accept"))};OutlinedButton(enabled=!busy,onClick={action("decline")}){Text(t("Refuser","Decline"))}}
            if(state=="proposed"&&x.optString("role")=="proposer")OutlinedButton(enabled=!busy,onClick={action("withdraw")}){Text(t("Retirer la proposition","Withdraw proposal"))}
            if(state=="accepted"){if(sum>0){Row{Checkbox(checked=declared,onCheckedChange={declared=it});Text(t("Règlement déclaré, non vérifié","Settlement declared, not verified"))}}
                Button(enabled=!busy&&!x.optBoolean("myConfirmed")&&x.optInt("cancellations")==0&&(sum==0L||declared),onClick={action("confirm_handover")}){Text(t("Confirmer la remise","Confirm handover"))}
                OutlinedButton(enabled=!busy&&!x.optBoolean("myCancelled")&&x.optInt("confirmations")==0,onClick={action("cancel")}){Text(t("Demander / accepter l’annulation","Request / accept cancellation"))}
            }
            key(x.optString("exchangeSchoolId"),x.optString("id")){BookNativeConversation(x,busy,::call,::run,fr);if(state=="accepted")BookNativeMeeting(x,busy,::call,::run,fr){reload()}}
        }
        for(section in listOf("offers","exchanges","watches")){val cursor=historyCursors[section];if(cursor!=null)OutlinedButton(enabled=!busy,onClick={run{val page=call("mine",bookArgs("section" to section,"pageSize" to 50,"cursor" to cursor));val old=mine?:error("HISTORY");val combined=(old.rows(section)+page.rows(section)).distinctBy{it.optString("exchangeSchoolId")+":"+it.optString("id")};mine=JSONObject(old.toString()).put(section,JSONArray(combined));historyCursors=historyCursors.toMutableMap().apply{val next=page.optJSONObject("nextCursor");if(next==null)remove(section)else put(section,next)}}}){Text(t("Historique suivant : ","More history: ")+bookLabel(section,fr))}}
        Text(t("Alertes","Alerts")+" : "+alerts.size)
        for(w in mine?.rows("watches").orEmpty())OutlinedButton(enabled=!busy,onClick={run{call("unsubscribe",bookArgs("watchId" to w.optString("id")));reload()}}){Text(t("Désactiver cette alerte","Disable this alert"))}
    }
    if(status.isNotBlank())Text(status)
}
