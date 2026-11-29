package cm.naxa.cotiz
import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import java.security.MessageDigest
import javax.crypto.KeyGenerator
import javax.crypto.Mac
import javax.crypto.SecretKey
import java.util.UUID
import android.os.SystemClock
import javax.crypto.Cipher
import java.security.SecureRandom
// PIN verifier adapted from ZIPPLE/NS Keystore HMAC model; policy supplied at enrollment.
internal class LocalSecurity(context:Context){
 private val prefs=context.getSharedPreferences("cotiz-local-security",Context.MODE_PRIVATE)
 private val vault=ScopedDraftVault(context)
 private var permit:Pair<String,Long>?=null
 private var pendingBiometric:Pair<String,Cipher>?=null
 private fun grant(member:String){permit=member to (SystemClock.elapsedRealtime()+15000L)}
 val device:String=prefs.getString("device",null)?:UUID.randomUUID().toString().also{check(prefs.edit().putString("device",it).commit())}
 private fun key(member:String):SecretKey{val alias="cotiz-pin-$member";val ks=KeyStore.getInstance("AndroidKeyStore").apply{load(null)};return ks.getKey(alias,null) as? SecretKey ?: KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256,"AndroidKeyStore").apply{init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY).build())}.generateKey()}
 private fun verifier(member:String,pin:String):ByteArray=Mac.getInstance("HmacSHA256").run{init(key(member));doFinal("cotiz:$member:$device:$pin".toByteArray())}
 fun enrolled(member:String)=prefs.contains("pin:$member")
 fun enroll(member:String,pin:String,minimum:Int){require(minimum in 4..12&&pin.length>=minimum&&pin.length<=12&&pin.all{it in '0'..'9'}&&!enrolled(member));check(prefs.edit().putString("pin:$member",Base64.encodeToString(verifier(member,pin),Base64.NO_WRAP)).commit())}
 fun unlocked(member:String)=prefs.getLong("locked:$member",0)<=System.currentTimeMillis()
 @Synchronized fun verify(member:String,pin:String,maxAttempts:Int,lockMs:Long):Boolean{permit=null;pendingBiometric=null;if(!enrolled(member)||!unlocked(member))return false;require(maxAttempts>0&&lockMs>0);val expected=Base64.decode(prefs.getString("pin:$member",null),Base64.NO_WRAP);val ok=MessageDigest.isEqual(expected,verifier(member,pin));val n=if(ok)0 else prefs.getInt("attempts:$member",0)+1;check(prefs.edit().putInt("attempts:$member",n).putLong("locked:$member",if(!ok&&n%maxAttempts==0)System.currentTimeMillis()+lockMs else 0).commit());if(ok)grant(member);return ok}
 @Synchronized fun remember(member:String,refresh:String){permit=null;pendingBiometric=null;require(refresh.isNotBlank());val old=prefs.getString("remembered",null);vault.save(member,device,"refresh",refresh);check(prefs.edit().putString("remembered",member).commit());if(old!=null&&old!=member)vault.clear(old,device,"refresh")}
 fun rememberedMember():String?=prefs.getString("remembered",null)
 // Per-operation biometric proof: AndroidKeyStore refuses doFinal without system authentication.
 @Synchronized fun beginBiometric(member:String):Cipher?{
  permit=null;pendingBiometric=null
  if(rememberedMember()!=member||!enrolled(member)||!unlocked(member))return null
  return runCatching{
   val alias="cotiz-biometric-$member";val ks=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
   val secret=ks.getKey(alias,null) as? SecretKey ?: KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore").apply{
    val spec=KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true)
    if(android.os.Build.VERSION.SDK_INT>=30)spec.setUserAuthenticationParameters(0,KeyProperties.AUTH_BIOMETRIC_STRONG) else @Suppress("DEPRECATION") spec.setUserAuthenticationValidityDurationSeconds(-1)
    init(spec.build())
   }.generateKey()
   Cipher.getInstance("AES/GCM/NoPadding").apply{init(Cipher.ENCRYPT_MODE,secret)}.also{pendingBiometric=member to it}
  }.getOrNull()
 }
 @Synchronized fun completeBiometric(member:String,cipher:Cipher?):Boolean{
  val expected=pendingBiometric;pendingBiometric=null;permit=null
  if(expected?.first!=member||cipher==null||expected.second!==cipher||rememberedMember()!=member||!unlocked(member))return false
  return runCatching{cipher.doFinal(ByteArray(32).also{SecureRandom().nextBytes(it)});grant(member);true}.getOrDefault(false)
 }
 @Synchronized fun rememberedAfterGate(member:String):Pair<String,String>?{
  val proof=permit;permit=null
  if(proof?.first!=member||SystemClock.elapsedRealtime()>proof.second||rememberedMember()!=member||!unlocked(member))return null
  return vault.load(member,device,"refresh")?.let{member to it}
 }
 @Synchronized fun forget(){permit=null;pendingBiometric=null;prefs.getString("remembered",null)?.let{vault.clear(it,device,"refresh")};check(prefs.edit().remove("remembered").commit())}
}
