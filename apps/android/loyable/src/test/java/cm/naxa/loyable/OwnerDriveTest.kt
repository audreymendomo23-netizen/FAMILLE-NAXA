package cm.naxa.loyable
import org.junit.Test
import org.junit.Assert.*
import java.io.ByteArrayInputStream

class OwnerDriveTest {
    @Test fun scopeIsPerFileOnly() {
        assertEquals("https://www.googleapis.com/auth/drive.file",ownerDriveScope)
    }
    @Test fun driveIdentifiersCannotEscapeQueryOrPath() {
        assertEquals("aB_12-xy",OwnerDrive.safeId("aB_12-xy"))
        listOf("", "../file", "a'b", "x?alt=media", "a/b", "a".repeat(201)).forEach { bad ->
            try { OwnerDrive.safeId(bad);fail("Invalid identifier accepted") } catch(_:IllegalArgumentException) {}
        }
    }
    @Test fun downloadLimitAndStreamClosure() {
        class Observed(bytes:ByteArray):ByteArrayInputStream(bytes) {
            var closed=false
            override fun close(){closed=true;super.close()}
        }
        val expected=ByteArray(8193){(it%251).toByte()}
        val good=Observed(expected)
        assertArrayEquals(expected,OwnerDrive.bounded(good,8193))
        assertTrue(good.closed)
        val oversized=Observed(expected)
        try { OwnerDrive.bounded(oversized,8192);fail("Oversize accepted") } catch(_:IllegalArgumentException) {}
        assertTrue(oversized.closed)
    }
}
