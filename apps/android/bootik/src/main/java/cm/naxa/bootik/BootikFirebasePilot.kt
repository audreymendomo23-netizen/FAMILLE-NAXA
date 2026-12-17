package cm.naxa.bootik

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

internal object BootikFirebasePilot {
    const val CHANNEL = "bootik_firebase_pilot"
    val enabled: Boolean get() = BuildConfig.DEBUG && BuildConfig.BOOTIK_FIREBASE_PILOT
    val ordersEnabled: Boolean get() = BuildConfig.BOOTIK_FIREBASE_ORDERS

    fun initialize(context: Context): Boolean {
        if (!enabled && !ordersEnabled) return false
        val app = context.applicationContext
        val initialized = try {
            val existing = FirebaseApp.getApps(app).firstOrNull { it.name == FirebaseApp.DEFAULT_APP_NAME }
            if (existing != null) {
                existing.options.projectId == BuildConfig.BOOTIK_FIREBASE_PROJECT &&
                    existing.options.applicationId == BuildConfig.BOOTIK_FIREBASE_APP_ID
            } else {
                FirebaseApp.initializeApp(app, FirebaseOptions.Builder()
                    .setProjectId(BuildConfig.BOOTIK_FIREBASE_PROJECT)
                    .setGcmSenderId(BuildConfig.BOOTIK_FIREBASE_SENDER)
                    .setApplicationId(BuildConfig.BOOTIK_FIREBASE_APP_ID)
                    .setApiKey(BuildConfig.BOOTIK_FIREBASE_API_KEY)
                    .build())
                true
            }
        } catch (_: IllegalArgumentException) {
            false
        } catch (_: IllegalStateException) {
            false
        }
        if (initialized) {
            app.getSystemService(NotificationManager::class.java)?.createNotificationChannel(
                NotificationChannel(CHANNEL, "Tests de notification BOOTIK", NotificationManager.IMPORTANCE_DEFAULT)
            )
            if (ordersEnabled) app.getSystemService(NotificationManager::class.java)?.createNotificationChannel(
                NotificationChannel("bootik_orders", "Commandes BOOTIK", NotificationManager.IMPORTANCE_DEFAULT)
            )
        }
        return initialized
    }
}

@Composable
internal fun BootikFirebasePilotPanel() {
    if (!BootikFirebasePilot.enabled) return
    val context = LocalContext.current
    var status by remember { mutableStateOf("Pilote Firebase : aucun envoi automatique") }
    var pending by remember { mutableStateOf(false) }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        status = if (granted) "Notifications autorisées. Tu peux copier le jeton de test."
            else "Notifications refusées. Tu peux les réactiver dans les réglages Android."
    }
    Column(Modifier.statusBarsPadding().padding(horizontal = 12.dp)) {
        Text(status, style = MaterialTheme.typography.bodySmall)
        TextButton(enabled = !pending, onClick = {
            if (Build.VERSION.SDK_INT >= 33 &&
                context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) {
                permission.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else if (!BootikFirebasePilot.initialize(context)) {
                status = "Configuration Firebase BootiK indisponible."
            } else {
                pending = true
                FirebaseMessaging.getInstance().token.addOnCompleteListener { result ->
                    pending = false
                    val token = if (result.isSuccessful) result.result else null
                    if (token.isNullOrBlank()) status = "Jeton indisponible. Vérifie la connexion et les services Google Play."
                    else {
                        val clipboard = context.getSystemService(ClipboardManager::class.java)
                        if (clipboard == null) status = "Presse-papiers indisponible."
                        else {
                            clipboard.setPrimaryClip(ClipData.newPlainText("Jeton de test Firebase BootiK", token))
                            status = "Jeton copié. Colle-le uniquement dans le test Firebase."
                        }
                    }
                }
            }
        }) { Text("Autoriser / copier le jeton de test") }
    }
}

class BootikFirebasePilotService : FirebaseMessagingService() {
    override fun onMessageReceived(message: RemoteMessage) {
        if ((!BootikFirebasePilot.enabled && !BootikFirebasePilot.ordersEnabled) || message.notification == null || !BootikFirebasePilot.initialize(this)) return
        val manager = getSystemService(NotificationManager::class.java) ?: return
        if (!manager.areNotificationsEnabled()) return
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return
        val launch = PendingIntent.getActivity(
            this, 6801, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val orderPush = BootikFirebasePilot.ordersEnabled && message.notification?.channelId == "bootik_orders"
        val notification = Notification.Builder(this, if (orderPush) "bootik_orders" else BootikFirebasePilot.CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("BOOTIK")
            .setContentText(if (orderPush) "Une commande a été mise à jour. Ouvrez BOOTIK pour la consulter." else "Notification de test Firebase reçue.")
            .setContentIntent(launch)
            .setAutoCancel(true)
            .build()
        try { manager.notify(6801, notification) } catch (_: SecurityException) {}
    }
}
