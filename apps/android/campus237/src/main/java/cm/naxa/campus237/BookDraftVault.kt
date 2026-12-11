package cm.naxa.campus237

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import cm.naxa.duo.offline.OutboxScope
import org.json.JSONObject
import org.json.JSONArray

// Encrypted draft only: no session token, message, photo, reservation or payment evidence.
class BookDraftVault(context: Context,private val clock:()->Long=System::currentTimeMillis) {
    private val prefs=context.applicationContext.getSharedPreferences("campus_books_drafts_v1",Context.MODE_PRIVATE)
    private val alias="campus_books_draft_key_v1"
    private fun key(): SecretKey {
        val ks=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
        (ks.getKey(alias,null) as? SecretKey)?.let{return it}
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore").apply{
            init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }
    private fun binding(scope: OutboxScope)=MessageDigest.getInstance("SHA-256").digest(scope.toString().toByteArray(Charsets.UTF_8)).joinToString(""){"%02x".format(it)}
    private fun normalize(d:JSONObject):JSONObject {
        val year=d.getString("yearId");require(BookNativePolicy.reference(year))
        val mode=d.getString("mode");require(mode in BookNativePolicy.modes)
        val price=d.getString("price");require(Regex("^[0-9]{0,16}$").matches(price))
        val items=d.getJSONArray("items");val wanted=d.getJSONArray("wanted")
        require(items.length()<=40&&wanted.length()<=40)
        val normalized=JSONArray();val seen=mutableSetOf<String>()
        for(i in 0 until items.length()){
            val raw=items.get(i)
            val ref=if(raw is JSONObject)raw.getString("catalogueId") else raw as? String?:error("DRAFT")
            require(BookNativePolicy.reference(ref)&&seen.add(ref))
            val detail=if(raw is JSONObject)BookItemCondition.from(raw) else BookItemCondition(d.optString("condition","good"))
            normalized.put(detail.json(ref))
        }
        val wishes=(0 until wanted.length()).map{wanted.getString(it)}
        require(wishes.all(BookNativePolicy::reference)&&wishes.distinct().size==wishes.size)
        return JSONObject().put("yearId",year).put("mode",mode).put("price",price).put("network",d.getBoolean("network")).put("allowPartial",mode=="barter"&&d.optBoolean("allowPartial")).put("items",normalized).put("wanted",JSONArray(wishes))
    }
    fun save(scope:OutboxScope,draft:JSONObject){
        require(draft.toString().toByteArray(Charsets.UTF_8).size<=15500)
        val created=clock();require(created>0&&created<=Long.MAX_VALUE-604800000L)
        val safe=normalize(draft)
        val data=JSONObject().put("v",1).put("createdAt",created).put("expiresAt",created+604800000L).put("draft",safe).toString().toByteArray(Charsets.UTF_8);require(data.size<=16000)
        val name=binding(scope);val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key());cipher.updateAAD(name.toByteArray())
        check(prefs.edit().putString(name,Base64.encodeToString(cipher.iv+cipher.doFinal(data),Base64.NO_WRAP)).commit())
    }
    fun load(scope:OutboxScope):JSONObject?=try{
        val name=binding(scope);val raw=prefs.getString(name,null)?.let{Base64.decode(it,Base64.NO_WRAP)}
        if(raw==null||raw.size !in 29..16100)null else {
            val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,key(),GCMParameterSpec(128,raw.copyOfRange(0,12)));cipher.updateAAD(name.toByteArray());val envelope=JSONObject(String(cipher.doFinal(raw.copyOfRange(12,raw.size)),Charsets.UTF_8));val created=envelope.optLong("createdAt",-1);val expires=envelope.optLong("expiresAt",-1);val now=clock()
            if(envelope.optInt("v")!=1||created<=0||created>now||expires-created!=604800000L||expires<=now){clear(scope);null}else envelope.optJSONObject("draft")?.let(::normalize)
        }
    }catch(_:Exception){clear(scope);null}
    fun clear(scope:OutboxScope){check(prefs.edit().remove(binding(scope)).commit())}
}
