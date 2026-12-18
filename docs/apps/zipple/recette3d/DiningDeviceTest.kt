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
}
