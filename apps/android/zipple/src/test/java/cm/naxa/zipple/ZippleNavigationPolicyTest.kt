package cm.naxa.zipple

import org.junit.Assert.*
import org.junit.Test

class ZippleNavigationPolicyTest {
    @Test fun routeKeysAreUniqueAndExact() {
        assertEquals(ZippleRoute.entries.size, ZippleRoute.entries.map{it.id}.toSet().size)
        ZippleRoute.entries.forEach{assertEquals(it,ZippleRoute.parse(it.id))}
        for(id in listOf("admin","CASH","cash ","","../cash")) assertNull(ZippleRoute.parse(id))
    }
    @Test fun prioritiesNeverCreateGrantsOrDuplicateDestinations() {
        val p=zippleNavigationProjection(listOf("home","orders","orders","tables","profile","attendance","notifications","unknown"),listOf("home","cash","orders","orders","tables","profile","attendance","notifications"))
        assertEquals(listOf(ZippleRoute.HOME,ZippleRoute.ORDERS,ZippleRoute.TABLES,ZippleRoute.ATTENDANCE),p.primary)
        assertEquals(listOf(ZippleRoute.NOTIFICATIONS),p.secondary)
        assertFalse(ZippleRoute.CASH in p.allowed)
        assertTrue(ZippleRoute.PROFILE in p.allowed)
    }
    @Test fun revokedRouteFallsBackWithoutChangingOtherGrants() {
        val before=zippleNavigationProjection(listOf("home","cash","profile"),listOf("home","cash"))
        val after=zippleNavigationProjection(listOf("home","profile"),listOf("home","cash"))
        assertEquals(ZippleRoute.CASH,zippleSafeRoute(ZippleRoute.CASH,before.allowed))
        assertEquals(ZippleRoute.HOME,zippleSafeRoute(ZippleRoute.CASH,after.allowed))
        assertEquals(ZippleRoute.PROFILE,zippleSafeRoute(ZippleRoute.PROFILE,after.allowed))
    }
    @Test fun drawerAndRootDeferToSystemBack() {
        assertFalse(zippleShouldHandleBack(ZippleRoute.HOME,false))
        assertFalse(zippleShouldHandleBack(ZippleRoute.CASH,true))
        assertTrue(zippleShouldHandleBack(ZippleRoute.CASH,false))
    }
    @Test fun reducedMotionAndInvalidProgressAreSafe() {
        assertEquals(0f,zippleBackProgress(.7f,false),0f)
        assertEquals(0f,zippleBackProgress(Float.NaN,true),0f)
        assertEquals(0f,zippleBackProgress(Float.POSITIVE_INFINITY,true),0f)
        assertEquals(0f,zippleBackProgress(-.1f,true),0f)
        assertEquals(.5f,zippleBackProgress(.5f,true),0f)
        assertEquals(1f,zippleBackProgress(2f,true),0f)
    }
    @Test fun routeEntranceAndPredictiveMotionRemainBounded() {
        val still=ZippleMotionFrame(1f,1f,0f)
        assertEquals(still,zippleMotionFrame(0f,1f,false))
        assertEquals(still,zippleMotionFrame(1f,0f,true))
        assertEquals(still,zippleMotionFrame(Float.NaN,Float.NaN,true))
        assertEquals(8f,zippleMotionFrame(0f,0f,true).offsetDp,0f)
        for(i in 0..100) {
            val frame=zippleMotionFrame(i/100f,1f-i/100f,true)
            assertTrue(frame.alpha in .75f..1f)
            assertTrue(frame.scale in .975f..1f)
            assertTrue(frame.offsetDp in 0f..8f)
        }
    }
    @Test fun staleGestureCannotCommitAfterRouteChangeOrRevocation() {
        val allowed=setOf(ZippleRoute.HOME,ZippleRoute.CASH,ZippleRoute.ORDERS)
        assertTrue(zippleCanCommitBack(ZippleRoute.CASH,ZippleRoute.CASH,allowed,false))
        assertFalse(zippleCanCommitBack(ZippleRoute.CASH,ZippleRoute.ORDERS,allowed,false))
        assertFalse(zippleCanCommitBack(ZippleRoute.CASH,ZippleRoute.CASH,allowed-ZippleRoute.CASH,false))
        assertFalse(zippleCanCommitBack(ZippleRoute.CASH,ZippleRoute.CASH,allowed,true))
        assertFalse(zippleCanCommitBack(ZippleRoute.HOME,ZippleRoute.HOME,allowed,false))
    }
}
