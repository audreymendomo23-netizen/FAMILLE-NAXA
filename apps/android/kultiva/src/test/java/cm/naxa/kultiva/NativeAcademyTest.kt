package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
class NativeAcademyTest {
 @Test fun quizPersistsAndReplays(){val c=FarmCommand("event","native.quiz","personal","attempt",name="production",date="2026-12-09",studioValue=0);val s=Agriculture.apply(FarmState(),c).state!!;assertTrue(s.academyAttempts.single().correct);assertFalse(s.academyAttempts.single().credential);assertTrue(Agriculture.apply(s,c).duplicate);assertNull(Agriculture.apply(s,c.copy(id="other",entityId="other",farmId="farm")).state);assertEquals(s,Json.decodeFromString<FarmState>(Json.encodeToString(s)))}
 @Test fun legacyAndBounds(){assertTrue(Json.decodeFromString<FarmState>("{}").academyAttempts.isEmpty());assertEquals(8,NativeAcademy.questions.size);assertNull(NativeAcademy.grade("health",3));assertEquals(false,NativeAcademy.grade("health",2))}
}
