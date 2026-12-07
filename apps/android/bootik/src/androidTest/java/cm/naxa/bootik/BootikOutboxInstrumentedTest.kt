package cm.naxa.bootik
import androidx.room.Room
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.ext.junit.runners.AndroidJUnit4
import cm.naxa.bootik.data.BootikLocalDatabase
import kotlinx.coroutines.runBlocking
import org.junit.Test
import org.junit.Assert.*
import org.junit.runner.RunWith
@RunWith(AndroidJUnit4::class)
class BootikOutboxInstrumentedTest{
 @Test fun automaticScopeCannotCrossSession()=runBlocking{
  val db=Room.inMemoryDatabaseBuilder(InstrumentationRegistry.getInstrumentation().targetContext,BootikLocalDatabase::class.java).build()
  val now=System.currentTimeMillis()
  val session=BootikSession("test-token","member","org","manager",listOf(BootikSite("site","Site")),now+60000)
  val a=BootikSyncScope(BootikApi("https://example.invalid"),db.scoped(),session,"site")
  val b=a.copy(workId="second-binding")
  try{
   BootikSync.activate(a);assertFalse(BootikSync.automaticAllowed(a))
   BootikSync.setAutomatic(a,true);assertTrue(BootikSync.automaticAllowed(a))
   BootikSync.setAutomatic(a,false);assertFalse(BootikSync.automaticAllowed(a))
   BootikSync.setAutomatic(a,true);BootikSync.activate(b)
   assertFalse(BootikSync.automaticAllowed(a));assertFalse(BootikSync.automaticAllowed(b))
   assertTrue(BootikSync.runActive(a.workId));assertEquals(0,BootikSync.flush(a))
  }finally{BootikSync.deactivate(a);BootikSync.deactivate(b);db.close()}
 }
 @Test fun stockReceiptCannotAcknowledgeSale(){
  val stock=BootikScopedEvent("stock-event","org","member","site",2,"{}")
  assertTrue(BootikReceiptPolicy.valid("BOOTIK","org","member","site","stock-event","sync-stock","acknowledged",stock,"sync-stock"))
  assertFalse(BootikReceiptPolicy.valid("BOOTIK","org","member","site","stock-event","sync-sale","acknowledged",stock,"sync-stock"))
  assertFalse(BootikReceiptPolicy.valid("BOOTIK","org","other","site","stock-event","sync-stock","acknowledged",stock,"sync-stock"))
 }
 @Test fun largeCatalogCacheAndGroupedReceipt()=runBlocking{
  val db=Room.inMemoryDatabaseBuilder(InstrumentationRegistry.getInstrumentation().targetContext,BootikLocalDatabase::class.java).build()
  try{
   val a=org.json.JSONArray();for(i in 1..5100)a.put(org.json.JSONObject().put("sku","SKU-"+i).put("name","Référence "+i).put("barcode",if(i==5100)"0012345678901" else ""))
   val d=db.scoped();d.cache(BootikCatalogCache("org","member","site",a.toString(),1));val loaded=org.json.JSONArray(d.catalog("org","member","site")!!.itemsJson);assertEquals(5100,loaded.length())
   val matches=(0 until loaded.length()).map{loaded.getJSONObject(it)}.filter{BootikCatalogSearch.matches(it.getString("barcode"),"0012345678901")};assertEquals(1,matches.size);assertEquals("SKU-5100",matches.first().getString("sku"))
   assertTrue(BootikCatalogSearch.matches("Étagère Z","etagere z"));assertNull(d.catalog("org","other","site"));d.cache(BootikCatalogCache("org","member@new","site","[]",2));assertEquals(1,d.purgeCatalogVersions("org","member","member@new"));assertNull(d.catalog("org","member","site"));assertNotNull(d.catalog("org","member@new","site"))
   val e=BootikScopedEvent("group","org","member","site",1,"{}")
   assertTrue(BootikReceiptPolicy.valid("BOOTIK","org","member","site","group","sync-item-sale","acknowledged",e,"sync-item-sale"))
   assertFalse(BootikReceiptPolicy.valid("BOOTIK","org","member","site","group","sync-sale","acknowledged",e,"sync-item-sale"))
  }finally{db.close()}
 }
 @Test fun scopedQueueAndCache()=runBlocking{
  val db=Room.inMemoryDatabaseBuilder(InstrumentationRegistry.getInstrumentation().targetContext,BootikLocalDatabase::class.java).build()
  try{
   val d=db.scoped();val e=BootikScopedEvent("event","org","member","site",1,"{}");d.enqueue(e)
   assertEquals(0,d.events("other","member","site").size);assertEquals(0,d.acknowledge("event","other","member","site","acknowledged"))
   assertFalse(BootikReceiptPolicy.valid("BOOTIK","org","other","site","event","sync-sale","acknowledged",e))
   assertTrue(BootikReceiptPolicy.valid("BOOTIK","org","member","site","event","sync-sale","acknowledged",e))
   assertEquals(1,d.acknowledge("event","org","member","site","conflict"));assertEquals(0,d.acknowledge("event","org","member","site","acknowledged"));assertEquals(1,d.discard("event","org","member","site"))
   d.cache(BootikCatalogCache("org","member","site","[]",1));assertNull(d.catalog("org","other","site"));assertEquals("[]",d.catalog("org","member","site")?.itemsJson)
  }finally{db.close()}
 }
 @Test fun businessDraftDedupAndExactReceipt()=runBlocking{
  val db=Room.inMemoryDatabaseBuilder(InstrumentationRegistry.getInstrumentation().targetContext,BootikLocalDatabase::class.java).build()
  try{
   val d=db.scoped();val id="11111111-1111-4111-8111-111111111111";val other="22222222-2222-4222-8222-222222222222";val stamp="a".repeat(32)
   fun draft(key:String):BootikScopedEvent{val p=org.json.JSONObject().put("kind","checkout").put("request_id",key).put("tender_fcfa",1000);return BootikScopedEvent(key,"org","member","site",1,org.json.JSONObject().put("_bootik_action","cash-action").put("scopeStamp",stamp).put("payload",p).toString())}
   val e=draft(id);d.enqueueBusiness(e);d.enqueueBusiness(draft(other));assertEquals(1,d.events("org","member","site").size);assertTrue(d.pendingBusiness(draft(other)));assertEquals(0,d.events("other","member","site").size)
   val s=BootikSession("token","member","org","manager",listOf(BootikSite("site","Site")),System.currentTimeMillis()+60000,scopeStamp=stamp)
   val response=org.json.JSONObject().put("app_id","BOOTIK").put("organization_id","org").put("member_id","member").put("site_id","site").put("action","cash-action").put("state","acknowledged").put("result",org.json.JSONObject().put("checkout_id",id))
   assertEquals("acknowledged",BootikBusinessDraft.receipt(e,s,"site",response));response.getJSONObject("result").put("checkout_id",other);assertTrue(runCatching{BootikBusinessDraft.receipt(e,s,"site",response)}.isFailure)
   assertNull(BootikBusinessDraft.policy("cash-action",org.json.JSONObject().put("kind","close").put("request_id",id)));assertNull(BootikBusinessDraft.policy("payment-debit",org.json.JSONObject().put("request_id",id)))
  }finally{db.close()}
 }
}
