package cm.naxa.naxaservices
import org.junit.Assert.*
import org.junit.Test
class CommissionSettingsPolicyTest {
 private val org="70000000-0000-4000-8000-000000000105"
 private val id="70000000-0000-4000-8000-000000000106"
 private val scope="70000000-0000-4000-8000-000000000107"
 private val valid=NsCommissionDraft(code="rule",amount="12,35",from="2026-11-29",reference="Decision valid",approved=true)
 @Test fun exactPercentageAndAllFourScopes(){
  val p=nsCommissionPolicyPayload(valid.copy(site=scope,member=scope,service=scope,activity=true),org,"pressing",id)
  assertEquals(1235,p.getInt("p_rate"));assertTrue(p.isNull("p_fixed"))
  for(k in listOf("p_site","p_member","p_service"))assertEquals(scope,p.getString(k))
  assertEquals("pressing",p.getString("p_activity"));assertEquals(id,p.getString("p_id"))
 }
 @Test fun fixedAmountAndUnspecifiedScopes(){
  val p=nsCommissionPolicyPayload(valid.copy(method="fixed_xaf",amount="250"),org,null,id)
  assertEquals(250L,p.getLong("p_fixed"));assertTrue(p.isNull("p_rate"))
  for(k in listOf("p_site","p_member","p_service","p_activity","p_until"))assertTrue(p.isNull(k))
 }
 @Test fun absentCatalogEntryDoesNotMisrepresentScopeAsGlobal(){
  assertEquals("Tous",nsCommissionScopeLabel(null,null,"Tous","Indisponible"))
  assertEquals("Tous",nsCommissionScopeLabel("",null,"Tous","Indisponible"))
  assertEquals("Site A",nsCommissionScopeLabel(scope,"Site A","Tous","Indisponible"))
  assertEquals("Indisponible",nsCommissionScopeLabel(scope,null,"Tous","Indisponible"))
  assertEquals("Indisponible",nsCommissionScopeLabel(scope," ","Tous","Indisponible"))
 }
 @Test fun unavailableScopesCannotBePublished(){
  val selected=valid.copy(site=scope,member=id,service=org)
  assertTrue(nsCommissionDraftScopesAvailable(selected,setOf(scope),setOf(id),setOf(org)))
  assertFalse(nsCommissionDraftScopesAvailable(selected,emptySet(),setOf(id),setOf(org)))
  assertFalse(nsCommissionDraftScopesAvailable(selected,setOf(scope),emptySet(),setOf(org)))
  assertFalse(nsCommissionDraftScopesAvailable(selected,setOf(scope),setOf(id),emptySet()))
  assertTrue(nsCommissionDraftScopesAvailable(valid,emptySet(),emptySet(),emptySet()))
 }
 @Test fun rejectInvalidAndUnapproved(){
  val bad=listOf(valid.copy(approved=false),valid.copy(amount=""),valid.copy(amount="100.01"),valid.copy(amount="1.001"),valid.copy(method="fixed_xaf",amount="0"),valid.copy(from="2026-02-30"),valid.copy(until="2026-11-28"),valid.copy(site="bad"),valid.copy(version="0"),valid.copy(activity=true),valid.copy(reference="x"))
  for(d in bad)assertTrue(d.toString(),runCatching{nsCommissionPolicyPayload(d,org,null,id)}.isFailure)
 }
}
