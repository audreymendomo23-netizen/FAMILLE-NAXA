package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeStockValueTest{
 @Test fun directCostAndUnknownLots(){
  val s=FarmState(nativeInputs=listOf(NativeInputItem("i","f","I","SKU","g",3)),nativeInputLots=listOf(NativeInputLot("l","f","i","L","2026-12-01","2026-12-31",3,2),NativeInputLot("u","f","i","U","2026-12-01","2026-12-31",1,1)),nativePurchaseReceipts=listOf(NativePurchaseReceipt("r","f","p","i",3,100,"2026-12-01","R","S","l")))
  val v=NativeStockValue.calculate(s,"f");assertEquals("67",v.remainingXaf);assertEquals("33",v.lots.first().consumedXaf);assertEquals(1,v.unknownLots);assertEquals("0",NativeStockValue.calculate(s,"g").remainingXaf)
 }
}
