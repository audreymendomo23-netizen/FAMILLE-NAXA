package cm.naxa.grillad

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.os.Build
import android.os.CancellationSignal
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp

internal fun grilladDeviceSecure(context:Context):Boolean =
 context.getSystemService(KeyguardManager::class.java)?.isDeviceSecure == true

/** No GrillaD secret: only an affirmative Android result unlocks an existing local session. */
@Composable internal fun GrilladDeviceGate(enabled:Boolean,locale:String,onUnlocked:()->Unit,onForget:()->Unit){
 val context=LocalContext.current
 val keyguard=context.getSystemService(KeyguardManager::class.java)
 val secure=grilladDeviceSecure(context)
 val success by rememberUpdatedState(onUnlocked)
 var active by remember{mutableStateOf(false)}
 var alive by remember{mutableStateOf(true)}
 var message by remember{mutableStateOf("")}
 val cancellation=remember{CancellationSignal()}
 DisposableEffect(Unit){onDispose{alive=false;cancellation.cancel()}}
 val launcher=rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()){result->
  val requested=active
  active=false
  if(alive&&requested&&result.resultCode==Activity.RESULT_OK&&grilladDeviceSecure(context))success()
  else if(alive)message="Authentification annulée ou refusée."
 }
 fun authenticate(){
  if(!enabled||active||!grilladDeviceSecure(context))return
  message=""
  active=true
  try{
   if(Build.VERSION.SDK_INT>=30&&context.getSystemService(android.hardware.biometrics.BiometricManager::class.java)?.canAuthenticate(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG)==android.hardware.biometrics.BiometricManager.BIOMETRIC_SUCCESS){
    val signal=CancellationSignal()
    val prompt=android.hardware.biometrics.BiometricPrompt.Builder(context)
     .setTitle("GrillaD").setSubtitle("Déverrouiller votre session")
     .setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG or android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL)
     .build()
    cancellation.setOnCancelListener{signal.cancel()}
    prompt.authenticate(signal,context.mainExecutor,object:android.hardware.biometrics.BiometricPrompt.AuthenticationCallback(){
     override fun onAuthenticationSucceeded(result:android.hardware.biometrics.BiometricPrompt.AuthenticationResult){
      val requested=active;active=false
      if(alive&&requested&&grilladDeviceSecure(context))success()
     }
     override fun onAuthenticationError(code:Int,error:CharSequence){
      active=false;if(alive)message="Authentification annulée ou refusée."
     }
    })
   }else{
    @Suppress("DEPRECATION")
    val intent=keyguard?.createConfirmDeviceCredentialIntent("GrillaD","Déverrouiller votre session")
    if(intent==null){active=false;message="Protection Android indisponible."}else launcher.launch(intent)
   }
  }catch(e:Exception){active=false;message="Protection Android indisponible."}
 }
 BackHandler(true){}
 Box(Modifier.fillMaxSize().safeDrawingPadding().imePadding().testTag("grillad.device.gate"),contentAlignment=Alignment.TopCenter){
  Column(Modifier.widthIn(max=440.dp).fillMaxWidth().verticalScroll(rememberScrollState()).padding(24.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
   GrilladBrandMark()
   Text(grilladLabel("Déverrouiller GRILLAD",locale),style=MaterialTheme.typography.headlineMedium)
   Text(if(secure)"Utilisez la protection de votre appareil Android. Aucun code GrillaD à mémoriser." else "Aucun verrouillage Android configuré. Reconnectez-vous en ligne.")
   Button({authenticate()},enabled=enabled&&secure&&!active,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp).testTag("grillad.device.authenticate")){Text("Déverrouiller avec Android")}
   if(message.isNotBlank())Text(message,modifier=Modifier.testTag("grillad.device.error"))
   TextButton(onForget,enabled=enabled&&!active,modifier=Modifier.fillMaxWidth().testTag("grillad.device.forget")){Text("Revenir à la connexion")}
  }
 }
}
