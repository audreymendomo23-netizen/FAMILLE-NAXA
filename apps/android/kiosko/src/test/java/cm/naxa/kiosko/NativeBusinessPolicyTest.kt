package cm.naxa.kiosko
import org.junit.Test
import org.junit.Assert.*
class NativeBusinessPolicyTest{
 @Test fun exactScopeAndLimit(){val s=TreasuryScope("o","a","s","u");assertEquals(12,NativeBusinessPolicy.sections.size);assertTrue(NativeBusinessPolicy.accepts(s,"o","a","s","products","products",100,100));assertFalse(NativeBusinessPolicy.accepts(s,"o","a","other","products","products",100,1));assertFalse(NativeBusinessPolicy.accepts(s,"o","a","s","products","staff",100,1));assertFalse(NativeBusinessPolicy.accepts(s,"o","a","s","products","products",100,101))}
}
