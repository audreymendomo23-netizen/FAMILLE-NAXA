package cm.naxa.duo.offline

import android.database.sqlite.SQLiteConstraintException
import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class ScopedOutboxInstrumentedTest {
    private val context=InstrumentationRegistry.getInstrumentation().targetContext
    private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
    private val scope=OutboxScope("campus237",id(1),id(2),id(3),id(4))
    private val intent=OutboxIntent(id(5),scope,"fee_allocation_review",id(6),100)
    private fun open(name:String)=Room.databaseBuilder(context,ScopedOutboxDb::class.java,name).build()
    @Test fun persistentQueueSurvivesDatabaseReopen()=runBlocking {
        val name="duo-instrumented-persistence.db"
        context.deleteDatabase(name)
        try {
            open(name).withRoom { db -> ScopedOutbox(db.outbox(),scope).enqueue(intent) }
            open(name).withRoom { db ->
                val rows=ScopedOutbox(db.outbox(),scope).list()
                assertEquals(1,rows.size)
                assertEquals(intent.eventId,rows.single().eventId)
                assertEquals("queued",rows.single().state)
            }
        } finally { context.deleteDatabase(name) }
    }
    @Test fun scopeAndActionAndAggregateCannotCross()=runBlocking {
        Room.inMemoryDatabaseBuilder(context,ScopedOutboxDb::class.java).build().withRoom { db ->
            val dao=db.outbox()
            val queue=ScopedOutbox(dao,scope)
            queue.enqueue(intent)
            for(other in listOf(scope.copy(appId="naxa-hotel"),scope.copy(organizationId=id(9)),scope.copy(memberId=id(9)),scope.copy(siteId=id(9)),scope.copy(deviceId=id(9)))) {
                assertTrue(ScopedOutbox(dao,other).list().isEmpty())
                assertEquals(0,dao.transition(intent.eventId,other.appId,other.organizationId,other.memberId,other.siteId,other.deviceId,intent.action,intent.aggregateId,"acknowledged"))
            }
            assertEquals(0,dao.transition(intent.eventId,scope.appId,scope.organizationId,scope.memberId,scope.siteId,scope.deviceId,"booking_review",intent.aggregateId,"acknowledged"))
            assertEquals(0,dao.transition(intent.eventId,scope.appId,scope.organizationId,scope.memberId,scope.siteId,scope.deviceId,intent.action,id(99),"acknowledged"))
            assertEquals("queued",queue.list().single().state)
        }
    }
    @Test fun duplicateRejectedAndTransitionExactlyOnce()=runBlocking {
        Room.inMemoryDatabaseBuilder(context,ScopedOutboxDb::class.java).build().withRoom { db ->
            val dao=db.outbox()
            val queue=ScopedOutbox(dao,scope)
            queue.enqueue(intent)
            var duplicateRejected=false
            try { queue.enqueue(intent) } catch(_:SQLiteConstraintException){duplicateRejected=true}
            assertTrue(duplicateRejected)
            assertEquals(1,queue.list().size)
            assertEquals(1,dao.transition(intent.eventId,scope.appId,scope.organizationId,scope.memberId,scope.siteId,scope.deviceId,intent.action,intent.aggregateId,"conflict"))
            assertEquals(0,dao.transition(intent.eventId,scope.appId,scope.organizationId,scope.memberId,scope.siteId,scope.deviceId,intent.action,intent.aggregateId,"acknowledged"))
            assertEquals("conflict",queue.list().single().state)
        }
    }
}
