package cm.naxa.zipple

import androidx.activity.ComponentActivity
import androidx.compose.material3.Text
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class ZippleRouteHostInstrumentedTest {
    @get:Rule val compose=createAndroidComposeRule<ComponentActivity>()

    @Test fun onlyCurrentAuthorizedRouteIsComposed() {
        val route=mutableStateOf(ZippleRoute.HOME)
        val allowed=mutableStateOf(setOf(ZippleRoute.HOME,ZippleRoute.CASH,ZippleRoute.ORDERS))
        compose.setContent {
            ZippleRouteHost(route.value,allowed.value,false,{route.value=ZippleRoute.HOME}) {
                Text("ROUTE-"+it.id)
            }
        }
        compose.onNodeWithText("ROUTE-home").assertIsDisplayed()
        compose.runOnIdle { route.value=ZippleRoute.CASH }
        compose.onNodeWithText("ROUTE-cash").assertIsDisplayed()
        compose.onNodeWithText("ROUTE-home").assertDoesNotExist()
        compose.runOnIdle { allowed.value=setOf(ZippleRoute.HOME,ZippleRoute.ORDERS) }
        compose.onNodeWithText("ROUTE-home").assertIsDisplayed()
        compose.onNodeWithText("ROUTE-cash").assertDoesNotExist()
        compose.runOnIdle { route.value=ZippleRoute.ORDERS }
        compose.onNodeWithText("ROUTE-orders").assertIsDisplayed()
        compose.onNodeWithText("ROUTE-cash").assertDoesNotExist()
    }

    @Test fun navigation3BackCommitsToAuthorizedRootOnce() {
        if(!ZIPPLE_NAV3_HOST)return // SDK35 handler is tested at workspace/policy level.
        val route=mutableStateOf(ZippleRoute.ORDERS)
        val allowed=setOf(ZippleRoute.HOME,ZippleRoute.ORDERS)
        var count=0
        compose.setContent {
            ZippleRouteHost(route.value,allowed,false,{count++;route.value=ZippleRoute.HOME}) {
                Text("ROUTE-"+it.id)
            }
        }
        compose.onNodeWithText("ROUTE-orders").assertIsDisplayed()
        compose.runOnIdle { compose.activity.onBackPressedDispatcher.onBackPressed() }
        compose.onNodeWithText("ROUTE-home").assertIsDisplayed()
        compose.onNodeWithText("ROUTE-orders").assertDoesNotExist()
        compose.runOnIdle { assertEquals(1,count) }
    }

    @Test fun openingDrawerDoesNotChangeCurrentRoute() {
        val drawer=mutableStateOf(false)
        val route=mutableStateOf(ZippleRoute.PROFILE)
        val allowed=setOf(ZippleRoute.HOME,ZippleRoute.PROFILE)
        compose.setContent {
            ZippleRouteHost(route.value,allowed,drawer.value,{route.value=ZippleRoute.HOME}) {
                Text("ROUTE-"+it.id)
            }
        }
        compose.onNodeWithText("ROUTE-profile").assertIsDisplayed()
        compose.runOnIdle { drawer.value=true }
        compose.onNodeWithText("ROUTE-profile").assertIsDisplayed()
        compose.runOnIdle { drawer.value=false }
        compose.onNodeWithText("ROUTE-profile").assertIsDisplayed()
        compose.onNodeWithText("ROUTE-home").assertDoesNotExist()
    }
}
