package cm.naxa.zipple

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.android.gms.tasks.Tasks
import com.google.firebase.messaging.FirebaseMessaging
import java.util.concurrent.TimeUnit
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class ZipplePilotDeviceRegistrationTest {
    @Test fun registerDisposableCiInstallation() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        check(InstrumentationRegistry.getArguments().getString("zippleIsolatedFcmCi") == "1")
        check(BuildConfig.DEBUG && ZippleFirebasePilot.enabled)
        val context = instrumentation.targetContext
        check(ZippleFirebasePilot.initialize(context))
        val proof = context.filesDir.resolve("zipple-isolated-fcm-ci")
        proof.delete()
        val token = try {
            Tasks.await(FirebaseMessaging.getInstance().token, 50, TimeUnit.SECONDS)
        } catch (_: Exception) {
            error("FCM could not register the disposable installation")
        }
        check(token.matches(Regex("^[A-Za-z0-9_:-]{20,4096}$")))
        // Only the debug application's private storage; CI reads and deletes this
        // unlogged handle, never takes one from a physical device or a product user.
        proof.writeText(token)
    }
}
