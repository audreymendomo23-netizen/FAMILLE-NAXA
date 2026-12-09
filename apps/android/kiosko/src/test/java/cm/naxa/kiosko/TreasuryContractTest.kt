package cm.naxa.kiosko
import org.junit.Assert.*
import org.junit.Test
class TreasuryContractTest {
 private fun u(n:Int)="11111111-1111-4111-8111-"+n.toString().padStart(12,'0')
 @Test fun exactReceipt(){val s=TreasuryScope(u(1),u(2),u(3),u(4));val c=TreasuryCommand(u(5),"deposit","OM",5000,1);val r=TreasuryReceipt(u(1),u(2),u(3),u(4),u(5),"deposit","OM",5000,1,2,"recorded_unverified",55000,45000,50000,true,null,null);assertTrue(TreasuryContract.accepts(s,c,r));assertFalse(TreasuryContract.accepts(s,c,r.copy(network="MTN")));assertFalse(TreasuryContract.accepts(s,c,r.copy(actor=u(8))));assertFalse(TreasuryContract.accepts(s,c,r.copy(status="verified")))}
 @Test fun closeReasonIsBoundToReceipt(){val s=TreasuryScope(u(1),u(2),u(3),u(4));val c=TreasuryCommand(u(5),"close",null,54900,1,"investigation_pending");val r=TreasuryReceipt(u(1),u(2),u(3),u(4),u(5),"close",null,54900,1,2,"recorded_unverified",55000,45000,50000,false,54900,-100,"investigation_pending");assertTrue(TreasuryContract.accepts(s,c,r));assertFalse(TreasuryContract.accepts(s,c.copy(varianceReason=null),r.copy(varianceReason=null)));assertFalse(TreasuryContract.accepts(s,c,r.copy(varianceReason="count_error")));assertFalse(TreasuryContract.accepts(s,c,r.copy(variance=0)));assertFalse(TreasuryContract.valid(s,c.copy(varianceReason="other")));assertFalse(TreasuryContract.valid(s,c.copy(kind="deposit",network="OM")))}
}
