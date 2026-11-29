package cm.naxa.loyable

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.security.KeyStore
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal data class DraftAttachment(val name:String,val type:String,val bytes:ByteArray)
internal data class TenantDraft(val text:String="",val attachment:DraftAttachment?=null)
internal class PrivateDraftStore(private val context:Context){
 private fun scope(s:NativeSession):String{require(s.role=="tenant"&&!s.mustChange&&s.legalAccepted&&s.discoveryCompleted&&s.tourCompleted&&s.expiresAt>System.currentTimeMillis());return JSONObject().put("org",s.org).put("member",s.member).put("device",s.device).toString()}
 private fun id(scope:String)=MessageDigest.getInstance("SHA-256").digest(scope.toByteArray()).joinToString(""){"%02x".format(it.toInt() and 255)}
 private fun file(scope:String)=File(context.noBackupFilesDir,"ly-draft-"+id(scope))
 private fun key(scope:String):SecretKey{
  val alias="loyable-private-draft-"+id(scope)
  val ks=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
  return (ks.getKey(alias,null) as? SecretKey)?:KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore").apply{init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build())}.generateKey()
 }
 fun save(s:NativeSession,d:TenantDraft){
  val scope=scope(s);require(d.text.length<=4000);val a=d.attachment
  require(a==null||a.type in types&&a.bytes.size in 1..MAX&&a.name.length<=120)
  val meta=JSONObject().put("text",d.text).put("name",a?.name?:JSONObject.NULL).put("type",a?.type?:JSONObject.NULL).toString().toByteArray()
  val bytes=java.nio.ByteBuffer.allocate(4+meta.size+(a?.bytes?.size?:0)).putInt(meta.size).put(meta).put(a?.bytes?:byteArrayOf()).array()
  val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key(scope));cipher.updateAAD(scope.toByteArray())
  val atom=android.util.AtomicFile(file(scope));val out=atom.startWrite();try{out.write(cipher.iv+cipher.doFinal(bytes));atom.finishWrite(out)}catch(e:Exception){atom.failWrite(out);throw e}
 }
 fun load(s:NativeSession):TenantDraft{
  val scope=scope(s);val atom=android.util.AtomicFile(file(scope));if(!file(scope).exists())return TenantDraft()
  val raw=atom.readFully();val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,key(scope),GCMParameterSpec(128,raw.copyOfRange(0,12)));cipher.updateAAD(scope.toByteArray())
  val buf=java.nio.ByteBuffer.wrap(cipher.doFinal(raw.copyOfRange(12,raw.size)));val n=buf.int;require(n in 1..30000&&n<=buf.remaining());val m=ByteArray(n);buf.get(m);val j=JSONObject(String(m));val rest=ByteArray(buf.remaining());buf.get(rest)
  val a=if(j.isNull("name"))null else DraftAttachment(j.getString("name"),j.getString("type"),rest)
  require(j.getString("text").length<=4000&&(a==null||a.type in types&&a.bytes.size in 1..MAX));return TenantDraft(j.getString("text"),a)
 }
 fun delete(s:NativeSession){val scope=scope(s);android.util.AtomicFile(file(scope)).delete();KeyStore.getInstance("AndroidKeyStore").apply{load(null);deleteEntry("loyable-private-draft-"+id(scope))}}
 companion object{const val MAX=2*1024*1024;val types=setOf("application/pdf","image/jpeg","image/png")}
}
@Composable internal fun PrivateDraftPanel(s:NativeSession,locale:String){
 val t=when(locale){"en"->listOf("Private draft","Description","Private PDF or image (2 MB max)","Save on this device","Delete draft","Saved on this device — not transmitted","Remove attachment","Draft unavailable");"ff-CM"->listOf("Ɓatakuru suturo","Sifagol","PDF walla natal (2 MB)","Danndu e kaɓirgol","Momtu","Danndaama e kaɓirgol — neldaaka","Ittu ɓatakuru","Heɓotaako");else->listOf("Brouillon privé","Description du signalement","PDF ou image privé (2 Mo maximum)","Enregistrer sur cet appareil","Supprimer le brouillon","Enregistré sur cet appareil — non transmis","Retirer la pièce jointe","Brouillon indisponible")}
 val context=LocalContext.current;val store=remember(context){PrivateDraftStore(context.applicationContext)};val scope=rememberCoroutineScope()
 var d by remember{mutableStateOf(TenantDraft())};var busy by remember{mutableStateOf(true)};var saved by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)}
 LaunchedEffect(s.org,s.member,s.device){withContext(Dispatchers.Main.immediate){try{d=withContext(Dispatchers.IO){store.load(s)};saved=d.text.isNotBlank()||d.attachment!=null}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(_:Exception){error=true}finally{busy=false}}}
 val picker=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->if(uri!=null){busy=true;scope.launch(Dispatchers.Main.immediate){try{val a=withContext(Dispatchers.IO){val type=context.contentResolver.getType(uri)?:kotlin.error("type");require(type in PrivateDraftStore.types);val bytes=context.contentResolver.openInputStream(uri)?.use{input->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(8192);while(true){val n=input.read(buf);if(n<0)break;require(out.size()+n<=PrivateDraftStore.MAX);out.write(buf,0,n)};out.toByteArray()}?:kotlin.error("file");require(bytes.size in 1..PrivateDraftStore.MAX);DraftAttachment("Document."+when(type){"application/pdf"->"pdf";"image/png"->"png";else->"jpg"},type,bytes)};d=d.copy(attachment=a);saved=false;error=false}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(_:Exception){error=true}finally{busy=false}}}}
 fun run(remove:Boolean){if(busy)return;busy=true;error=false;scope.launch(Dispatchers.Main.immediate){try{val draft=d;withContext(Dispatchers.IO){if(remove)store.delete(s) else store.save(s,draft)};if(remove)d=TenantDraft();saved=!remove}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(_:Exception){error=true}finally{busy=false}}}
 Text(t[0],style=MaterialTheme.typography.titleLarge);OutlinedTextField(d.text,{d=d.copy(text=it.take(4000));saved=false},label={Text(t[1])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("private-draft-text"));Button(enabled=!busy,onClick={picker.launch(PrivateDraftStore.types.toTypedArray())}){Text(t[2])}
 d.attachment?.let{Text(it.name);Button(enabled=!busy,onClick={d=d.copy(attachment=null);saved=false}){Text(t[6])}}
 Button(enabled=!busy&&(d.text.isNotBlank()||d.attachment!=null),onClick={run(false)}){Text(t[3])};Button(enabled=!busy,onClick={run(true)}){Text(t[4])};if(saved)Text(t[5]);if(error)Text(t[7],color=MaterialTheme.colorScheme.error)
}
