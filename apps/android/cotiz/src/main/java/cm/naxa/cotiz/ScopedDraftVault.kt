package cm.naxa.cotiz
// Adaptation du SessionVault ZIPPLE e27e9e5a (AES/GCM, Android Keystore). Pas de données KYC.
import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
internal class ScopedDraftVault(context:Context){
 private val preferences=context.getSharedPreferences("cotiz_b1_drafts",Context.MODE_PRIVATE)
 private val alias="cotiz-b1-drafts-v1"
 @Synchronized private fun key():SecretKey{val store=KeyStore.getInstance("AndroidKeyStore").apply{load(null)};return store.getKey(alias,null) as? SecretKey ?: KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore").apply{init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build())}.generateKey()}
 private fun scope(member:String,device:String,draft:String):String{require(listOf(member,device,draft).all{it.matches(Regex("[A-Za-z0-9_-]{1,100}"))});return "cotiz:$member:$device:$draft"}
 fun save(member:String,device:String,draft:String,body:String){val s=scope(member,device,draft);val c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());c.updateAAD(s.toByteArray());check(preferences.edit().putString(s,Base64.encodeToString(c.iv+c.doFinal(body.toByteArray(Charsets.UTF_8)),Base64.NO_WRAP)).commit())}
 fun load(member:String,device:String,draft:String):String?=runCatching{val s=scope(member,device,draft);val raw=Base64.decode(preferences.getString(s,null)?:return null,Base64.NO_WRAP);val c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(),GCMParameterSpec(128,raw.copyOfRange(0,12)));c.updateAAD(s.toByteArray());c.doFinal(raw.copyOfRange(12,raw.size)).toString(Charsets.UTF_8)}.getOrNull()
 fun clear(member:String,device:String,draft:String){check(preferences.edit().remove(scope(member,device,draft)).commit())}
}
