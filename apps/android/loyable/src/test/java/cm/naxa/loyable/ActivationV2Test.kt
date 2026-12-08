package cm.naxa.loyable
import org.junit.Assert.*
import org.junit.Test

class ActivationV2Test {
 @Test fun personalizedAndHistoricalIdentifiers(){
  assertEquals("LY-DUPONT2",canonicalActivationLogin(" ly-dupont2 "))
  assertEquals("LY-ABCDEF123456",canonicalActivationLogin("LY-ABCDEF123456"))
  assertNull(canonicalActivationLogin("BK-DUPONT"))
  assertNull(canonicalActivationLogin("LY-DUPONT--2"))
 }
 @Test fun passwordsRequireLengthNotCharacterCategories(){
  assertTrue(validActivationPassword("abcdefgh"))
  assertFalse(validActivationPassword("abcdefg"))
  assertFalse(validActivationPassword("        "))
  assertFalse(validActivationPassword("é".repeat(40)))
 }
}
