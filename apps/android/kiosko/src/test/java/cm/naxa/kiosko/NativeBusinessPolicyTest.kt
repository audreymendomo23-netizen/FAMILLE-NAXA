package cm.naxa.kiosko
import org.junit.Test
import org.junit.Assert.*
class NativeBusinessPolicyTest{
 @Test fun exactScopeAndLimit(){val s=TreasuryScope("o","a","s","u");assertEquals(setOf("services","service_accounts","service_payments","attendance","declarations","products","suppliers","customers","staff","planning","pay","loyalty","expenses","commissions","transfers","journal"),NativeBusinessPolicy.sections.keys);for(section in listOf("services","service_accounts","service_payments","attendance")){assertTrue(NativeBusinessPolicy.accepts(s,"o","a","s",section,section,100,1));assertFalse(NativeBusinessPolicy.accepts(s,"o","other","s",section,section,100,1));assertFalse(NativeBusinessPolicy.accepts(s,"o","a","other",section,section,100,1))};assertTrue(NativeBusinessPolicy.accepts(s,"o","a","s","products","products",100,100));assertFalse(NativeBusinessPolicy.accepts(s,"o","a","other","products","products",100,1));assertFalse(NativeBusinessPolicy.accepts(s,"o","a","s","products","staff",100,1));assertFalse(NativeBusinessPolicy.accepts(s,"o","a","s","products","products",100,101))}
}
