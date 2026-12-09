package cm.naxa.kultiva
import org.junit.Assert.*
import org.junit.Test
import kotlinx.serialization.json.*
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
class NativeReceiptLedgerTest{
 private fun id(n:Int)="81000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 @Test fun scopeIdempotenceAndPersistenceShape(){
 val scope=FinanceScope(id(1),id(2));val initial=NativeReceiptCheckpoint(scope,id(9));val c=CanonicalNativeCommand(id(3),id(4),scope.siteId,"plot.create",0,buildJsonObject{put("name","P");put("areaM2",1)})
 val r=CanonicalNativeReceipt(scope.siteId,scope.organizationId,c.id,1,"acknowledged",false,false)
 val next=NativeReceiptLedger.append(initial,c,r)!!;assertEquals(1L,next.generation);assertEquals(next,NativeReceiptLedger.append(next,c,r));assertNull(NativeReceiptLedger.append(next,c,r.copy(paymentVerified=true)));assertNull(NativeReceiptLedger.append(next,c,r.copy(revision=2)));assertEquals(next,Json.decodeFromString<NativeReceiptCheckpoint>(Json.encodeToString(next)))
 }
}
