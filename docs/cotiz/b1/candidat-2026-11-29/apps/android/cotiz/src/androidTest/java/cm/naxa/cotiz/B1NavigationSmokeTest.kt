package cm.naxa.cotiz
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import org.junit.Rule
import org.junit.Test
class B1NavigationSmokeTest {
 @get:Rule val compose=createAndroidComposeRule<MainActivity>()
 @Test fun signInRegistrationAndLanguage(){
  compose.onNodeWithText("COTIZ",substring=false).assertIsDisplayed()
  compose.onNodeWithText("Connexion",substring=false).assertIsDisplayed()
  compose.onNodeWithText("Créer un compte",substring=false).performScrollTo().performClick()
  compose.onNodeWithText("Inscription gratuite",substring=false).assertIsDisplayed()
  compose.onNodeWithText("Nom complet",substring=false).assertIsDisplayed()
  compose.onNodeWithText("English",substring=false).performScrollTo().performClick()
  compose.onNodeWithText("Free registration",substring=false).performScrollTo().assertIsDisplayed()
  compose.onNodeWithText("Full name",substring=false).performScrollTo().assertIsDisplayed()
 }
}
