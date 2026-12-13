package cm.naxa.bootik

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class BootikCashPanelInstrumentedTest {
    @get:Rule val rule = createComposeRule()

    private var networkChecks = 0
    private fun open(role: String) {
        val site = BootikSite("synthetic-site", "Site de recette")
        val session = BootikSession("synthetic", "synthetic-member", "synthetic-org", role, listOf(site), Long.MAX_VALUE)
        val api = BootikApi("https://example.invalid", networkAvailable = { networkChecks++; false })
        rule.setContent {
            BootikTheme {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    BootikCashPanel(api, session, site.id)
                }
            }
        }
    }

    @Test fun cashierSelectsOnlyTheRelevantControlsWithoutAPaymentOrNetworkCall() {
        open("staff")
        rule.onNodeWithTag("bootik-cash-summary").assertIsDisplayed()
        rule.onNodeWithTag("bootik-cash-session-state").assertTextEquals("Aucune session sélectionnée")
        rule.onNodeWithTag("bootik-cash-view-position").assertIsSelected()
        rule.onNodeWithText("Ouvrir la caisse").assertIsNotEnabled()
        rule.onNodeWithText("Valider le panier espèces").assertDoesNotExist()
        rule.onNodeWithTag("bootik-cash-view-journal").assertDoesNotExist()
        rule.onNodeWithTag("bootik-cash-view-sale").performScrollTo().performClick().assertIsSelected()
        rule.onNodeWithText("Ouvrir la caisse").assertDoesNotExist()
        rule.onNodeWithText("Valider le panier espèces").assertIsNotEnabled()
        rule.onNodeWithTag("bootik-cash-view-receipts").performScrollTo().performClick().assertIsSelected()
        rule.onNodeWithText("Valider le panier espèces").assertDoesNotExist()
        rule.onNodeWithText("Charger les reçus").assertIsNotEnabled()
        rule.runOnIdle { assertEquals(0, networkChecks) }
    }

    @Test fun managerCanFindClosureButCannotCloseAnUnselectedSession() {
        open("manager")
        rule.onNodeWithText("Clôturer la caisse").assertDoesNotExist()
        rule.onNodeWithTag("bootik-cash-view-journal").performScrollTo().performClick().assertIsSelected()
        rule.onNodeWithText("Clôturer la caisse").assertIsNotEnabled()
        rule.onNodeWithText("Créer la caisse").assertDoesNotExist()
        rule.runOnIdle { assertEquals(0, networkChecks) }
    }
}
