package cm.naxa.kultiva

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RoomFarmRepositoryTest {
 @Test fun migrationPersistenceScopeAndStaleWrite()=runBlocking {
    val ctx=InstrumentationRegistry.getInstrumentation().targetContext
    val name="kultiva-room-test-"+java.util.UUID.randomUUID()
    var db=androidx.room.Room.databaseBuilder(ctx,KultivaRoom::class.java,name).build()
    try {
      val one=RoomFarmRepository(db,"one");val two=RoomFarmRepository(db,"two")
      val initial=Agriculture.apply(FarmState(),FarmCommand("e","farm.create","f","f",name="Ferme",structure="individual")).state!!
      val imported=one.loadOrImport{initial};assertEquals(0L,imported.revision);assertEquals(1,imported.state.farms.size)
      assertEquals(0,two.loadOrImport{FarmState()}.state.farms.size)
      val next=Agriculture.apply(initial,FarmCommand("e2","plot.create","f","p",name="P",areaM2=100)).state!!
      assertTrue(one.save(0,next));assertFalse(one.save(0,initial))
      db.close();db=androidx.room.Room.databaseBuilder(ctx,KultivaRoom::class.java,name).build()
      val restored=RoomFarmRepository(db,"one").loadOrImport{error("legacy import must not repeat")}
      assertEquals(1L,restored.revision);assertEquals(1,restored.state.plots.size);assertEquals(2,restored.state.outbox.size)
      assertEquals(0,RoomFarmRepository(db,"two").loadOrImport{error("already initialized")}.state.farms.size)
    }finally{db.close();ctx.deleteDatabase(name)}
 }
}
