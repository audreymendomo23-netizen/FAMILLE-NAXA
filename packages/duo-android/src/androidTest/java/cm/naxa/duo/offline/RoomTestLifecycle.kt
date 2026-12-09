package cm.naxa.duo.offline
import androidx.room.RoomDatabase

// Room 2.6.1 does not implement java.io.Closeable. Preserve exact assertions
// and guarantee close on failure, without adapting production Room classes.
internal inline fun <T:RoomDatabase,R> T.withRoom(block:(T)->R):R = try { block(this) } finally { close() }
