package cm.naxa.zipple
import androidx.test.platform.app.InstrumentationRegistry
import androidx.room.Room
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import java.util.UUID

class ZippleOfflineDurabilityInstrumentedTest {
 // Room 2.8 RoomDatabase is not a java.io.Closeable. Explicitly close it
 // on success, assertion failure and cancellation, including migration tests.
 private suspend fun withDb(db:OfflineQueueDb,block:suspend (OfflineQueueDb)->Unit){
  try{block(db)}finally{db.close()}
 }
 @Test fun queueSurvivesDatabaseCloseAndReopenWithScopedConflictGate():Unit=runBlocking {
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  val name="zipple-test-"+UUID.randomUUID()+".db"
  fun open()=Room.databaseBuilder(context,OfflineQueueDb::class.java,name).addMigrations(OfflineQueueDb.MIGRATION_1_2).build()
  val event=OfflineEvent(eventId="event-a",organizationId="org",memberId="member",siteId="a",aggregateType="erp_produce",payloadJson="""{"item_id":"item","servings":1,"expected_version":1}""",deviceSequence=1,createdAtEpochMs=1)
  try{
   withDb(open()){db->
    assertTrue(db.events().enqueue(event));assertFalse(db.events().enqueue(event))
    assertTrue(db.events().applyReceipt(event.eventId,"org","member","a","conflict"))
    assertTrue(runCatching{db.events().enqueue(event.copy(eventId="blocked"))}.isFailure)
    assertTrue(db.events().enqueue(event.copy(eventId="other",siteId="b")))
   }
   withDb(open()){db->
    assertEquals(1,db.events().blocked("org","member","a"))
    assertEquals(1,db.events().queued("org","member","b").size)
    assertTrue(db.events().queued("org","foreign","b").isEmpty())
    assertFalse(db.events().applyReceipt("other","org","foreign","b","acknowledged"))
    assertEquals(1,db.events().applyReview("event-a","org","member","a","conflict"))
    assertTrue(db.events().enqueue(event.copy(eventId="new-a")))
   }
  }finally{context.deleteDatabase(name)}
 }
 @Test fun encryptedBasketScopeAndUncertainJournalSurviveVaultReopen(){
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  val id=UUID.randomUUID().toString()
  val scope=ZippleOrderDraftPolicy.scope("test-org",id,"a")
  val other=ZippleOrderDraftPolicy.scope("test-org",id,"b")
  val now=System.currentTimeMillis()
  val row=ZippleOrderDraft(mapOf("test-item" to 2),"table","request-id",now)
  val vault=SessionVault(context)
  try{
   vault.saveOrderDraft(scope,ZippleOrderDraftPolicy.encode(row))
   val restored=SessionVault(context)
   assertEquals(row,ZippleOrderDraftPolicy.decode(requireNotNull(restored.loadOrderDraft(scope)),now))
   assertNull(restored.loadOrderDraft(other))
   val raw=context.getSharedPreferences("zipple_secure_order_drafts",0).getString(scope,null)!!
   assertFalse(raw.contains("test-item"));assertFalse(raw.contains("request-id"))
   assertNull(ZippleOrderDraftPolicy.decode(requireNotNull(restored.loadOrderDraft(scope)),now+ZippleOrderDraftPolicy.TTL+1))
   restored.saveOrderDraft(scope,ZippleOrderDraftPolicy.encode(row.copy(uncertain=true)))
   assertTrue(ZippleOrderDraftPolicy.decode(requireNotNull(SessionVault(context).loadOrderDraft(scope)),now+ZippleOrderDraftPolicy.TTL+1)!!.uncertain)
   assertTrue(runCatching{ZippleOrderDraftPolicy.encode(row.copy(cart=mapOf("test-item" to 1001)))}.isFailure)
   assertTrue(runCatching{ZippleOrderDraftPolicy.decode(ZippleOrderDraftPolicy.encode(row).replace("\"version\":1","\"token\":\"secret\",\"version\":1"),now)}.isFailure)
  }finally{vault.clearOrderDraft(scope)}
 }
 @Test fun syntheticV1RowsAreQuarantinedWithoutDestruction():Unit=runBlocking {
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  val name="zipple-legacy-"+UUID.randomUUID()+".db"
  try{
   context.openOrCreateDatabase(name,0,null).use{legacy->
    legacy.execSQL("CREATE TABLE offline_events (eventId TEXT NOT NULL PRIMARY KEY, payloadJson TEXT NOT NULL, state TEXT NOT NULL)")
    legacy.execSQL("INSERT INTO offline_events VALUES ('legacy-id','{}','queued')")
    legacy.version=1
   }
   withDb(Room.databaseBuilder(context,OfflineQueueDb::class.java,name).addMigrations(OfflineQueueDb.MIGRATION_1_2).build()){db->
    assertTrue(db.events().queued("org","member","site").isEmpty())
    db.openHelper.readableDatabase.query("SELECT eventId,state FROM offline_events_unscoped_legacy").use{cursor->
     assertTrue(cursor.moveToFirst());assertEquals("legacy-id",cursor.getString(0));assertEquals("queued",cursor.getString(1));assertFalse(cursor.moveToNext())
    }
    assertTrue(db.events().enqueue(OfflineEvent(eventId="new-id",organizationId="org",memberId="member",siteId="site",aggregateType="erp_produce",payloadJson="{}",deviceSequence=2,createdAtEpochMs=2)))
   }
  }finally{context.deleteDatabase(name)}
 }
}
