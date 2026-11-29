package cm.naxa.loyable
import android.app.Activity
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal

internal object LocalBiometricPolicy{
 fun allowed(configured:Boolean,optedIn:Boolean,available:Boolean,sameSession:Boolean,expiresAt:Long,now:Long)=configured&&optedIn&&available&&sameSession&&expiresAt>now
}
internal class LocalBiometric(private val activity:Activity){
 private val prefs=activity.getSharedPreferences("loyable_biometric_opt_in",0)
 fun enabled(scope:String)=prefs.getBoolean(scope,false)
 fun set(scope:String,enabled:Boolean){check(prefs.edit().putBoolean(scope,enabled).commit())}
 fun available():Boolean=Build.VERSION.SDK_INT>=30&&activity.getSystemService(BiometricManager::class.java).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)==BiometricManager.BIOMETRIC_SUCCESS
 fun authenticate(title:String,cancel:String,success:()->Unit):CancellationSignal?{
  if(!available()||Build.VERSION.SDK_INT<30)return null
  val signal=CancellationSignal()
  BiometricPrompt.Builder(activity).setTitle(title).setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
   .setNegativeButton(cancel,activity.mainExecutor){_,_->signal.cancel()}.build().authenticate(signal,activity.mainExecutor,object:BiometricPrompt.AuthenticationCallback(){
    override fun onAuthenticationSucceeded(result:BiometricPrompt.AuthenticationResult?){if(!signal.isCanceled)success()}
   })
  return signal
 }
}
