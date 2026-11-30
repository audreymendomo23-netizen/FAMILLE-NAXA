package cm.naxa.loyable
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import kotlinx.coroutines.*
import org.json.JSONObject
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec
import javax.crypto.spec.GCMParameterSpec
internal object OwnerArchive {
 private const val magic="LOYABLE-CORE-1"
 private const val iterations=600000
 private fun key(password:String,salt:ByteArray):SecretKeySpec {require(password.length in 12..256);val spec=PBEKeySpec(password.toCharArray(),salt,iterations,256);return try{SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded,"AES")}finally{spec.clearPassword()}}
 private fun b64(x:ByteArray)=Base64.encodeToString(x,Base64.NO_WRAP)
 private fun unb64(x:String)=Base64.decode(x,Base64.DEFAULT)
 private fun valid(x:JSONObject):JSONObject {require(x.getInt("format")==1&&x.getString("coverage")=="core_ledger_only"&&x.getString("organization").matches(Regex("[0-9a-fA-F-]{36}"))&&x.getString("digest").matches(Regex("[a-f0-9]{64}")));val records=x.getJSONObject("records");val names=listOf("units","buildings","leases","dues","payments","charges","deposits","receipts","discharges","advance_allocations","advances");require(records.length()==names.size&&names.all{records.optJSONArray(it)!=null});return x}
 fun seal(x:JSONObject,password:String):ByteArray{val raw=valid(x).toString().toByteArray(Charsets.UTF_8);require(raw.size<=9*1024*1024);val salt=ByteArray(16).also{SecureRandom().nextBytes(it)};val iv=ByteArray(12).also{SecureRandom().nextBytes(it)};val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key(password,salt),GCMParameterSpec(128,iv));cipher.updateAAD(magic.toByteArray());return JSONObject().put("format",magic).put("kdf","PBKDF2-SHA256").put("iterations",iterations).put("salt",b64(salt)).put("iv",b64(iv)).put("ciphertext",b64(cipher.doFinal(raw))).toString().toByteArray(Charsets.UTF_8)}
 fun open(raw:ByteArray,password:String):JSONObject{require(raw.size<=15000000);val a=JSONObject(raw.toString(Charsets.UTF_8));require(a.getString("format")==magic&&a.getString("kdf")=="PBKDF2-SHA256"&&a.getInt("iterations")==iterations);val salt=unb64(a.getString("salt"));val iv=unb64(a.getString("iv"));val bytes=unb64(a.getString("ciphertext"));require(salt.size==16&&iv.size==12&&bytes.size in 16..(9*1024*1024+16));val c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(password,salt),GCMParameterSpec(128,iv));c.updateAAD(magic.toByteArray());return valid(JSONObject(c.doFinal(bytes).toString(Charsets.UTF_8)))}
}
@Composable internal fun OwnerBackupPanel(api:LoyableAuth,s:NativeSession,locale:String){
 if(s.role!="owner")return
 val context=LocalContext.current;val scope=rememberCoroutineScope()
 fun t(fr:String,en:String,ar:String,ff:String=fr)=when(locale){"en"->en;"ar"->ar;"ff-CM"->ff;else->fr}
 var password by remember{mutableStateOf("")};var confirmation by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")};var preview by remember{mutableStateOf("")};var encrypted by remember{mutableStateOf<ByteArray?>(null)};var media by remember{mutableStateOf<JSONObject?>(null)};var restoreConfirm by remember{mutableStateOf(false)}
 fun run(block:suspend ()->Unit){if(busy)return;busy=true;msg="";scope.launch{try{block()}catch(e:CancellationException){throw e}catch(_:Exception){msg=t("Opération non confirmée.","Operation not confirmed.","لم يتم تأكيد العملية","Gollal tabbitinaaka.")}finally{password="";confirmation="";busy=false}}}
 val save=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")){uri->val data=encrypted;encrypted=null;if(uri!=null&&data!=null)run{withContext(Dispatchers.IO){requireNotNull(context.contentResolver.openOutputStream(uri)).use{it.write(data)}};msg=t("Archive chiffrée enregistrée dans le fournisseur choisi.","Encrypted archive saved to selected provider.","تم حفظ الأرشيف المشفر","Dannditol suuɗiingol danndaama e nokku cuɓaaɗo.")} }
 val open=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->if(uri!=null)run{preview="";media=null;restoreConfirm=false;val p=password;val x=withContext(Dispatchers.IO){val raw=requireNotNull(context.contentResolver.openInputStream(uri)).use{stream->val out=java.io.ByteArrayOutputStream();val buf=ByteArray(8192);while(true){val n=stream.read(buf);if(n<0)break;require(out.size()+n<=15000000);out.write(buf,0,n)};out.toByteArray()};OwnerArchive.open(raw,p)};val r=withContext(Dispatchers.IO){api.transverse(s,"n6_backup_compare",JSONObject().put("organization",x.getString("organization")).put("digest",x.getString("digest")))};media=x.optJSONObject("media")?.takeIf{it.optString("organization")==x.getString("organization")};val rows=x.getJSONObject("records");preview=x.getString("created_at")+"\n"+rows.keys().asSequence().joinToString("\n"){it+": "+rows.getJSONArray(it).length()}+"\n"+if(r.optBoolean("same"))t("Empreinte identique. Aucune écriture.","Same fingerprint. No write.","بصمة مطابقة","Maandere wootere. Winndugol alaa.")else t("État différent : restauration bloquée.","Different state: restore blocked.","الاستعادة محظورة","Keɓe ceerti: artirgol haɗaama.")}}
 Text(t("Registre principal et pièces N6 autorisées. Choisissez Drive dans le sélecteur Android s’il est installé.","Core ledger and authorized N6 attachments. Choose Drive in Android picker if installed.","السجل الأساسي فقط، اختر Drive إن كان مثبتاً","Deftere mawnde e ɗereeji N6 yamiraaɗi. Suɓo Drive e Android so ena woodi."))
 OutlinedTextField(password,{password=it.take(256)},enabled=!busy,label={Text(t("Phrase secrète","Passphrase","عبارة المرور","Kelme suuɗiiɗe"))},visualTransformation=PasswordVisualTransformation())
 OutlinedTextField(confirmation,{confirmation=it.take(256)},enabled=!busy,label={Text(t("Confirmer","Confirm","تأكيد","Tabbitin"))},visualTransformation=PasswordVisualTransformation())
 Button(enabled=!busy&&password.length>=12&&password==confirmation,onClick={val p=password;run{encrypted=withContext(Dispatchers.IO){val snap=api.transverse(s,"n6_backup_snapshot");val attachments=api.transverse(s,"n6_backup_media_export");require(attachments.getString("organization")==snap.getString("organization"));OwnerArchive.seal(snap.put("media",attachments),p)};save.launch("LOYABLE-"+java.time.LocalDate.now()+".lybackup")}}){Text(t("Créer l’archive chiffrée","Create encrypted archive","إنشاء أرشيف مشفر","Sos dannditol suuɗiingol"))}
 Button(enabled=!busy&&password.length>=12,onClick={open.launch(arrayOf("application/json","application/octet-stream"))}){Text(t("Choisir et vérifier une archive","Choose and verify archive","اختيار الأرشيف والتحقق","Suɓo, ƴeewto dannditol"))}
 if(preview.isNotBlank())Text(preview);media?.let{m->Text(t("Pièces autorisées : ","Authorized attachments: ","المرفقات المصرح بها: ","Ɗereeji yamiraaɗi: ")+m.getJSONArray("items").length());TextButton(enabled=!busy,onClick={restoreConfirm=!restoreConfirm}){Text(t("Confirmer la restauration des pièces manquantes","Confirm missing attachment recovery","تأكيد استعادة المرفقات المفقودة","Tabbitin artirgol ɗereeji ɗi ngalaa")+if(restoreConfirm)" ✓" else "")};Button(enabled=!busy&&restoreConfirm,onClick={run{val out=withContext(Dispatchers.IO){api.transverse(s,"n6_backup_media_restore",JSONObject(m.toString()).put("confirmed",true))};msg=t("Restaurées / ignorées : ","Restored / skipped: ","المستعادة / المتخطاة: ","Artiraaɗi / accaaɗi: ")+out.optInt("restored")+" / "+out.optInt("skipped");media=null;restoreConfirm=false}}){Text(t("Restaurer","Restore","استعادة","Artir"))}};if(msg.isNotBlank())Text(msg)
}
