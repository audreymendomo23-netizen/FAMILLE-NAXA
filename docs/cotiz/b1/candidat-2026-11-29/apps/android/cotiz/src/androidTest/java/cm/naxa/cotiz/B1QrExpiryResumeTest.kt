package cm.naxa.cotiz
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.lifecycle.Lifecycle
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import java.time.Instant
import java.util.concurrent.atomic.AtomicReference

// Real Compose rendering and Activity lifecycle; only the clock and API are fixtures.
class B1QrExpiryResumeTest {
 @get:Rule val compose=createAndroidComposeRule<ComponentActivity>()
 private val start=Instant.parse("2030-01-01T12:00:00Z")
 private val clock=AtomicReference(start)
 private var pending:((Any)->Unit)?=null
 private var expires:Instant?=null
 private fun mount(defer:Boolean=false){
  compose.setContent {
   MaterialTheme { Column(Modifier.verticalScroll(rememberScrollState())) {
    ExtraPages("COTIZ ID",JSONObject().put("verified",true),"",false,now={clock.get()}) { action, payload, done ->
     when(action){
      "shares"->done(JSONArray())
      "share_create"->{
       expires=Instant.parse(payload.getString("expires_at"))
       assertEquals(start.plusSeconds(3600),expires)
       if(defer)pending=done else done(JSONObject().put("id","fixture-qr"))
      }
      else->throw AssertionError("unexpected fixture operation: "+action)
     }
    }
   } }
  }
  compose.onNodeWithText("Créer QR",substring=false).performScrollTo().performClick()
 }
 @Test fun expiredQrDisappearsOnActivityResume(){
  mount()
  compose.onNodeWithTag("cotiz-id-qr").assertExists()
  compose.onNodeWithTag("cotiz-id-code").assertExists()
  compose.activityRule.scenario.moveToState(Lifecycle.State.CREATED)
  clock.set(start.plusSeconds(3599))
  compose.activityRule.scenario.moveToState(Lifecycle.State.RESUMED)
  compose.onNodeWithTag("cotiz-id-qr").assertExists()
  compose.activityRule.scenario.moveToState(Lifecycle.State.CREATED)
  clock.set(start.plusSeconds(3600))
  compose.activityRule.scenario.moveToState(Lifecycle.State.RESUMED)
  compose.onNodeWithTag("cotiz-id-qr").assertDoesNotExist()
  compose.onNodeWithTag("cotiz-id-code").assertDoesNotExist()
 }
 @Test fun expiredDelayedResponseNeverRendersQr(){
  mount(defer=true)
  compose.onNodeWithTag("cotiz-id-qr").assertDoesNotExist()
  compose.runOnIdle {
   clock.set(start.plusSeconds(3600))
   requireNotNull(pending)(JSONObject().put("id","fixture-delayed"))
  }
  compose.onNodeWithTag("cotiz-id-qr").assertDoesNotExist()
  compose.onNodeWithTag("cotiz-id-code").assertDoesNotExist()
 }
}
