package cm.naxa.cotiz
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import org.junit.Rule
import org.junit.Test
import org.junit.Assert.assertFalse
class B1KycLockTest{
 @get:Rule val compose=createComposeRule()
 @Test fun disabledEditorNeverRequestsDocumentsOrReview(){
  assertFalse(BuildConfig.COTIZ_KYC_APPROVED);assertFalse(BuildConfig.COTIZ_KYC_UPLOAD_APPROVED)
  compose.setContent{NativeKycEditor("synthetic-id",true,false){_,_,_->throw AssertionError("disabled KYC invoked API")}}
  compose.onNodeWithText("Collecte et décision désactivées : autorisation et infrastructure privées requises.").assertIsDisplayed()
  compose.onNodeWithText("Ouvrir le dossier").assertDoesNotExist()
  compose.onNodeWithText("Recto CNI").assertDoesNotExist()
 }
}
