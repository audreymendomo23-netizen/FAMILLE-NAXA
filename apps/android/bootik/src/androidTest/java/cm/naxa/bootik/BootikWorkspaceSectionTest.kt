package cm.naxa.bootik
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import org.junit.Rule
import org.junit.Test
class BootikWorkspaceSectionTest {
 @get:Rule val rule=createComposeRule()
 @Test fun hiddenDestinationDoesNotDisplayAndRetainsDraft(){
  rule.setContent{
   var route by remember{mutableStateOf("cash")}
   Column{
    Button(onClick={route=if(route=="cash")"profile" else "cash"}){Text("Changer de rubrique")}
    BootikWorkspaceSection(route=="cash"){
     var draft by remember{mutableStateOf(0)}
     Button(onClick={draft++}){Text("Ajouter")}
     Text("Brouillon "+draft)
    }
    BootikWorkspaceSection(route=="profile"){Text("Mon compte")}
   }
  }
  rule.onNodeWithText("Ajouter").performClick()
  rule.onNodeWithText("Brouillon 1").assertIsDisplayed()
  rule.onNodeWithText("Changer de rubrique").performClick()
  rule.onNodeWithText("Mon compte").assertIsDisplayed()
  rule.onNodeWithText("Brouillon 1").assertIsNotDisplayed()
  rule.onNodeWithText("Changer de rubrique").performClick()
  rule.onNodeWithText("Brouillon 1").assertIsDisplayed()
 }
 @Test fun fourPrimaryDestinationsAndSecondarySelectionAreReachable(){
  rule.setContent{
   var route by remember{mutableStateOf("overview")}
   Column{
    BootikWorkspaceNav("staff",route,{route=it},"cashier")
    Text("Destination "+route)
    BootikSecondaryDrawer("staff",route,"cashier"){route=it}
   }
  }
  rule.onNodeWithTag("route-overview").assertIsSelected()
  rule.onNodeWithTag("route-cash").performClick()
  rule.onNodeWithTag("route-cash").assertIsSelected()
  rule.onNodeWithText("Destination cash").assertExists()
  rule.onNodeWithTag("drawer-profile").performScrollTo().performClick()
  rule.onNodeWithTag("drawer-profile").assertIsSelected()
  rule.onNodeWithText("Destination profile").assertExists()
 }
}
