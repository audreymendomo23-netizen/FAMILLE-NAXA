package cm.naxa.cotiz
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import org.junit.Rule
import org.junit.Test
class B1NativeAuthOnlyTest {
 @get:Rule val compose=createAndroidComposeRule<MainActivity>()
 private fun visible(text:String){try{compose.waitUntil(35000){compose.onAllNodesWithText(text,substring=false).fetchSemanticsNodes().isNotEmpty()}}catch(e:Exception){throw AssertionError("Expected UI state: "+text,e)}}
 private fun click(text:String){compose.onNodeWithText(text,substring=false).performScrollTo().performClick()}
 private fun enabled(text:String){try{compose.waitUntil(35000){compose.onAllNodes(hasText(text,substring=false) and isEnabled()).fetchSemanticsNodes().isNotEmpty()}}catch(e:Exception){throw AssertionError("Expected enabled action: "+text,e)}}
 private fun input(index:Int,value:String){val n=compose.onAllNodes(hasSetTextAction())[index];n.performScrollTo().performTextClearance();n.performTextInput(value)}

 @Test fun registerLogoutRelogin(){ 
  visible("Connexion");click("Créer un compte");visible("Inscription gratuite")
  input(0,"Fixture Native Auth");input(1,"+237000000201");input(2,"Cotiz-fixture-only-123!")
  compose.onNode(isToggleable()).performScrollTo().performClick()
  enabled("Se connecter");click("Se connecter");visible("Compte non vérifié")
  click("Profil");val enroll=compose.onNodeWithTag("cotiz-local-enroll-pin");enroll.performScrollTo().performTextInput("4826");click("Rester connecté avec PIN");visible("Session mémorisée")
  compose.activityRule.scenario.recreate();visible("Déverrouillage local")
  val unlock=compose.onNodeWithTag("cotiz-local-unlock-pin");unlock.performScrollTo().performTextInput("0000");click("Déverrouiller");visible("PIN refusé ou verrouillé")
  unlock.performTextClearance();unlock.performTextInput("4826");click("Déverrouiller");visible("Compte non vérifié")
  enabled("Se déconnecter");click("Se déconnecter");visible("Connexion")
  compose.onAllNodesWithText("Déverrouillage local",substring=false).assertCountEquals(0)
  input(0,"+237000000201");input(1,"Cotiz-fixture-only-123!")
  enabled("Se connecter");click("Se connecter");visible("Compte non vérifié")
  enabled("Se déconnecter");click("Se déconnecter");visible("Connexion")
 }
}
