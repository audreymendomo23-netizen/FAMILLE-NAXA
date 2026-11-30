package cm.naxa.cotiz
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import org.junit.Rule
import org.junit.Test
class B1NativeDraftUiTest {
 @get:Rule val compose=createAndroidComposeRule<MainActivity>()
 private fun visible(text:String){compose.waitUntil(35000){compose.onAllNodesWithText(text,substring=false).fetchSemanticsNodes().isNotEmpty()}}
 private fun click(text:String){compose.onNodeWithText(text,substring=false).performScrollTo().performClick()}
 @Test fun saveRealFormLocallyThenSync(){
  visible("Connexion");val inputs=compose.onAllNodes(hasSetTextAction());inputs[0].performTextInput("+237000000203");inputs[1].performTextInput("Cotiz-fixture-only-123!");click("Se connecter");visible("Fixture Native Form");click("Tontines")
  val fields=listOf("name","description","purpose","category","city","region","meeting_zone","location_approx","capacity_min","capacity_max","capacity_target","rules","commitments","contribution_type","periodicity","parts","beneficiary_method","late_rules","calendar","start_date","admission_rules","roles","meeting_vote_rules")
  val values=mapOf("name" to "Fixture Native local form","capacity_min" to "1","capacity_max" to "3","capacity_target" to "3","parts" to "1","contribution_type" to "fixed","periodicity" to "monthly","beneficiary_method" to "fixed","start_date" to "2027-01-01")
  for(key in fields){val tag="b1-group-new-"+key;compose.waitUntil(20000){compose.onAllNodesWithTag(tag).fetchSemanticsNodes().isNotEmpty()};val field=compose.onNodeWithTag(tag);field.performScrollTo().performTextInput(values[key]?:"Fixture")}
  compose.onNodeWithTag("b1-group-new-custody").performScrollTo().performClick();compose.onNodeWithTag("b1-group-new-terms").performScrollTo().performClick();compose.onNodeWithTag("b1-group-new-queue").assertIsEnabled().performScrollTo().performClick()
  visible("Brouillon enregistré, en attente de synchronisation");visible("Nouveau dossier — En attente de synchronisation");click("Synchroniser les brouillons");visible("1 brouillons synchronisés / drafts synced");visible("Fixture Native local form");click("Se déconnecter");visible("Connexion")
 }
}
