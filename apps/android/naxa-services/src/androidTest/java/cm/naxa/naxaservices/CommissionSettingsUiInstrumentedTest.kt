package cm.naxa.naxaservices

import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import cm.naxa.naxaservices.auth.AuthAccount
import cm.naxa.naxaservices.auth.AuthSession
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Real Compose interactions on an emulator; transport double only.
 * Canonical database/RLS and browser effects are separately exercised by the
 * isolated PostgreSQL and real GoTrue Chromium recipes. Not hosted evidence. */
@RunWith(AndroidJUnit4::class)
class CommissionSettingsUiInstrumentedTest {
 @get:Rule val compose=createAndroidComposeRule<MainActivity>()
 private val org="70000000-0000-4000-8000-000000000105"
 private val member="70000000-0000-4000-8000-000000000106"
 private val site="70000000-0000-4000-8000-000000000107"
 private val service="70000000-0000-4000-8000-000000000108"
 private fun session(role:String)=AuthSession("fixture-token","fixture-refresh",3600,false,
  AuthAccount(member,"Fixture",role,org,"Fixture","single_site_multi_workstation","en",listOf(site),emptyList(),"pressing"),"fixture-device")
 private fun show(role:String,transport:suspend (AuthSession,String,JSONObject)->String){
  compose.runOnUiThread {
   compose.activity.setContent {
    MaterialTheme { Column(Modifier.verticalScroll(rememberScrollState())){CommissionSettingsCard(session(role),transport)} }
   }
  }
  compose.waitForIdle()
 }
 private fun click(tag:String){compose.onNodeWithTag(tag).performScrollTo().performClick();compose.waitForIdle()}
 private fun type(tag:String,value:String){compose.onNodeWithTag(tag).performScrollTo().performTextInput(value);compose.waitForIdle()}
 private fun choose(tag:String,id:String){click(tag);compose.onNodeWithTag(tag+"-"+id).performClick();compose.waitForIdle()}
 @Test fun promoterCanConfigureAllScopesAndRetireWithoutDefaultRate(){
  assertTrue("candidate flag required",BuildConfig.COMMISSION_RECONCILIATION_ENABLED)
  var enabled=false;var revision=0L;var policy:JSONObject?=null;var published:JSONObject?=null
  fun choices(id:String,name:String,siteId:String?=null)=JSONArray().put(JSONObject().put("id",id).put("name",name).put("site_id",siteId?:JSONObject.NULL))
  show("promoter"){actor,name,body->
   assertEquals("promoter",actor.account.roleCode);assertEquals(org,body.getString("p_org"))
   when(name){
    "ns_automatic_commission_catalog"->JSONObject().put("settings",JSONObject().put("enabled",enabled).put("revision",revision))
     .put("sites",choices(site,"Site A")).put("members",choices(member,"Member A")).put("services",choices(service,"Service A",site))
     .put("policies",JSONArray().also{a->policy?.let{a.put(it)}}).toString()
    "ns_set_automatic_commission_settings"->{assertEquals(revision,body.getLong("p_expected_revision"));enabled=body.getBoolean("p_enabled");revision++;JSONObject().put("enabled",enabled).put("revision",revision).toString()}
    "ns_publish_automatic_commission_policy"->{
     assertTrue(enabled);assertNull(policy);published=JSONObject(body.toString())
     policy=JSONObject().put("id",body.getString("p_id")).put("code",body.getString("p_code"))
      .put("version",body.getInt("p_version")).put("status","approved").put("method",body.getString("p_method"))
      .put("rate_bps",body.getInt("p_rate")).put("fixed_amount_xaf",JSONObject.NULL).put("effective_from",body.getString("p_from"))
      .put("effective_until",body.get("p_until")).put("site_id",body.getString("p_site")).put("member_id",body.getString("p_member"))
      .put("service_id",body.getString("p_service")).put("activity_profile",body.getString("p_activity")).put("reference",body.getString("p_reference"))
     JSONObject.quote(body.getString("p_id"))
    }
    "ns_retire_automatic_commission_policy"->{assertEquals(policy!!.getString("id"),body.getString("p_id"));policy!!.put("status","retired");"true"}
    else->throw AssertionError(name)
   }
  }
  click("commission-load")
  compose.onNodeWithText("Disabled").assertExists()
  compose.onNodeWithTag("commission-publish").performScrollTo().assertIsNotEnabled()
  click("commission-toggle")
  assertTrue(enabled)
  type("commission-code","fixture-rule")
  choose("commission-site",site);choose("commission-member",member);choose("commission-service",service)
  click("commission-activity")
  type("commission-amount","12.35");type("commission-from","2026-11-29");type("commission-reference","Fixture explicit decision")
  compose.onNodeWithTag("commission-publish").performScrollTo().assertIsNotEnabled()
  click("commission-approve");click("commission-publish")
  val p=published!!;assertEquals(1235,p.getInt("p_rate"));assertTrue(p.isNull("p_fixed"))
  assertEquals(site,p.getString("p_site"));assertEquals(member,p.getString("p_member"));assertEquals(service,p.getString("p_service"));assertEquals("pressing",p.getString("p_activity"))
  val id=p.getString("p_id");click("commission-retire-"+id)
  compose.onNodeWithTag("commission-retire-confirm").performClick();compose.waitForIdle()
  assertEquals("retired",policy!!.getString("status"))
  compose.onNodeWithTag("commission-retire-"+id).assertDoesNotExist()
  click("commission-toggle");assertFalse(enabled)
 }
 @Test fun nonPromoterCannotReachSettingsOrTransport(){
  assertTrue(BuildConfig.COMMISSION_RECONCILIATION_ENABLED)
  show("cashier"){_,_,_->throw AssertionError("non-promoter transport")}
  compose.onNodeWithTag("commission-load").assertDoesNotExist()
 }
}
