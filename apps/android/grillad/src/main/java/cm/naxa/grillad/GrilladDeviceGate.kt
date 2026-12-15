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
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

internal fun grilladDeviceSecure(context:Context):Boolean =
 context.getSystemService(KeyguardManager::class.java)?.isDeviceSecure == true

private enum class GrilladDeviceFailure { REFUSED, UNAVAILABLE }

// Security instructions use French as the explicit fallback until Fulfulde copy is reviewed.
private fun grilladDeviceCopy(locale:String,fr:String,en:String)=if(locale=="en")en else fr

/** No GrillaD secret: only an affirmative Android result unlocks an existing local session. */
@Composable internal fun GrilladDeviceGate(enabled:Boolean,locale:String,onUnlocked:()->Unit,onForget:()->Unit){
 val context=LocalContext.current
 val keyguard=context.getSystemService(KeyguardManager::class.java)
 val secure=grilladDeviceSecure(context)
 val success by rememberUpdatedState(onUnlocked)
 var active by remember{mutableStateOf(false)}
 var alive by remember{mutableStateOf(true)}
 var failure by remember{mutableStateOf<GrilladDeviceFailure?>(null)}
 val cancellation=remember{CancellationSignal()}
 DisposableEffect(Unit){onDispose{alive=false;cancellation.cancel()}}
 val launcher=rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()){result->
  val requested=active
  active=false
  if(alive&&requested&&result.resultCode==Activity.RESULT_OK&&grilladDeviceSecure(context))success()
  else if(alive)failure=GrilladDeviceFailure.REFUSED
 }
 fun authenticate(){
  if(!enabled||active||!grilladDeviceSecure(context))return
  failure=null
  active=true
  try{
   if(Build.VERSION.SDK_INT>=30&&context.getSystemService(android.hardware.biometrics.BiometricManager::class.java)?.canAuthenticate(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG)==android.hardware.biometrics.BiometricManager.BIOMETRIC_SUCCESS){
    val signal=CancellationSignal()
    val prompt=android.hardware.biometrics.BiometricPrompt.Builder(context)
     .setTitle("GrillaD").setSubtitle(grilladDeviceCopy(locale,"Déverrouiller votre session","Unlock your session"))
     .setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG or android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL)
     .build()
    cancellation.setOnCancelListener{signal.cancel()}
    prompt.authenticate(signal,context.mainExecutor,object:android.hardware.biometrics.BiometricPrompt.AuthenticationCallback(){
     override fun onAuthenticationSucceeded(result:android.hardware.biometrics.BiometricPrompt.AuthenticationResult){
      val requested=active;active=false
      if(alive&&requested&&grilladDeviceSecure(context))success()
     }
     override fun onAuthenticationError(code:Int,error:CharSequence){
      active=false;if(alive)failure=GrilladDeviceFailure.REFUSED
     }
    })
   }else{
    @Suppress("DEPRECATION")
    val intent=keyguard?.createConfirmDeviceCredentialIntent("GrillaD",grilladDeviceCopy(locale,"Déverrouiller votre session","Unlock your session"))
    if(intent==null){active=false;failure=GrilladDeviceFailure.UNAVAILABLE}else launcher.launch(intent)
   }
  }catch(e:Exception){active=false;failure=GrilladDeviceFailure.UNAVAILABLE}
 }
 BackHandler(true){}
 Box(Modifier.fillMaxSize().safeDrawingPadding().imePadding().testTag("grillad.device.gate"),contentAlignment=Alignment.TopCenter){
  Column(Modifier.widthIn(max=440.dp).fillMaxWidth().verticalScroll(rememberScrollState()).padding(24.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
   GrilladBrandMark()
   Text(grilladLabel("Déverrouiller GRILLAD",locale),style=MaterialTheme.typography.headlineMedium)
   Text(if(secure)grilladDeviceCopy(locale,"Utilisez la protection de votre appareil Android. Aucun code GrillaD à mémoriser.","Use your Android device security. There is no GrillaD code to remember.") else grilladDeviceCopy(locale,"Aucun verrouillage Android configuré. Reconnectez-vous en ligne.","No Android screen lock is configured. Sign in again online."))
   Button({authenticate()},enabled=enabled&&secure&&!active,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp).testTag("grillad.device.authenticate")){Text(grilladLabel("Déverrouiller",locale)+" · Android")}
   if(active)Text(grilladDeviceCopy(locale,"En attente de la confirmation Android…","Waiting for Android confirmation…"),modifier=Modifier.testTag("grillad.device.pending").semantics{liveRegion=LiveRegionMode.Polite},style=MaterialTheme.typography.bodySmall)
   failure?.let{error->
    val message=when(error){
     GrilladDeviceFailure.REFUSED->grilladDeviceCopy(locale,"Authentification annulée ou refusée.","Authentication cancelled or declined.")
     GrilladDeviceFailure.UNAVAILABLE->grilladDeviceCopy(locale,"Protection Android indisponible.","Android device security unavailable.")
    }
    Text(message,modifier=Modifier.testTag("grillad.device.error").semantics{liveRegion=LiveRegionMode.Polite},color=MaterialTheme.colorScheme.error,style=MaterialTheme.typography.bodyMedium)
   }
   TextButton(onForget,enabled=enabled&&!active,modifier=Modifier.fillMaxWidth().testTag("grillad.device.forget")){Text(grilladLabel("Retour à la connexion",locale))}
  }
 }
}
