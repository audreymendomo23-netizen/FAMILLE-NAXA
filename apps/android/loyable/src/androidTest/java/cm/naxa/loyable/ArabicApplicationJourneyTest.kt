package cm.naxa.loyable
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
@RunWith(AndroidJUnit4::class)
class ArabicApplicationJourneyTest{
 @get:Rule val rule=createAndroidComposeRule<ComponentActivity>()
 @Test fun marketplaceArabicAndFaq(){
  val api=LoyableAuth(rule.activity)
  rule.setContent{MaterialTheme{CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl){Column(Modifier.verticalScroll(rememberScrollState())){B5PublicMarketplace(api,"ar");LoyableFaq("ar")}}}}
  rule.onNodeWithText("سوق العقارات",true).performClick()
  rule.onNodeWithTag("b5-field-city").assertExists().performScrollTo().performTextInput("Douala")
  rule.onNodeWithTag("b5-field-city").assertTextContains("Douala")
  rule.onNodeWithText("بحث / تحديث",true).assertExists()
  rule.onNodeWithText("الأسئلة الشائعة",true).performScrollTo().performClick()
  rule.onNodeWithText("كيف أدخل إلى حسابي؟",true).performScrollTo().performClick()
  rule.onNodeWithText("استخدم معرّف LOYABLE واطلب استعادة الوصول عند الحاجة.",true).assertExists()
 }
}
