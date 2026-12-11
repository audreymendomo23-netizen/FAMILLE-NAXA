package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeLandSearchTest{
 @Test fun criteriaAndMinimizedResponse(){
  assertNull(NativeLandSearch.criteria("Douala","-1",0,true));assertNull(NativeLandSearch.criteria("Douala","",0,false));assertNull(NativeLandSearch.criteria("Douala","",1,true));assertEquals(50000L,NativeLandSearch.criteria(" Douala ","50000",0,true)?.maxRent)
  val valid="""{"rows":[{"id":"12345678-1234-1234-1234-123456789012","title":"Terrain","city":"Douala","rent":20000,"revision":1,"property_type":"terrain"}],"has_more":false,"next_offset":null,"source":"loyable","status":"public_search","agriculturalSuitabilityVerified":false}"""
  assertEquals("terrain",NativeLandSearch.parse(valid,0)?.rows?.first()?.property_type);assertNull(NativeLandSearch.parse(valid.replace("terrain","villa"),0));assertNull(NativeLandSearch.parse(valid.replace("\"rent\":20000","\"rent\":20000,\"public_phone\":\"x\""),0));assertNull(NativeLandSearch.parse(valid.replace("false}","true}"),0))
  assertNotNull(NativeLandSearch.parse("""{"rows":[],"has_more":false,"next_offset":null,"source":"loyable","status":"public_search","agriculturalSuitabilityVerified":false}""",0))
 }
}
