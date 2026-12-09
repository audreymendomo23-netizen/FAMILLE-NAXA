package cm.naxa.kiosko
import org.junit.Test
import org.junit.Assert.*
class ManualTreasuryTest {
 @Test fun depositAndWithdrawal(){val s=Treasury(100,100,100,true);val r=ManualTreasury.apply(s,"OM","deposit",20);assertTrue(r.accepted);assertEquals(Treasury(120,80,100,true),r.state);assertEquals(s,ManualTreasury.apply(r.state,"OM","withdrawal",20).state)}
 @Test fun guardsAndSupply(){val s=Treasury(100,100,100,true);assertFalse(ManualTreasury.apply(s,"MTN","withdrawal",101).accepted);assertFalse(ManualTreasury.apply(s.copy(open=false),"OM","deposit",1).accepted);assertFalse(ManualTreasury.apply(s,"X","deposit",1).accepted);assertEquals(Treasury(80,100,120,true),ManualTreasury.apply(s,"MTN","supply",20).state)}
}
