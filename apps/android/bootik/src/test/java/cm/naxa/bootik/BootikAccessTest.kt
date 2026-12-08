package cm.naxa.bootik
import org.junit.Test
import org.junit.Assert.*
class BootikAccessTest {
 @Test fun scope(){assertTrue(BootikAccess.valid("BOOTIK","m","o","manager",listOf("s"),100,0));assertFalse(BootikAccess.valid("NAXA","m","o","manager",listOf("s"),100,0));assertFalse(BootikAccess.valid("BOOTIK","m","o","manager",listOf("s","s"),100,0));assertFalse(BootikAccess.valid("BOOTIK","m","o","staff",listOf("s"),100,100))}
 @Test fun passwordPolicyMatchesWeb(){assertTrue(validBootikPassword("Abcdefg1"));assertFalse(validBootikPassword("Abcde1"));assertTrue(validBootikPassword("abcdefg1"));assertTrue(validBootikPassword("ABCDEFG1"));assertTrue(validBootikPassword("Abcdefgh"));assertFalse(validBootikPassword("        "));assertFalse(validBootikPassword("\uFEFF".repeat(8)));assertFalse(validBootikPassword("Aa1"+"é".repeat(40)));assertFalse(validBootikPassword("Aa1"+"x".repeat(62)));assertTrue(validBootikPassword("Aa1"+"x".repeat(61)))}
 @Test fun provisionalSessionCannotOperateOrReadOffline(){val s=BootikSession("test","m","o","staff",listOf(BootikSite("s","Site")),100,requirePasswordChange=true);assertTrue(s.sessionStillValid(0));assertFalse(s.sessionStillValid(100));assertFalse(s.permits("s",0));assertFalse(s.permitsOffline("s",0));assertTrue(s.copy(requirePasswordChange=false).permits("s",0));}
}
