package cm.naxa.bootik

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import com.google.firebase.messaging.FirebaseMessaging
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import org.json.JSONObject
import kotlin.coroutines.resume

private fun notificationAllowed(context: Context) =
    context.getSystemService(NotificationManager::class.java)?.areNotificationsEnabled() == true &&
        (Build.VERSION.SDK_INT < 33 ||
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)

private suspend fun currentPushToken(): String? = suspendCancellableCoroutine { continuation ->
    FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
        if (continuation.isActive) continuation.resume(if (task.isSuccessful) task.result else null)
    }
}

private suspend fun registerOrderPush(session: BootikSession, token: String): Boolean = withContext(Dispatchers.IO) {
    if (!session.sessionStillValid() || session.requirePasswordChange || session.role != "promoteur") return@withContext false
    val connection = URL(BuildConfig.BOOTIK_PUSH_URL + "?action=register").openConnection() as HttpURLConnection
    try {
        connection.connectTimeout = 5000
        connection.readTimeout = 5000
        connection.instanceFollowRedirects = false
        connection.requestMethod = "POST"
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.setRequestProperty("x-bootik-session", session.token)
        connection.outputStream.use { it.write(JSONObject().put("token", token).toString().toByteArray(Charsets.UTF_8)) }
        connection.responseCode == 200
    } finally {
        connection.disconnect()
    }
}

@Composable
internal fun BootikOrderPushOptIn(session: BootikSession) {
    if (!BootikFirebasePilot.ordersEnabled || session.role != "promoteur") return
    val context = LocalContext.current.applicationContext
    val prefs = remember(context) { context.getSharedPreferences("bootik_order_push", Context.MODE_PRIVATE) }
    val preferenceKey = "accept:" + session.organization + ":" + session.member
    var optedIn by remember(preferenceKey) { mutableStateOf(prefs.getBoolean(preferenceKey, false)) }
    var status by remember(preferenceKey) { mutableStateOf("") }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) { prefs.edit().putBoolean(preferenceKey, true).apply(); optedIn = true }
        else status = "Notifications non autorisées par Android."
    }
    if (!optedIn) TextButton(onClick = {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            permission.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else if (notificationAllowed(context)) {
            prefs.edit().putBoolean(preferenceKey, true).apply()
            optedIn = true
        } else status = "Activez les notifications BOOTIK dans les réglages Android."
    }) { Text("Activer les notifications de commande") }
    if (status.isNotEmpty()) Text(status)
    LaunchedEffect(optedIn, session.token) {
        if (!optedIn || !BootikFirebasePilot.initialize(context)) return@LaunchedEffect
        var last: String? = null
        while (session.sessionStillValid()) {
            try {
                if (!notificationAllowed(context)) break
                val token = currentPushToken()
                if (token != null && token != last && registerOrderPush(session, token)) {
                    last = token
                    status = "Notifications de commande activées sur cet appareil."
                } else if (last == null) status = "Notifications de commande momentanément indisponibles."
            } catch (e: CancellationException) { throw e }
            catch (_: Exception) { status = "Notifications de commande momentanément indisponibles." }
            delay(60_000)
        }
    }
}
