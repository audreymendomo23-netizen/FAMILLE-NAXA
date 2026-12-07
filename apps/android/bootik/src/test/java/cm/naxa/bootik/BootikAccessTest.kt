package cm.naxa.bootik
import org.junit.Test
import org.junit.Assert.*
class BootikAccessTest {
 @Test fun scope(){assertTrue(BootikAccess.valid("BOOTIK","m","o","manager",listOf("s"),100,0));assertFalse(BootikAccess.valid("NAXA","m","o","manager",listOf("s"),100,0));assertFalse(BootikAccess.valid("BOOTIK","m","o","manager",listOf("s","s"),100,0));assertFalse(BootikAccess.valid("BOOTIK","m","o","staff",listOf("s"),100,100))}
 @Test fun passwordPolicyMatchesWeb(){assertTrue(validBootikPassword("Abcdefg1"));assertFalse(validBootikPassword("Abcde1"));assertFalse(validBootikPassword("abcdefg1"));assertFalse(validBootikPassword("ABCDEFG1"));assertFalse(validBootikPassword("Abcdefgh"));assertFalse(validBootikPassword("Aa1"+"é".repeat(40)));assertFalse(validBootikPassword("Aa1"+"x".repeat(62)));assertTrue(validBootikPassword("Aa1"+"x".repeat(61)))}
}
