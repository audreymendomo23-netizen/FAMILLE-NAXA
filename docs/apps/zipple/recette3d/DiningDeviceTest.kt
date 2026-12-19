package cm.naxa.zipple

import androidx.activity.compose.setContent
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.boundsInWindow
import android.view.MotionEvent
import android.graphics.Bitmap
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test

class DiningDeviceTest {
    @get:Rule val ui=createAndroidComposeRule<ComponentActivity>()
    private fun photo(name:String):Bitmap {
        ui.waitForIdle()
        SystemClock.sleep(550)
        val device=InstrumentationRegistry.getInstrumentation()
        val shot=checkNotNull(device.uiAutomation.takeScreenshot())
        File(device.targetContext.filesDir,"$name.png").outputStream().use{shot.compress(Bitmap.CompressFormat.PNG,100,it)}
        // Instrumentation exits before the host-side trap. Read HWUI while the app is alive.
        if(name in listOf("tickets","recompose","sombre")){
            val fd=device.uiAutomation.executeShellCommand("dumpsys gfxinfo cm.naxa.zipple framestats")
            android.os.ParcelFileDescriptor.AutoCloseInputStream(fd).use{input->
                File(device.targetContext.filesDir,"frames-$name.txt").outputStream().use{input.copyTo(it)}
            }
        }
        if(name=="commande"||name=="sombre")return shot
        // Compare only the center of the rendering surface, excluding controls and status bars.
        val w=shot.width
        val h=shot.height
        val crop=Bitmap.createBitmap(shot,w/4,h*29/100,w/2,h*17/100)
        File(device.targetContext.filesDir,"mesh-$name.png").outputStream().use{crop.compress(Bitmap.CompressFormat.PNG,100,it)}
        return crop
    }
    @Test fun volumeAndDraftAreIndependent(){
        val qty=mutableIntStateOf(0)
        val dark=mutableStateOf(false)
        ui.setContent{
            MaterialTheme(colorScheme=DiningInk.scheme(dark.value),typography=diningType){
                Surface(Modifier.fillMaxSize()){
                    Column(Modifier.safeDrawingPadding().padding(16.dp)){
                        Text("Catalogue de test",style=MaterialTheme.typography.headlineLarge)
                        val library=rememberDiningLibrary()
                        library?.model("Ndolé")?.let{DiningPreview("Ndolé",it,false)}
                        DiningQuantity("Ndolé",null,qty.intValue,1,true,false){qty.intValue=it}
                        DiningAmount("Total indicatif",null)
                    }
                }
            }
        }
        val preview="Aperçu 3D illustratif"
        ui.waitUntil(10000){ui.onAllNodesWithText(preview).fetchSemanticsNodes().isNotEmpty()}
        ui.onNodeWithContentDescription("Ajouter une portion · Ndolé").performClick().assertIsNotEnabled()
        photo("commande")
        ui.onNodeWithText(preview).performClick()
        ui.waitUntil(10000){ui.onAllNodesWithText("Droite").fetchSemanticsNodes().isNotEmpty()}
        val initial=photo("perspective")
        ui.onNodeWithText("Droite").performClick()
        val rotated=photo("rotation")
        assertFalse(initial.sameAs(rotated))
        ui.onNodeWithText("Dessus").performClick()
        val top=photo("dessus")
        assertFalse(rotated.sameAs(top))
        ui.onNodeWithText("Zoom +").performClick()
        assertFalse(top.sameAs(photo("zoom")))
        ui.onNodeWithText("Recentrer").performClick()
        assertTrue(initial.sameAs(photo("retour")))
        ui.onNodeWithText("Retour à la carte").performClick()
        ui.runOnIdle{assertEquals(1,qty.intValue);dark.value=true}
        photo("sombre")
        ui.onNodeWithContentDescription("Retirer une portion · Ndolé").performClick().assertIsNotEnabled()
        ui.runOnIdle{assertEquals(0,qty.intValue)}
    }
    @Test fun serviceNavigationKeepsDraft(){
        var page by mutableStateOf("menu")
        var portions by mutableIntStateOf(0)
        ui.setContent {
            MaterialTheme(colorScheme=DiningInk.scheme(false),typography=diningType){
                Surface(Modifier.fillMaxSize()){
                    Column(Modifier.safeDrawingPadding().padding(16.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
                        Text("Service · Test",style=MaterialTheme.typography.headlineMedium)
                        ServiceSwitch(page,portions,false){page=it}
                        when(page){
                            "menu"-> ServicePulse("Tables ouvertes",2,5,"Sur 5 tables")
                            "cart"-> DiningAmount("Total indicatif",null)
                            "tickets"->{
                                LineProgress("Ndolé","ready",false)
                                LineProgress("Plantains","preparing",false)
                            }
                        }
                        if(page!="tickets")DiningQuantity("Ndolé",null,portions,2,true,false){portions=it}
                    }
                }
            }
        }
        ui.onNodeWithContentDescription("Ajouter une portion · Ndolé").performClick()
        photo("service")
        ui.onNodeWithText("Panier · 1").performClick()
        ui.onNodeWithText("Total indicatif").assertExists()
        photo("panier")
        ui.onNodeWithText("Tickets").performClick()
        ui.onNodeWithText("En préparation",useUnmergedTree=true).assertExists()
        photo("tickets")
        ui.onNodeWithText("Carte").performClick()
        ui.onNodeWithText("Panier · 1").assertExists()
        assertEquals(1,portions)
    }
    @Test fun tableFocusDoesNotOpenASession(){
        val points=listOf(org.json.JSONObject().put("id","a").put("label","Terrasse"),
            org.json.JSONObject().put("id","b").put("label","Salle").put("session_id","test"))
        var chosen by mutableStateOf("")
        ui.setContent{
            MaterialTheme(colorScheme=DiningInk.scheme(false),typography=diningType){
                Surface(Modifier.fillMaxSize()){
                    Column(Modifier.safeDrawingPadding().padding(12.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                        ServiceCover("Espace service",false)
                        ServicePulse("Tables ouvertes",1,2,"Sur 2 tables")
                        ServicePoints(points,chosen,false){chosen=it}
                    }
                }
            }
        }
        photo("accueil")
        ui.onNodeWithText("Terrasse").performClick()
        ui.runOnIdle{assertEquals("a",chosen);assertFalse(points.first().has("session_id"))}
        ui.onNodeWithText("Salle").performClick()
        ui.runOnIdle{assertEquals("b",chosen);assertEquals("test",points.last().getString("session_id"))}
        photo("points")
    }
    @Test fun compareFourDishes(){
        val lines=listOf("Kondré","Poulet DG","Porc braisé","Boeuf").map{it to 1}
        ui.setContent{
            MaterialTheme(colorScheme=DiningInk.scheme(false),typography=diningType){
                Surface(Modifier.fillMaxSize()){
                    Column(Modifier.safeDrawingPadding().padding(12.dp)){
                        Text("Mon panier · Test",style=MaterialTheme.typography.headlineSmall)
                        BasketScenes(lines,false)
                    }
                }
            }
        }
        val link="Voir le plateau en 3D"
        ui.waitUntil(10000){ui.onAllNodesWithText(link).fetchSemanticsNodes().isNotEmpty()}
        ui.onNodeWithText("Certains articles",substring=true).assertDoesNotExist()
        ui.onNodeWithText(link).performClick()
        ui.waitUntil(10000){ui.onAllNodesWithText("Vue éclatée").fetchSemanticsNodes().isNotEmpty()}
        ui.onNodeWithText("Vue éclatée").performScrollTo()
        val initial=photo("plats")
        ui.onNodeWithText("Droite").performClick()
        assertFalse(initial.sameAs(photo("plats-tour")))
        ui.onNodeWithText("Retour au panier").performScrollTo().performClick()
    }

    @Test fun trayUsesOnlyKnownModelsAndKeepsQuantities(){
        val lines=listOf("Ndolé" to 2,"Plantains" to 1,"Sans modèle" to 1)
        ui.setContent{
            MaterialTheme(colorScheme=DiningInk.scheme(false),typography=diningType){
                Surface(Modifier.fillMaxSize()){
                    Column(Modifier.safeDrawingPadding().padding(12.dp)){
                        Text("Mon panier · Test",style=MaterialTheme.typography.headlineSmall)
                        BasketScenes(lines,false)
                        lines.forEach{(name,qty)->Text("$qty × $name")}
                    }
                }
            }
        }
        val link="Voir le plateau en 3D"
        ui.waitUntil(10000){ui.onAllNodesWithText(link).fetchSemanticsNodes().isNotEmpty()}
        ui.onNodeWithText(link).performClick()
        ui.waitUntil(10000){ui.onAllNodesWithText("Vue éclatée").fetchSemanticsNodes().isNotEmpty()}
        ui.onNodeWithText("Droite").performClick()
        ui.onNodeWithText("Vue éclatée").performScrollTo()
        val tray=photo("plateau")
        ui.onNodeWithText("Vue éclatée").performScrollTo().performClick()
        val spread=photo("eclate")
        assertFalse(tray.sameAs(spread))
        ui.onNodeWithText("Réassembler").performClick()
        assertTrue(tray.sameAs(photo("recompose")))
        ui.onNodeWithText("Retour au panier").performScrollTo().performClick()
        ui.onNodeWithText("2 × Ndolé").assertExists()
        ui.onNodeWithText("1 × Sans modèle").assertExists()
    }
}

// This test is run separately without screenrecord, screenshots or network.
class ServiceTimingTest {
    @get:Rule val ui=createAndroidComposeRule<ComponentActivity>()
    @Test fun navigationAndGeometry(){
        val device=InstrumentationRegistry.getInstrumentation()
        val ctx=device.targetContext
        fun shell(cmd:String)=android.os.ParcelFileDescriptor.AutoCloseInputStream(
            device.uiAutomation.executeShellCommand(cmd)).bufferedReader().use{it.readText()}
        var library by mutableStateOf<DiningLibrary?>(null)
        var page by mutableStateOf("menu")
        ui.setContent{
            MaterialTheme(colorScheme=DiningInk.scheme(false),typography=diningType){
                val lib=rememberDiningLibrary()
                SideEffect{library=lib}
                Surface(Modifier.fillMaxSize()){
                    Column(Modifier.safeDrawingPadding().padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                        ServiceSwitch(page,1,false){page=it}
                        when(page){
                            "menu"-> DiningQuantity("Ndolé",null,1,4,true,false){}
                            "cart"-> DiningAmount("Total indicatif",null)
                            else-> LineProgress("Ndolé","preparing",false)
                        }
                    }
                }
            }
        }
        ui.waitUntil(10000){library!=null}
        val model=checkNotNull(library?.model("Ndolé"))
        DiningGeometry.clear()
        val start=System.nanoTime()
        val cold=DiningGeometry.load(ctx,model)
        val first=System.nanoTime()-start
        assertTrue(cold.isReadOnly)
        assertTrue(cold.isDirect)
        val timings=List(20){
            val t=System.nanoTime()
            val copy=DiningGeometry.load(ctx,model)
            val elapsed=System.nanoTime()-t
            assertEquals(cold.limit(),copy.limit())
            copy.position(9)
            assertEquals(0,cold.position())
            elapsed
        }
        val size=DiningGeometry.bytes()
        assertEquals(cold.limit()*4,size)
        assertTrue(size in 1..4194304)
        DiningGeometry.clear()
        assertEquals(0,DiningGeometry.bytes())
        File(ctx.filesDir,"geometry.txt").writeText("cold_ns=$first\nwarm_ns="+timings.joinToString(",")+"\nbytes=$size\n")
        val labels=listOf("Panier · 1","Tickets","Carte")
        fun cycle(){
            labels.forEach{
                ui.onNodeWithText(it).performClick()
                ui.waitForIdle()
                SystemClock.sleep(300)
            }
        }
        cycle()
        shell("dumpsys gfxinfo cm.naxa.zipple reset")
        repeat(4){cycle()}
        assertEquals("menu",page)
        val report=shell("dumpsys gfxinfo cm.naxa.zipple framestats")
        File(ctx.filesDir,"navigation.txt").writeText(report)
        assertTrue(report.contains("Total frames rendered:"))
    }
}

class ProfessionalDirectoryTest{
    @get:Rule val ui=createAndroidComposeRule<ComponentActivity>()
    private fun capture(name:String){
        ui.waitForIdle()
        SystemClock.sleep(400)
        val d=InstrumentationRegistry.getInstrumentation()
        File(d.targetContext.filesDir,"$name.png").outputStream().use{
            checkNotNull(d.uiAutomation.takeScreenshot()).compress(Bitmap.CompressFormat.PNG,100,it)
        }
    }
    @Test fun paymentConsentAndAmounts(){
        val rows=listOf(Tender("cash","1200"),Tender("mtn_momo","800","ABCDE"))
        val data=tenderBody("cash","order",2000,rows,"same")
        assertEquals(2,data.getJSONArray("tenders").length())
        assertEquals(data.toString(),tenderBody("cash","order",2000,rows,"same").toString())
        for(invalid in listOf(rows.take(1),rows+rows,rows+Tender("bank","1","abcd"),rows.map{it.copy(reference="")},listOf(Tender("cash","2001")),listOf(Tender("card","-1","abcd")))){
            assertTrue(runCatching{tenderBody("cash","order",2000,invalid,"id")}.isFailure)
        }
        val sms="Vous avez recu 1 200 FCFA de Test (600000000) sur votre compte Mobile Money a 2026-12-19 10:00:00. Financial Transaction ID: TEST-123"
        assertEquals("TEST123",receiptReference(sms,"mtn_momo",1200))
        assertNull(receiptReference(sms,"orange_money",1200))
        assertNull(receiptReference(sms,"mtn_momo",1201))
        assertNull(receiptReference(sms+" PIN","mtn_momo",1200))
        val orange="Payment de 600000000 Test par 600000001 Test reussi. Informations detaillees: ID transaction: TEST.987, Montant transaction: 800 FCFA"
        assertEquals("TEST987",receiptReference(orange,"orange_money",800))
        val owner=Session("test","owner","org","Test","promoteur",listOf(Site("A","Test")),Long.MAX_VALUE)
        var calls=0
        ui.setContent{
            MaterialTheme(colorScheme=DiningInk.scheme(false),typography=diningType){
                SalePayment(owner,"A","cash","order","Test",2000,false,true,{}, {calls++}){_,_->error("No network")}
            }
        }
        ui.waitUntil(10000){ui.onAllNodesWithText("Ajouter un moyen de paiement").fetchSemanticsNodes().isNotEmpty()}
        ui.onNodeWithText("Ajouter un moyen de paiement").performScrollTo().performClick()
        ui.onNodeWithText("Confirmer le règlement reçu").assertIsNotEnabled()
        capture("paiement")
        ui.runOnIdle{assertEquals(0,calls)}
    }
    @Test fun accountantReadAndReceipt(){
        assertTrue(runCatching{pdfProof("not a pdf".toByteArray())}.isFailure)
        assertEquals(64,pdfProof("%PDF-test".toByteArray()).length)
        val accountant=Session("test","accountant","org","Test","staff",listOf(Site("A","Test")),Long.MAX_VALUE)
        var reads=0
        ui.setContent{
            MaterialTheme(colorScheme=DiningInk.scheme(false),typography=diningType){
                Surface(Modifier.fillMaxSize()){
                    Column(Modifier.safeDrawingPadding().padding(16.dp).verticalScroll(rememberScrollState())){
                        DsfPanel(accountant,"A",false,accountant=true){action,body->
                            assertEquals("dsf_receipt",action)
                            assertEquals("Normal",body.getString("regime"))
                            assertFalse(body.has("pdf"))
                            reads++
                            org.json.JSONObject().put("revision",0).put("writable",false)
                        }
                    }
                }
            }
        }
        ui.waitUntil(10000){ui.onAllNodes(hasText("Actualiser le suivi des accusés") and isEnabled()).fetchSemanticsNodes().isNotEmpty()}
        ui.onNodeWithText("Actualiser le suivi des accusés").performScrollTo().performClick()
        ui.onNodeWithText("Choisir un accusé PDF").performScrollTo()
        ui.onNodeWithText("Enregistrer cette révision").assertDoesNotExist()
        ui.runOnIdle{assertEquals(1,reads)}
        capture("comptable")
    }

    @Test fun fiscalScopeAndOriginals(){
        val owner=Session("test","owner","org","Test","promoteur",listOf(Site("A","Test")),Long.MAX_VALUE)
        assertTrue(canPrepareDsf(owner,"A"))
        assertFalse(canPrepareDsf(owner,"B"))
        assertFalse(canPrepareDsf(owner.copy(role="manager"),"A"))
        assertFalse(canPrepareDsf(owner.copy(expiresAt=1L),"A"))
        assertNotEquals(financeKey(owner,"A","Normal"),financeKey(owner,"B","Normal"))
        assertNotEquals(financeKey(owner,"A","Normal"),financeKey(owner,"A","SMT"))
        val ctx=InstrumentationRegistry.getInstrumentation().targetContext
        for((regime,count) in listOf("Normal" to 74,"SMT" to 28)){
            val original=dsfOriginal(ctx,regime)
            assertEquals(count,inspectWorkbook(original).names.size)
            assertTrue(runCatching{dsfReview(original,original)}.isFailure)
        }
        ui.setContent{
            MaterialTheme(colorScheme=DiningInk.scheme(false),typography=diningType){
                Surface(Modifier.fillMaxSize()){
                    Column(Modifier.safeDrawingPadding().padding(16.dp).verticalScroll(rememberScrollState())){
                        DsfPanel(owner,"A",false){_,_->error("no server")}
                    }
                }
            }
        }
        ui.onNodeWithText("SMT").performClick()
        ui.onNodeWithText("Enregistrer le modèle vierge").performScrollTo().assertExists()
        capture("dsf")
        ui.onNodeWithText("Consulter mes déclarations DGI").performScrollTo().assertExists()
        ui.onNodeWithText("Conserver la référence").assertDoesNotExist()
    }
    @Test fun routesAndPermissions(){
        val all=ZippleRoute.entries.map{it to it.id}
        assertEquals(all.size,serviceDirectory(all,"",false).values.flatten().distinct().size)
        val labels=listOf(ZippleRoute.TABLES to "Tables",ZippleRoute.TABLE_BILL to "Additions de table",
            ZippleRoute.SUPPORT to "Assistance commandes",ZippleRoute.PLANNING to "Planning",ZippleRoute.TICKETS to "Mes demandes")
        val primary=listOf(ZippleRoute.HOME to "Accueil",ZippleRoute.ORDERS to "Commandes",
            ZippleRoute.STATIONS to "Préparation",ZippleRoute.CASH to "Caisse")
        var links by mutableStateOf(labels)
        var selected by mutableStateOf(ZippleRoute.HOME)
        var night by mutableStateOf(false)
        ui.setContent{
            MaterialTheme(colorScheme=DiningInk.scheme(night),typography=diningType){
                Surface(Modifier.fillMaxSize()){
                    Column(Modifier.safeDrawingPadding()){
                        Box(Modifier.weight(1f)){ServiceDirectory(links,selected,false,{selected=it}){}}
                        ProfessionalBar(primary,selected,false){selected=it}
                    }
                }
            }
        }
        ui.onNodeWithTag("area-SERVICE").performClick()
        ui.onNodeWithTag("open-tables").performClick()
        ui.runOnIdle{assertEquals(ZippleRoute.TABLES,selected)}
        ui.onNodeWithTag("primary-orders").assertContentDescriptionEquals("Commandes")
        capture("navigation")
        ui.runOnIdle{night=true}
        ui.onNodeWithTag("primary-orders").performClick()
        ui.runOnIdle{assertEquals(ZippleRoute.ORDERS,selected)}
        capture("navigation-nuit")
        ui.runOnIdle{night=false}
        ui.onNodeWithTag("primary-stations").performClick()
        ui.runOnIdle{assertEquals(ZippleRoute.STATIONS,selected)}
        ui.onNodeWithTag("service-search").performTextInput("equipe")
        ui.onNodeWithTag("open-planning").assertExists()
        capture("recherche")
        ui.runOnIdle{links=links.filter{it.first!=ZippleRoute.PLANNING}}
        ui.onNodeWithTag("open-planning").assertDoesNotExist()
        ui.onNodeWithText("Aucun résultat").assertExists()
        ui.onNodeWithTag("service-search").performTextClearance()
        ui.onNodeWithTag("service-search").performImeAction()
        ui.waitForIdle()
        ui.onNodeWithTag("service-directory").performScrollToNode(hasTestTag("area-MONEY"))
        ui.onNodeWithTag("area-MONEY").performClick()
        ui.onNodeWithTag("open-table_bill").assertExists()
        ui.onNodeWithTag("open-billing").assertDoesNotExist()
    }
    @Test fun operationRightsAndStationModes(){
        val snack=org.json.JSONObject().put("space","snack_bar").put("bar_enabled",true)
        val dining=org.json.JSONObject().put("space","restaurant")
        assertEquals(listOf("snack"),stationParents(snack))
        assertEquals(listOf("kitchen"),stationParents(dining))
        assertEquals(listOf("kitchen","bar"),stationParents(dining.put("bar_enabled",true)))
        assertTrue(stationParents(null).isEmpty())
        assertTrue(operationLinks("server",false).isEmpty())
        for(en in listOf(false,true)){
            val owner=operationLinks("promoteur",en)
            val manager=operationLinks("manager",en)
            assertEquals(69,owner.size)
            assertEquals(69,owner.map{it.group to it.index}.distinct().size)
            assertTrue(manager.none{it.group=="tax"||it.group=="ledger"})
            for(group in bulk3Groups){
                val expected=group.forms.filter{!group.owner&&!it.owner}.map{if(en)it.en else it.fr}
                assertEquals(expected,manager.filter{it.group==group.id}.map{it.title})
            }
        }
        var pick by mutableStateOf<OperationLink?>(null)
        ui.setContent{
            MaterialTheme(colorScheme=DiningInk.scheme(false),typography=diningType){
                Surface(Modifier.fillMaxSize()){
                    Column(Modifier.safeDrawingPadding().padding(12.dp)){
                        OperationPicker("manager",false,true){pick=it}
                    }
                }
            }
        }
        ui.onNodeWithText("Rechercher une opération").performClick()
        ui.onNode(hasSetTextAction()).performTextInput("receptionner")
        ui.onNodeWithText("Réceptionner une commande").assertExists()
        capture("operations")
        ui.onNodeWithText("Réceptionner une commande").performClick()
        ui.runOnIdle{assertEquals("purchases",pick?.group)}
    }
}

class ZippleUiReview {
    @get:Rule val ui=createAndroidComposeRule<ComponentActivity>()
    @Test fun compactServiceAndSearch(){
        val items=List(97){i->org.json.JSONObject().put("id",i.toString()).put("name","Ndolé $i").put("category",if(i%2==0)"Plats" else "Entrées").put("post","Cuisine chaude")}
        val index=menuIndex(items)
        assertEquals(items,menuMatches(index,"",""))
        assertEquals(49,menuMatches(index,"chaude ndole","Plats").size)
        assertEquals(0,menuMatches(index,"introuvable","").size)
        assertEquals(listOf("95"),menuMatches(index,"95 ndolé","Entrées").map{it.getString("id")})
        assertNull(venuePhoto("broken"))
        assertNull(venuePhoto("A".repeat(349529)))
        var state by mutableStateOf("menu")
        var night by mutableStateOf(false)
        var large by mutableStateOf(true)
        var actions=0
        ui.setContent{
            val density=androidx.compose.ui.platform.LocalDensity.current
            CompositionLocalProvider(androidx.compose.ui.platform.LocalDensity provides androidx.compose.ui.unit.Density(density.density,if(large)1.5f else 1f)){
                MaterialTheme(colorScheme=DiningInk.scheme(night),typography=diningType){
                    Surface(Modifier.fillMaxSize()){
                        Column(Modifier.safeDrawingPadding().widthIn(max=320.dp).verticalScroll(rememberScrollState()).padding(12.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
                            Text("Service · Test",style=MaterialTheme.typography.headlineSmall)
                            ServiceSwitch(state,12,false){state=it;actions++}
                            if(state=="tickets"){
                                LineProgress("Ndolé","ready",false)
                                LineProgress("Plantains","preparing",false)
                                LineProgress("Poisson braisé","received",false)
                            }else{
                                DiningQuantity("Poisson braisé",null,1,2,true,false){}
                            }
                        }
                    }
                }
            }
        }
        fun capture(label:String){
            ui.waitForIdle()
            SystemClock.sleep(400)
            val driver=InstrumentationRegistry.getInstrumentation()
            val shot=checkNotNull(driver.uiAutomation.takeScreenshot())
            File(driver.targetContext.filesDir,"$label.png").outputStream().use{shot.compress(Bitmap.CompressFormat.PNG,100,it)}
        }
        ui.onNodeWithText("Carte").assertIsSelected()
        capture("compact-carte")
        ui.onNodeWithText("Tickets").performClick().assertIsSelected()
        ui.onNodeWithText("Tickets").performClick()
        ui.runOnIdle{assertEquals(1,actions)}
        capture("compact-tickets")
        ui.runOnIdle{night=true}
        capture("compact-nuit")
        ui.runOnIdle{large=false}
        ui.onNodeWithText("Panier · 12").performClick().assertIsSelected()
        ui.runOnIdle{assertEquals(2,actions)}
    }
}

// No Compose test rule here. Let Choreographer present intermediate frames on the device clock.
class ServiceTouchTest {
    @Test fun serviceOnDisplayClock(){
        val driver=InstrumentationRegistry.getInstrumentation()
        fun shell(cmd:String)=android.os.ParcelFileDescriptor.AutoCloseInputStream(
            driver.uiAutomation.executeShellCommand(cmd)).bufferedReader().use{it.readText()}
        val bounds=java.util.concurrent.atomic.AtomicReference<androidx.compose.ui.geometry.Rect>()
        val positioned=java.util.concurrent.CountDownLatch(1)
        val actions=java.util.concurrent.atomic.AtomicInteger()
        var page by mutableStateOf("menu")
        androidx.test.core.app.ActivityScenario.launch(ComponentActivity::class.java).use{scenario->
            scenario.onActivity{activity->
                activity.setContent{
                    MaterialTheme(colorScheme=DiningInk.scheme(false),typography=diningType){
                        Surface(Modifier.fillMaxSize()){
                            Column(Modifier.safeDrawingPadding().padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                                Box(Modifier.fillMaxWidth().onGloballyPositioned{
                                    bounds.set(it.boundsInWindow())
                                    positioned.countDown()
                                }){
                                    ServiceSwitch(page,1,false){page=it;actions.incrementAndGet()}
                                }
                                when(page){
                                    "menu"-> DiningQuantity("Ndolé",null,1,4,true,false){}
                                    "cart"-> DiningAmount("Total indicatif",null)
                                    else-> LineProgress("Ndolé","preparing",false)
                                }
                            }
                        }
                    }
                }
            }
            assertTrue(positioned.await(8,java.util.concurrent.TimeUnit.SECONDS))
            driver.waitForIdleSync()
            fun cycle(){
                for((index,destination) in listOf(1 to "cart",2 to "tickets",0 to "menu")){
                    val rect=checkNotNull(bounds.get())
                    val start=SystemClock.uptimeMillis()
                    val before=actions.get()
                    for(type in listOf(MotionEvent.ACTION_DOWN,MotionEvent.ACTION_UP)){
                        scenario.onActivity{activity->
                            val rtl=activity.window.decorView.layoutDirection==android.view.View.LAYOUT_DIRECTION_RTL
                            val x=rect.left+rect.width*((if(rtl)2-index else index)+.5f)/3f
                            val event=MotionEvent.obtain(start,SystemClock.uptimeMillis(),type,x,rect.center.y,0)
                            event.source=android.view.InputDevice.SOURCE_TOUCHSCREEN
                            try{activity.dispatchTouchEvent(event)}finally{event.recycle()}
                        }
                        if(type==MotionEvent.ACTION_DOWN)SystemClock.sleep(55)
                    }
                    SystemClock.sleep(430)
                    scenario.onActivity{
                        assertEquals(destination,page)
                        assertEquals(before+1,actions.get())
                    }
                }
            }
            cycle()
            repeat(3){run->
                shell("dumpsys gfxinfo cm.naxa.zipple reset")
                repeat(4){cycle()}
                val report=shell("dumpsys gfxinfo cm.naxa.zipple framestats")
                File(driver.targetContext.filesDir,"touch-$run.txt").writeText(report)
                assertTrue(report.contains("Total frames rendered:"))
            }
        }
    }
}
