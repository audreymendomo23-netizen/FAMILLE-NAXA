package cm.naxa.kultiva

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RoomFarmRepositoryTest {
 @Test fun restoreRefusesOverwriteAndPersistsAcrossReopen()=runBlocking {
    val ctx=InstrumentationRegistry.getInstrumentation().targetContext
    val name="agricolte-restore-"+java.util.UUID.randomUUID()
    var db=androidx.room.Room.databaseBuilder(ctx,KultivaRoom::class.java,name).build()
    try {
      val state=Agriculture.apply(FarmState(),FarmCommand("e","farm.create","f","f",name="Ferme",structure="individual")).state!!
      val backup=NativeLocalRecovery.backup(state)!!
      val one=RoomFarmRepository(db,"one"); val two=RoomFarmRepository(db,"two")
      one.loadOrImport{FarmState()}
      assertFalse(one.restoreEmpty(backup.copy(remoteConfirmed=true)))
      assertTrue(one.restoreEmpty(backup))
      assertFalse(one.restoreEmpty(backup))
      assertEquals(state,one.loadOrImport{error("unexpected import")}.state)
      assertEquals(FarmState(),two.loadOrImport{FarmState()}.state)
      db.close();db=androidx.room.Room.databaseBuilder(ctx,KultivaRoom::class.java,name).build()
      assertEquals(state,RoomFarmRepository(db,"one").loadOrImport{error("unexpected import")}.state)
      assertFalse(RoomFarmRepository(db,"one").restoreEmpty(backup))
    }finally{db.close();ctx.deleteDatabase(name)}
 }

 @Test fun hundredPersistedCommandsReopenConflictAndBackup()=runBlocking {
    val ctx=InstrumentationRegistry.getInstrumentation().targetContext
    val name="agricolte-100-"+java.util.UUID.randomUUID()
    var db=androidx.room.Room.databaseBuilder(ctx,KultivaRoom::class.java,name).build()
    try {
      var repo=RoomFarmRepository(db,"one")
      var snap=repo.loadOrImport{FarmState()}
      val commands=mutableListOf(
        FarmCommand("f","farm.create","f","f",name="Ferme",structure="individual"),
        FarmCommand("p","plot.create","f","p",name="P",areaM2=100),
        FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01")
      )
      // These fixture dates cover four calendar days, not a real 72-hour endurance test.
      for(i in 0 until 97)commands.add(FarmCommand("e"+i,"event.record","f","e"+i,cycleId="c",type="observation",date="2026-12-0"+(1+i/25),name="Observation "+i))
      for((i,command) in commands.withIndex()){
        val prior=snap
        val next=checkNotNull(Agriculture.apply(prior.state,command).state)
        assertTrue(repo.save(prior.revision,next))
        assertFalse(repo.save(prior.revision,prior.state))
        snap=repo.loadOrImport{error("must not reimport")}
        assertEquals((i+1).toLong(),snap.revision)
        assertEquals(i+1,snap.state.outbox.size)
        assertTrue(Agriculture.apply(snap.state,command).duplicate)
        if(i==24||i==49||i==74||i==99){
          db.close();db=androidx.room.Room.databaseBuilder(ctx,KultivaRoom::class.java,name).build()
          repo=RoomFarmRepository(db,"one")
          assertEquals(snap,repo.loadOrImport{error("must not reimport after reopen")})
          assertEquals(FarmState(),RoomFarmRepository(db,"two").loadOrImport{FarmState()}.state)
        }
      }
      assertEquals(100L,snap.revision);assertEquals(100,snap.state.outbox.size);assertEquals(97,snap.state.events.size)
      assertTrue(NativeLocalRecovery.verify(snap.state))
      val backup=checkNotNull(NativeLocalRecovery.backup(snap.state))
      val other=RoomFarmRepository(db,"two")
      assertTrue(other.restoreEmpty(backup));assertFalse(other.restoreEmpty(backup))
      assertEquals(snap.state,other.loadOrImport{error("must not reimport")}.state)
      assertEquals(snap,repo.loadOrImport{error("must not reimport")})
    }finally{db.close();ctx.deleteDatabase(name)}
 }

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
