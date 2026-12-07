package cm.naxa.loyable

import android.content.Context
import android.util.Base64
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.*
import org.json.JSONObject
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec
import javax.crypto.spec.GCMParameterSpec

internal object OfflineSummaryCodec {
 const val TTL=86400000L
 private const val KEY="loyable-offline-summary-v1"
 private val fields=setOf("version","created","expires","sites","units","leases","dues","balance")
 fun project(data:JSONObject,s:NativeSession,now:Long=System.currentTimeMillis()):JSONObject{
  require(s.role=="owner"&&!s.mustChange&&s.expiresAt>now)
  val dues=data.getJSONArray("dues");var balance=0L
  for(i in 0 until dues.length()){val raw=dues.getJSONObject(i).get("balance");require(raw is Number||raw is String&&raw.matches(Regex("[0-9]+")));val n=raw.toString().toLong();require(n>=0);balance=Math.addExact(balance,n)}
  return JSONObject().put("version",1).put("created",now).put("expires",minOf(s.expiresAt,now+TTL)).put("sites",data.getJSONArray("sites").length()).put("units",data.getJSONArray("units").length()).put("leases",data.getJSONArray("leases").length()).put("dues",dues.length()).put("balance",balance)
 }
 private fun check(v:JSONObject,now:Long):JSONObject{
  require(v.keys().asSequence().toSet()==fields&&v.getInt("version")==1)
  for(f in fields){val n=v.get(f);require(n is Number&&n.toString().toLong()>=0)}
  val created=v.getLong("created");val expires=v.getLong("expires");require(created<=now&&expires>now&&expires>created&&expires-created<=TTL);return v
 }
 private fun key(p:String,salt:ByteArray):SecretKeySpec{require(p.length in 12..128);val spec=PBEKeySpec(p.toCharArray(),salt,600000,256);return try{SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded,"AES")}finally{spec.clearPassword()}}
 private fun b64(b:ByteArray)=Base64.encodeToString(b,Base64.NO_WRAP)
 private fun bytes(s:String)=Base64.decode(s,Base64.NO_WRAP)
 fun seal(v:JSONObject,p:String,now:Long=System.currentTimeMillis()):String{
  check(v,now);val random=SecureRandom();val salt=ByteArray(16).also(random::nextBytes);val iv=ByteArray(12).also(random::nextBytes)
  val c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key(p,salt),GCMParameterSpec(128,iv));c.updateAAD(KEY.toByteArray())
  return JSONObject().put("version",1).put("salt",b64(salt)).put("iv",b64(iv)).put("cipher",b64(c.doFinal(v.toString().toByteArray()))).toString()
 }
 fun open(raw:String,p:String,now:Long=System.currentTimeMillis()):JSONObject{
  require(raw.length<=4096);val e=JSONObject(raw);require(e.getInt("version")==1&&e.keys().asSequence().toSet()==setOf("version","salt","iv","cipher"))
  val salt=bytes(e.getString("salt"));val iv=bytes(e.getString("iv"));val b=bytes(e.getString("cipher"));require(salt.size==16&&iv.size==12&&b.size in 16..2048)
  val c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(p,salt),GCMParameterSpec(128,iv));c.updateAAD(KEY.toByteArray());return check(JSONObject(String(c.doFinal(b))),now)
 }
}
internal class OfflineSummaryStore(context:Context){
 private val pref=context.getSharedPreferences("loyable_offline_summary_v1",Context.MODE_PRIVATE)
 fun has()=pref.contains("copy")
 fun clear(){synchronized(lock){generation++;check(pref.edit().remove("copy").commit())}}
 fun ticket():Long=synchronized(lock){++generation}
 fun save(data:JSONObject,s:NativeSession,p:String,g:Long=ticket()):JSONObject{val v=OfflineSummaryCodec.project(data,s);val raw=OfflineSummaryCodec.seal(v,p);synchronized(lock){check(g==generation&&v.getLong("expires")>System.currentTimeMillis());check(pref.edit().putString("copy",raw).commit())};return v}
 fun read(p:String):JSONObject{val pair=synchronized(lock){generation to requireNotNull(pref.getString("copy",null))};val v=OfflineSummaryCodec.open(pair.second,p);synchronized(lock){check(pair.first==generation&&pair.second==pref.getString("copy",null))};return v}
 private companion object{val lock=Any();var generation=0L}
}
@Composable internal fun OfflineSummaryPanel(api:LoyableAuth,s:NativeSession?,locale:String){
 val context=LocalContext.current;val store=remember(context){OfflineSummaryStore(context.applicationContext)};val scope=rememberCoroutineScope()
 val t=when(locale){"en"->listOf("Offline summary","Encrypted local copy, read-only. Data may be stale. Reconnect for transactions.","Local passphrase (12 characters minimum)","Save summary","Open local copy","Delete copy","Copy unavailable, expired or incorrect passphrase.","Data as of","Sites","Units","Leases","Dues","Outstanding balance","Close copy");"ar"->listOf("ملخص دون اتصال","نسخة مشفرة للقراءة فقط. قد تكون البيانات قديمة.","عبارة مرور محلية (12 حرفًا على الأقل)","حفظ الملخص","فتح النسخة","حذف النسخة","النسخة غير متاحة","البيانات بتاريخ","المواقع","الوحدات","العقود","الاستحقاقات","الرصيد","إغلاق النسخة");else->listOf("Synthèse hors connexion","Copie locale chiffrée, en lecture seule. Les données peuvent être anciennes. Reconnectez-vous pour toute opération métier.","Phrase secrète locale (12 caractères minimum, distincte du mot de passe)","Enregistrer la synthèse","Ouvrir la copie locale","Effacer la copie","Copie indisponible, expirée ou phrase incorrecte.","Données au","Sites","Logements","Baux","Échéances","Solde des échéances","Fermer la copie")}
 var exists by remember{mutableStateOf(store.has())};var pass by remember{mutableStateOf("")};var value by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)}
 LaunchedEffect(value){val v=value?:return@LaunchedEffect;delay((v.getLong("expires")-System.currentTimeMillis()).coerceAtLeast(0));value=null}
 if(s==null&&!exists)return
 fun run(save:Boolean){if(busy||pass.length<12)return;val p=pass;pass="";busy=true;error=false;value=null;scope.launch{try{val v=withContext(Dispatchers.IO){if(save){val active=requireNotNull(s);val ticket=store.ticket();val data=api.property(active,"list");ensureActive();store.save(data,active,p,ticket)}else store.read(p)};value=v;exists=true}catch(e:CancellationException){throw e}catch(_:Exception){error=true}finally{busy=false}}}
 Text(t[0],style=MaterialTheme.typography.titleLarge);Text(t[1]);OutlinedTextField(pass,{pass=it.take(128)},enabled=!busy,label={Text(t[2])},visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth().testTag("offline-passphrase"))
 if(s!=null)Button(onClick={run(true)},enabled=!busy&&pass.length>=12,modifier=Modifier.fillMaxWidth()){Text(t[3])}
 if(exists){Button(onClick={run(false)},enabled=!busy&&pass.length>=12,modifier=Modifier.fillMaxWidth()){Text(t[4])};OutlinedButton(onClick={store.clear();exists=false;value=null;pass=""},enabled=!busy,modifier=Modifier.fillMaxWidth()){Text(t[5])}}
 if(error)Text(t[6],color=MaterialTheme.colorScheme.error)
 value?.let{v->Text(t[7]+" "+java.text.DateFormat.getDateTimeInstance().format(java.util.Date(v.getLong("created"))));listOf("sites","units","leases","dues","balance").forEachIndexed{i,k->Text(t[8+i]+" : "+v.getLong(k)+(if(k=="balance")" FCFA" else ""))};OutlinedButton(onClick={value=null}){Text(t[13])}}
}
