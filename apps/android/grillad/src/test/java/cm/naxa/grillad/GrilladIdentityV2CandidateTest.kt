package cm.naxa.grillad

import org.junit.Assert.*
import org.junit.Test

class GrilladIdentityV2CandidateTest {
    @Test fun activationPreservesLeadingZerosAndCanonicalAlias() {
        val v2=GrilladIdentityV2Candidate
        assertEquals(mapOf("identifier" to "GR-MENDOMO2", "code" to "000042"), v2.activationFields("gr-mendomo2","000042"))
        listOf("12345","1234567","12a456","１２３４５６").forEach { assertFalse(v2.code(it)) }
        listOf("LY-MENDOMO","GR-A","GR-ABC--DEF","GR-0123456789abcdefabcd").forEach { assertNull(v2.identifier(it)) }
    }
    @Test fun setupHasThreeFieldsOnlyAndNoCompositionRule() {
        val v2=GrilladIdentityV2Candidate
        val fields=mapOf("identifier" to "gr-mendomo2","password" to "motdepasse","confirmation" to "motdepasse")
        assertEquals(fields+("identifier" to "GR-MENDOMO2"),v2.setupFields(fields))
        listOf("code","old_password","user_id","ticket").forEach { assertNull(v2.setupFields(fields+(it to "000042"))) }
        assertNull(v2.setupFields(fields+("confirmation" to "different")))
        assertTrue(v2.password("98765432"))
        assertFalse(v2.password("        "))
        assertFalse(v2.password("1234567"))
        assertFalse(v2.password("a".repeat(65)))
        assertFalse(v2.password("😀".repeat(19)))
    }
}
