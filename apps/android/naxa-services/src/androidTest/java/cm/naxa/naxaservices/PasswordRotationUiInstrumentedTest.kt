package cm.naxa.naxaservices

import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Real Compose screen; no hosted password change or credential logging. */
@RunWith(AndroidJUnit4::class)
class PasswordRotationUiInstrumentedTest {
 @get:Rule val compose=createAndroidComposeRule<MainActivity>()
 @Test fun eightCharacterPasswordAcceptedAndInvalidCombinationsDenied() {
  var submitted=0
  compose.runOnUiThread {
   compose.activity.setContent { MaterialTheme { ChangePasswordScreen(false,null) { old,new ->
    assertEquals("Oldpass1",old);assertEquals("Newpass2",new);submitted++
   } } }
  }
  fun fill(tag:String,value:String) {
   compose.onNodeWithTag(tag).performScrollTo().performTextReplacement(value)
   compose.waitForIdle()
  }
  val submit=compose.onNodeWithTag("ns-password-submit")
  fill("ns-password-current","Oldpass1")
  for(invalid in listOf("Abc1234","newpass2","NEWPASS2","NewpassX","Oldpass1")){
   fill("ns-password-new",invalid);fill("ns-password-confirm",invalid)
   submit.performScrollTo().assertIsNotEnabled()
  }
  fill("ns-password-new","Newpass2");fill("ns-password-confirm","Newpass3")
  submit.assertIsNotEnabled()
  fill("ns-password-confirm","Newpass2")
  submit.performScrollTo().assertIsEnabled().performClick()
  compose.runOnIdle { assertEquals(1,submitted) }
 }
}
