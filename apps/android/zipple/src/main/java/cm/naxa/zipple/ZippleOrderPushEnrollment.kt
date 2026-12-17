package cm.naxa.zipple

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URL
import javax.net.ssl.HttpsURLConnection

// Pilot only. Do not forward opaque ZIPPLE credentials to arbitrary or preview URLs.
internal object ZippleOrderPushEnrollment {
    private const val HOST = "idupfjbkwjcavyisxteo.supabase.co"
    private val accessShape = Regex("^[0-9a-f]{64}$", RegexOption.IGNORE_CASE)
    private val deviceShape = Regex("^[A-Za-z0-9_:-]{20,4096}$")

    fun endpoint(authUrl: String): String? {
        val url = runCatching { URL(authUrl) }.getOrNull() ?: return null
        if (url.protocol != "https" || url.host != HOST || url.port !in setOf(-1, 443) ||
            url.userInfo != null || url.query != null || url.ref != null ||
            url.path.trimEnd('/') != "/functions/v1/zipple-n1") return null
        return "https://$HOST/functions/v1/zipple-order-push?action=register"
    }

    suspend fun register(authUrl: String, session: Session, selectedSite: String, deviceToken: String): Boolean =
        withContext(Dispatchers.IO) {
            val target = endpoint(authUrl) ?: return@withContext false
            if (!session.permits(selectedSite) || session.role !in setOf("manager", "promoteur") ||
                !accessShape.matches(session.token) || !deviceShape.matches(deviceToken)) return@withContext false
            val wire = JSONObject().put("token", deviceToken).toString().toByteArray(Charsets.UTF_8)
            val connection = URL(target).openConnection() as HttpsURLConnection
            try {
                connection.instanceFollowRedirects = false
                connection.requestMethod = "POST"
                connection.connectTimeout = 8000
                connection.readTimeout = 8000
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.setRequestProperty("Authorization", "Bearer " + session.token)
                connection.setFixedLengthStreamingMode(wire.size)
                connection.outputStream.use { it.write(wire) }
                connection.responseCode == 200 &&
                    connection.inputStream.use { input ->
                        val bytes = java.io.ByteArrayOutputStream()
                        val chunk = ByteArray(256)
                        var total = 0
                        var count = input.read(chunk)
                        while (count > 0 && total + count <= 512) {
                            bytes.write(chunk,0,count)
                            total += count
                            count = input.read(chunk)
                        }
                        count == -1 && total > 0 &&
                            JSONObject(String(bytes.toByteArray(), Charsets.UTF_8)).optBoolean("registered")
                    }
            } finally {
                wire.fill(0)
                connection.disconnect()
            }
        }
}

@Composable
internal fun ZippleOrderPushEnrollmentButton(session: Session, site: String) {
    if (!ZippleFirebasePilot.enabled || ZippleOrderPushEnrollment.endpoint(BuildConfig.ZIPPLE_API_URL) == null ||
        session.role !in setOf("manager", "promoteur") || !session.permits(site)) return
    key(session.member, session.token, site) {
        val context = LocalContext.current
        val scope = rememberCoroutineScope()
        var busy by remember { mutableStateOf(false) }
        var message by remember { mutableStateOf("") }
        val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { allowed ->
            message = if (allowed) "Tu peux maintenant associer ce téléphone." else "Autorisation Android refusée."
        }
        TextButton(enabled = !busy, onClick = {
            if (Build.VERSION.SDK_INT >= 33 &&
                context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                permission.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else if (!ZippleFirebasePilot.initialize(context)) {
                message = "Firebase ZippLe indisponible."
            } else {
                busy = true
                FirebaseMessaging.getInstance().token.addOnCompleteListener { result ->
                    val token = if (result.isSuccessful) result.result else null
                    if (token.isNullOrBlank()) {
                        busy = false
                        message = "Téléphone non associé. Réessaie plus tard."
                    } else scope.launch {
                        try {
                            val ok = ZippleOrderPushEnrollment.register(BuildConfig.ZIPPLE_API_URL, session, site, token)
                            message = if (ok) "Téléphone associé au pilote de notifications."
                                else "Téléphone non associé. Vérifie le site et les droits du pilote."
                        } catch (e: CancellationException) {
                            throw e
                        } catch (_: Exception) {
                            message = "Téléphone non associé. Réessaie plus tard."
                        } finally {
                            busy = false
                        }
                    }
                }
            }
        }) { Text("Associer ce téléphone au pilote de commandes") }
        if (message.isNotBlank()) Text(message)
    }
}
