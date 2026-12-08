package cm.naxa.bootik
import org.junit.Test
import org.junit.Assert.*
import cm.naxa.bootik.domain.RetailProfileCode
import cm.naxa.bootik.domain.DistributorProfileCode
class BootikAccountCatalogTest {
 @Test fun accountsReuseNativeFunctions(){
  assertEquals(9,BootikAccountCatalog.accounts("retailer").size)
  assertEquals(13,BootikAccountCatalog.accounts("distributor").size)
  assertEquals(13,BootikAccountCatalog.nativeFunctions.size)
  assertEquals(3,BootikAccountCatalog.accounts("retailer","access").size)
  assertEquals(4,BootikAccountCatalog.accounts("distributor","access").size)
  assertTrue(BootikAccountCatalog.accounts("retailer","unknown").isEmpty())
  for(u in listOf("retailer","distributor")){
   val rows=BootikAccountCatalog.accounts(u)
   assertEquals(rows.size,rows.map{it.code}.distinct().size)
   assertEquals(1,rows.count{it.code=="promoteur"})
   assertTrue(rows.filter{it.code!="promoteur"}.all{x->BootikAccountCatalog.nativeFunctions.any{it.first==x.code}})
  }
  assertTrue(BootikAccountCatalog.accounts("unknown").isEmpty())
  assertTrue(RetailProfileCode.entries.all{BootikAccountCatalog.stockFocus(it.code)!=null})
  assertTrue(DistributorProfileCode.entries.all{BootikAccountCatalog.stockFocus(it.code)!=null})
  assertNull(BootikAccountCatalog.stockFocus("unknown"))
  assertTrue(RetailProfileCode.entries.all{BootikProfilePresentation.recognized(it.code,"retailer")&&!BootikProfilePresentation.recognized(it.code,"distributor")&&BootikProfilePresentation.label(it.code)!=it.code})
  assertTrue(DistributorProfileCode.entries.all{BootikProfilePresentation.recognized(it.code,"distributor")&&!BootikProfilePresentation.recognized(it.code,"retailer")&&BootikProfilePresentation.label(it.code)!=it.code})
  assertFalse(BootikProfilePresentation.recognized("unknown","retailer"))
 }
}
