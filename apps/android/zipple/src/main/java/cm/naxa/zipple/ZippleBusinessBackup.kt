package cm.naxa.zipple
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import kotlinx.coroutines.*
import org.json.JSONObject
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec
internal object ZippleBusinessArchive {
 private const val MAGIC="ZIPPLE-SITE-BUSINESS-1"
 private const val ITER=600000
 private const val MAX=10000000
 private val uuid=Regex("[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}")
 private fun b64(b:ByteArray)=Base64.encodeToString(b,Base64.NO_WRAP)
 private fun bytes(s:String,max:Int):ByteArray{require(s.isNotEmpty()&&s.length<=((max+2)/3)*4&&s.length%4==0&&s.matches(Regex("[A-Za-z0-9+/]+={0,2}")));return Base64.decode(s,Base64.DEFAULT).also{require(it.size<=max)}}
 private fun key(p:String,s:ByteArray):SecretKeySpec{require(p.length in 12..256);val spec=PBEKeySpec(p.toCharArray(),s,ITER,256);return try{SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded,"AES")}finally{spec.clearPassword()}}
 fun validate(a:JSONObject):JSONObject{require(a.getInt("format")==1&&a.getString("coverage")=="zipple_site_business_v1"&&listOf("organization","site","manifest_id").all{uuid.matches(a.getString(it))});val raw=a.getString("records_text").toByteArray(Charsets.UTF_8);require(raw.size<=5000000&&evidenceHash(raw)==a.getString("digest"));return a}
 fun seal(a:JSONObject,p:String):ByteArray{val raw=validate(a).toString().toByteArray(Charsets.UTF_8);require(raw.size<=MAX);val salt=ByteArray(16).also{SecureRandom().nextBytes(it)};val iv=ByteArray(12).also{SecureRandom().nextBytes(it)};val c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key(p,salt),GCMParameterSpec(128,iv));c.updateAAD(MAGIC.toByteArray());return JSONObject().put("format",MAGIC).put("kdf","PBKDF2-SHA256").put("iterations",ITER).put("salt",b64(salt)).put("iv",b64(iv)).put("ciphertext",b64(c.doFinal(raw))).toString().toByteArray(Charsets.UTF_8)}
 fun open(raw:ByteArray,p:String):JSONObject{require(raw.size<=14000000);val x=JSONObject(raw.toString(Charsets.UTF_8));require(x.getString("format")==MAGIC&&x.getString("kdf")=="PBKDF2-SHA256"&&x.getInt("iterations")==ITER);val salt=bytes(x.getString("salt"),16);val iv=bytes(x.getString("iv"),12);require(salt.size==16&&iv.size==12);val c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(p,salt),GCMParameterSpec(128,iv));c.updateAAD(MAGIC.toByteArray());return validate(JSONObject(c.doFinal(bytes(x.getString("ciphertext"),MAX+16)).toString(Charsets.UTF_8)))}
}
@Composable internal fun ZippleBusinessBackup(api:ZippleBusiness,session:Session,site:String,en:Boolean){
 if(session.role!="promoteur"||!session.permits(site))return
 val t:(String,String)->String={fr,eng->if(en)eng else fr};val ctx=LocalContext.current;val scope=rememberCoroutineScope()
 var password by remember{mutableStateOf("")};var confirm by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var pending by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")};var raw by remember{mutableStateOf<ByteArray?>(null)};var encrypted by remember{mutableStateOf<ByteArray?>(null)};var archive by remember{mutableStateOf<JSONObject?>(null)};var plan by remember{mutableStateOf<JSONObject?>(null)};var ack by remember{mutableStateOf(false)}
 fun clear(){raw=null;archive=null;plan=null;ack=false;password="";confirm=""}
 fun run(block:suspend()->Unit){if(busy||pending)return;busy=true;msg="";scope.launch{try{block()}catch(c:CancellationException){throw c}catch(_:Exception){msg=t("Opération non confirmée","Operation unconfirmed")}finally{password="";confirm="";busy=false}}}
 suspend fun call(action:String,payload:JSONObject=JSONObject())=api.call(session,site,action,payload) as? JSONObject?:error("UNCONFIRMED")
 fun reason(r:String)=when(r){"newer_or_changed_data"->t("Données nouvelles ou modifiées : aucune écriture.","New or changed data: no writes.");"operational_reconciliation_required"->t("Opérations à rapprocher : aucune écriture.","Operations need reconciliation: no writes.");else->t("Restauration non autorisée.","Restore not allowed.")}
 val saver=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")){uri->pending=false;val b=encrypted;encrypted=null;if(uri!=null&&b!=null)run{withContext(Dispatchers.IO){requireNotNull(ctx.contentResolver.openOutputStream(uri)).use{it.write(b)}};msg=t("Archive métier chiffrée enregistrée","Encrypted business archive saved")}}
 val picker=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->pending=false;if(uri!=null)run{clear();raw=withContext(Dispatchers.IO){requireNotNull(ctx.contentResolver.openInputStream(uri)).use{stream->val out=java.io.ByteArrayOutputStream();val b=ByteArray(8192);while(true){val n=stream.read(b);if(n<0)break;require(out.size()+n<=14000000);out.write(b,0,n)};out.toByteArray()}};msg=t("Archive sélectionnée","Archive selected")}}
 val enabled=!busy&&!pending
 Text(t("Archive du registre métier","Business ledger archive"),style=MaterialTheme.typography.titleMedium)
 Text(t("Archive chiffrée du site. Réintégration des référentiels autorisés uniquement ; les opérations manquantes nécessitent un rapprochement.","Encrypted site archive. Restore authorized master records only; missing operations require reconciliation."))
 OutlinedTextField(password,{password=it.take(256)},label={Text(t("Mot de passe du registre (12 caractères minimum)","Ledger password (12 characters minimum)"))},visualTransformation=PasswordVisualTransformation(),enabled=enabled,modifier=Modifier.fillMaxWidth())
 OutlinedTextField(confirm,{confirm=it.take(256)},label={Text(t("Confirmer le mot de passe du registre","Confirm ledger password"))},visualTransformation=PasswordVisualTransformation(),enabled=enabled,modifier=Modifier.fillMaxWidth())
 Button(enabled=enabled&&password.length>=12&&password==confirm,onClick={run{archive=null;plan=null;ack=false;val a=call("business_backup_snapshot");encrypted=withContext(Dispatchers.Default){ZippleBusinessArchive.seal(a,password)};pending=true;try{saver.launch("zipple-registre.zipple.json")}catch(e:Exception){pending=false;encrypted=null;throw e}}}){Text(t("Enregistrer le registre chiffré","Save encrypted ledger"))}
 OutlinedButton(enabled=enabled,onClick={pending=true;try{picker.launch(arrayOf("application/json","application/octet-stream"))}catch(_:Exception){pending=false;msg=t("Fichier indisponible","File unavailable")}}){Text(t("Choisir une archive du registre","Choose ledger archive"))}
 Button(enabled=enabled&&raw!=null&&password.length>=12,onClick={run{archive=null;plan=null;ack=false;val a=withContext(Dispatchers.Default){ZippleBusinessArchive.open(requireNotNull(raw),password)};plan=call("business_backup_preview",JSONObject().put("archive",a));archive=a}}){Text(t("Prévisualiser la réintégration du registre","Preview ledger restoration"))}
 plan?.let{q->if(q.optBoolean("restore_allowed")){Text(t("Référentiels manquants : ","Missing master records: ")+q.optInt("missing"));if(q.optInt("missing")>0){Row{Checkbox(checked=ack,onCheckedChange={ack=it},enabled=enabled);Text(t("Confirmer les réintégrations autorisées","Confirm authorized restorations"))};Button(enabled=enabled&&ack,onClick={run{val r=call("business_backup_restore",JSONObject().put("archive",requireNotNull(archive)).put("confirmed",true));clear();msg=if(r.optBoolean("restore_allowed"))t("Référentiels réintégrés : ","Master records restored: ")+r.optInt("restored")else reason(r.optString("reason"))}}){Text(t("Réintégrer les référentiels manquants","Restore missing master records"))}}}else Text(reason(q.optString("reason")));OutlinedButton(enabled=enabled,onClick={clear()}){Text(t("Fermer l’aperçu du registre","Close ledger preview"))}}
 if(msg.isNotBlank())Text(msg)
}
