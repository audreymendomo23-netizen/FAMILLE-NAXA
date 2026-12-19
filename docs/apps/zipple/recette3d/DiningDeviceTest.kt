package cm.naxa.zipple

import android.graphics.Bitmap
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.*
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
