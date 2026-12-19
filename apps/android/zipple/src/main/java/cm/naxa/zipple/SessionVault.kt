package cm.naxa.zipple

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Stores a refresh token only when the user explicitly enables
 * "Rester connecté". The AES key is non-exportable and lives in Android Keystore.
 * Passwords are never persisted.
 */
class SessionVault(context: Context) {
    private val preferences = context.getSharedPreferences("zipple_secure_session", Context.MODE_PRIVATE)
    private val pendingPayments = context.getSharedPreferences("zipple_secure_split_payments", Context.MODE_PRIVATE)
    fun savePendingSplit(scope:String,body:String,request:String){val envelope=org.json.JSONObject().put("scope",scope).put("body",body).put("request",request);check(pendingPayments.edit().putString(scope,encrypt(envelope.toString())).commit())}
    fun loadPendingSplit(scope:String):Pair<String,String>?{val value=pendingPayments.getString(scope,null)?:return null;val envelope=org.json.JSONObject(checkNotNull(decrypt(value)));check(envelope.getString("scope")==scope);return envelope.getString("body") to envelope.getString("request")}
    fun clearPendingSplit(scope:String){check(pendingPayments.edit().remove(scope).commit())}

    private val dossiers=context.getSharedPreferences("zipple_finance_v1", Context.MODE_PRIVATE)
    internal fun saveFinance(key:String,body:String){
        val record=org.json.JSONObject().put("key",key).put("body",body)
        check(dossiers.edit().putString(key,encrypt(record.toString())).commit())
    }
    internal fun readFinance(key:String):String?{
        val value=dossiers.getString(key,null)?:return null
        val record=org.json.JSONObject(checkNotNull(decrypt(value)))
        check(record.getString("key")==key)
        return record.getString("body")
    }
    internal fun clearFinance(key:String){check(dossiers.edit().remove(key).commit())}
    private val orderDrafts=context.getSharedPreferences("zipple_secure_order_drafts",Context.MODE_PRIVATE)
    internal fun saveOrderDraft(scope:String,body:String){check(orderDrafts.edit().putString(scope,encrypt(org.json.JSONObject().put("scope",scope).put("body",body).toString())).commit())}
    internal fun loadOrderDraft(scope:String):String?{val value=orderDrafts.getString(scope,null)?:return null;val row=org.json.JSONObject(checkNotNull(decrypt(value)));check(row.getString("scope")==scope);return row.getString("body")}
    internal fun clearOrderDraft(scope:String){check(orderDrafts.edit().remove(scope).commit())}

    fun save(refreshToken: String) {
        require(refreshToken.length >= 20)
        check(preferences.edit().putString("refresh", encrypt(refreshToken)).commit())
    }

    fun loadRefreshToken(): String? = preferences.getString("refresh", null)?.let(::decrypt)



    fun clear() {
        preferences.edit().clear().apply()
    }

    private fun encrypt(value: String): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        val payload = cipher.iv + encrypted
        return Base64.encodeToString(payload, Base64.NO_WRAP)
    }

    private fun decrypt(value: String): String? = runCatching {
        val payload = Base64.decode(value, Base64.NO_WRAP)
        val iv = payload.copyOfRange(0, 12)
        val encrypted = payload.copyOfRange(12, payload.size)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(128, iv))
        String(cipher.doFinal(encrypted), Charsets.UTF_8)
    }.getOrNull()

    private fun getOrCreateKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = store.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build()
        )
        return generator.generateKey()
    }

    private companion object {
        const val KEY_ALIAS = "zipple-session-v1"
    }
}
