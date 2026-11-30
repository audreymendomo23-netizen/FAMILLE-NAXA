package cm.naxa.zipple
import android.util.Base64
import android.app.Activity
import androidx.activity.result.IntentSenderRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.common.api.Scope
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

// LOYABLE OwnerArchive adapted to the same versioned encrypted ZIPPLE Web format.
internal object ZippleFinanceArchive {
 private const val MAGIC="ZIPPLE-FINANCE-DOCUMENTS-1"
 private const val ITER=600000
 private const val MAX=4194304
 private const val MAX_JSON=6500000
 private val uuid=Regex("[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}")
 private fun b64(b:ByteArray)=Base64.encodeToString(b,Base64.NO_WRAP)
 private fun bytes(s:String,max:Int):ByteArray{require(s.isNotEmpty()&&s.length<=((max+2)/3)*4&&s.length%4==0&&s.matches(Regex("[A-Za-z0-9+/]+={0,2}")));return Base64.decode(s,Base64.DEFAULT).also{require(it.size<=max)}}
 private fun key(p:String,s:ByteArray):SecretKeySpec{require(p.length in 12..256);val spec=PBEKeySpec(p.toCharArray(),s,ITER,256);return try{SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded,"AES")}finally{spec.clearPassword()}}
 private fun validSignature(b:ByteArray,mime:String):Boolean{val prefix=when(mime){"application/pdf"->"%PDF-".toByteArray();"image/jpeg"->byteArrayOf(0xff.toByte(),0xd8.toByte(),0xff.toByte());"image/png"->byteArrayOf(0x89.toByte(),0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a);else->return false};return b.size>=8&&prefix.indices.all{b[it]==prefix[it]}}
 fun validate(a:JSONObject):JSONObject{require(a.getInt("format")==1&&a.getString("coverage")=="finance_documents_only"&&uuid.matches(a.getString("organization"))&&uuid.matches(a.getString("site")));require(runCatching{java.time.Instant.parse(a.getString("created_at"))}.isSuccess||runCatching{java.time.OffsetDateTime.parse(a.getString("created_at"))}.isSuccess);val blocked=a.getInt("blocked_excluded");val rows=a.getJSONArray("documents");require(blocked>=0&&rows.length()+blocked<=200);val seen=mutableSetOf<String>();var total=0;for(i in 0 until rows.length()){val x=rows.getJSONObject(i);require(uuid.matches(x.getString("id"))&&uuid.matches(x.getString("source_id"))&&seen.add(x.getString("id"))&&x.getString("label").trim().length in 1..160&&x.getString("source_kind").isNotBlank()&&x.getBoolean("integrity"));val b=bytes(x.getString("base64"),2097152);total+=b.size;require(total<=MAX&&b.size==x.getInt("size_bytes")&&validSignature(b,x.getString("mime"))&&evidenceHash(b)==x.getString("sha256_hex"))};return a}
 fun seal(a:JSONObject,p:String):ByteArray{val raw=validate(a).toString().toByteArray(Charsets.UTF_8);require(raw.size<=MAX_JSON);val salt=ByteArray(16).also{SecureRandom().nextBytes(it)};val iv=ByteArray(12).also{SecureRandom().nextBytes(it)};val c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key(p,salt),GCMParameterSpec(128,iv));c.updateAAD(MAGIC.toByteArray());return JSONObject().put("format",MAGIC).put("kdf","PBKDF2-SHA256").put("iterations",ITER).put("salt",b64(salt)).put("iv",b64(iv)).put("ciphertext",b64(c.doFinal(raw))).toString().toByteArray(Charsets.UTF_8)}
 fun open(raw:ByteArray,p:String):JSONObject{require(raw.size<=9000000);val x=JSONObject(raw.toString(Charsets.UTF_8));require(x.getString("format")==MAGIC&&x.getString("kdf")=="PBKDF2-SHA256"&&x.getInt("iterations")==ITER);val salt=bytes(x.getString("salt"),16);val iv=bytes(x.getString("iv"),12);require(salt.size==16&&iv.size==12);val c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(p,salt),GCMParameterSpec(128,iv));c.updateAAD(MAGIC.toByteArray());return validate(JSONObject(c.doFinal(bytes(x.getString("ciphertext"),MAX_JSON+16)).toString(Charsets.UTF_8)))}
 data class Plan(val existing:Int,val repair:List<JSONObject>,val unavailable:Int)
 fun plan(a:JSONObject,m:JSONObject):Plan{require(m.getString("coverage")=="finance_documents_only"&&a.getString("organization")==m.getString("organization")&&a.getString("site")==m.getString("site"));val live=mutableMapOf<String,JSONObject>();val current=m.getJSONArray("documents");for(i in 0 until current.length()){val x=current.getJSONObject(i);val id=x.getString("id");require(uuid.matches(id)&&live.put(id,x)==null&&x.get("integrity") is Boolean)};var existing=0;var unavailable=0;val repair=mutableListOf<JSONObject>();val rows=a.getJSONArray("documents");for(i in 0 until rows.length()){val x=rows.getJSONObject(i);val y=live[x.getString("id")];if(y==null||listOf("source_kind","source_id","mime","sha256_hex").any{x.getString(it)!=y.getString(it)})unavailable++ else if(y.getBoolean("integrity"))existing++ else repair.add(x)};return Plan(existing,repair,unavailable)}
}
@Composable internal fun ZippleFinanceBackup(api:ZippleBusiness,session:Session,site:String,en:Boolean){
 if(session.role!="promoteur"||!session.permits(site))return
 val t:(String,String)->String={fr,eng->if(en)eng else fr};val ctx=LocalContext.current;val scope=rememberCoroutineScope()
 var password by remember{mutableStateOf("")};var confirmation by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var pending by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")};var raw by remember{mutableStateOf<ByteArray?>(null)};var sealed by remember{mutableStateOf<ByteArray?>(null)};var archive by remember{mutableStateOf<JSONObject?>(null)};var plan by remember{mutableStateOf<ZippleFinanceArchive.Plan?>(null)};var ack by remember{mutableStateOf(false)}
 var driveToken by remember{mutableStateOf<String?>(null)};var driveFiles by remember{mutableStateOf<List<ZippleFinanceDriveFile>>(emptyList())};var drivePending by remember{mutableStateOf(false)}
 val authorization=remember(ctx){Identity.getAuthorizationClient(ctx)}
 fun clear(){archive=null;plan=null;raw=null;ack=false;password="";confirmation=""}
 fun closeDrive(){driveToken=null;driveFiles=emptyList();clear()}
 fun run(block:suspend()->Unit){if(busy||pending||drivePending)return;busy=true;msg="";scope.launch{try{block()}catch(c:CancellationException){throw c}catch(_:ZippleFinanceDriveExpired){closeDrive();msg=t("Reconnectez Google Drive.","Reconnect Google Drive.")}catch(_:Exception){msg=t("Opération non confirmée","Operation unconfirmed")}finally{password="";confirmation="";busy=false}}}
 suspend fun call(action:String,payload:JSONObject=JSONObject())=api.call(session,site,action,payload)
 val saver=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")){uri->pending=false;val b=sealed;sealed=null;if(uri!=null&&b!=null)run{withContext(Dispatchers.IO){requireNotNull(ctx.contentResolver.openOutputStream(uri)).use{it.write(b)}};msg=t("Archive chiffrée enregistrée","Encrypted archive saved")}}
 val picker=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->pending=false;if(uri!=null)run{clear();raw=withContext(Dispatchers.IO){requireNotNull(ctx.contentResolver.openInputStream(uri)).use{stream->val out=java.io.ByteArrayOutputStream();val buffer=ByteArray(8192);var count=0;while(true){val n=stream.read(buffer);if(n<0)break;count+=n;require(count<=9000000);out.write(buffer,0,n)};out.toByteArray()}};msg=t("Archive sélectionnée","Archive selected")}}
 suspend fun connect(result:com.google.android.gms.auth.api.identity.AuthorizationResult){val token=zippleFinanceDriveToken(result);val rows=withContext(Dispatchers.IO){ZippleFinanceDrive.list(token)};driveToken=token;driveFiles=rows;msg=t("Google Drive connecté.","Google Drive connected.")}
 val consent=rememberLauncherForActivityResult(ActivityResultContracts.StartIntentSenderForResult()){result->drivePending=false;if(result.resultCode==Activity.RESULT_OK&&result.data!=null)run{connect(authorization.getAuthorizationResultFromIntent(requireNotNull(result.data)))}else msg=t("Autorisation annulée.","Authorization cancelled.")}
 val enabled=!busy&&!pending&&!drivePending
 Text(t("Sauvegarde chiffrée des justificatifs","Encrypted supporting-document backup"),style=MaterialTheme.typography.titleMedium)
 Text(t("Établissement courant, 200 pièces / 4 Mio maximum. Pièces bloquées exclues. Pas de sauvegarde intégrale.","Current site, maximum 200 documents / 4 MiB. Blocked documents excluded. Not a complete backup."))
 OutlinedTextField(password,{password=it.take(256)},label={Text(t("Mot de passe de l’archive (12 caractères minimum)","Archive password (minimum 12 characters)"))},visualTransformation=PasswordVisualTransformation(),enabled=enabled,modifier=Modifier.fillMaxWidth())
 OutlinedTextField(confirmation,{confirmation=it.take(256)},label={Text(t("Confirmer pour créer une archive","Confirm to create archive"))},visualTransformation=PasswordVisualTransformation(),enabled=enabled,modifier=Modifier.fillMaxWidth())
 Button(enabled=enabled&&password.length>=12&&password==confirmation,onClick={run{archive=null;plan=null;ack=false;val x=call("finance_backup_export") as JSONObject;sealed=withContext(Dispatchers.Default){ZippleFinanceArchive.seal(x,password)};pending=true;try{saver.launch("zipple-justificatifs.zipple.json")}catch(e:Exception){pending=false;sealed=null;throw e}}}){Text(t("Enregistrer la sauvegarde chiffrée","Save encrypted backup"))}
 Text("Google Drive",style=MaterialTheme.typography.titleMedium)
 Text(t("Autorisation Google indépendante du compte ZIPPLE. Seules les archives chiffrées sont envoyées.","Google authorization is separate from ZIPPLE. Only encrypted archives are uploaded."))
 if(driveToken==null)Button(enabled=enabled,onClick={run{val result=authorization.authorize(AuthorizationRequest.builder().setRequestedScopes(listOf(Scope(zippleFinanceDriveScope))).build()).zippleDriveAwait();if(result.hasResolution()){drivePending=true;try{consent.launch(IntentSenderRequest.Builder(requireNotNull(result.pendingIntent).intentSender).build())}catch(e:Exception){drivePending=false;throw e}}else connect(result)}}){Text(t("Connecter Google Drive","Connect Google Drive"))}
 driveToken?.let{token->
 OutlinedButton(enabled=enabled,onClick={run{driveFiles=withContext(Dispatchers.IO){ZippleFinanceDrive.list(token)}}}){Text(t("Actualiser les archives Drive","Refresh Drive archives"))}
 Button(enabled=enabled&&password.length>=12&&password==confirmation,onClick={run{archive=null;plan=null;ack=false;val x=call("finance_backup_export") as JSONObject;val encrypted=withContext(Dispatchers.Default){ZippleFinanceArchive.seal(x,password)};val name=withContext(Dispatchers.IO){ZippleFinanceDrive.put(token,encrypted)};msg=t("Archive chiffrée envoyée : ","Encrypted archive uploaded: ")+name;driveFiles=withContext(Dispatchers.IO){ZippleFinanceDrive.list(token)}}}){Text(t("Sauvegarder dans Google Drive","Back up to Google Drive"))}
 for(file in driveFiles){Text(file.name+" · "+file.created);OutlinedButton(enabled=enabled&&password.length>=12&&file.size in 1L..9000000L,onClick={run{archive=null;plan=null;ack=false;val bytes=withContext(Dispatchers.IO){ZippleFinanceDrive.get(token,file.id)};val x=withContext(Dispatchers.Default){ZippleFinanceArchive.open(bytes,password)};plan=ZippleFinanceArchive.plan(x,call("finance_backup_manifest") as JSONObject);archive=x;msg=t("Archive Drive vérifiée.","Drive archive verified.")}}){Text(t("Vérifier et préparer depuis Drive","Verify and prepare from Drive"))}}
 OutlinedButton(enabled=enabled,onClick={closeDrive()}){Text(t("Fermer la session Drive locale","Close local Drive session"))}
 OutlinedButton(enabled=enabled,onClick={run{withContext(Dispatchers.IO){ZippleFinanceDrive.revoke(token)};closeDrive();msg=t("Autorisation Google révoquée.","Google authorization revoked.")}}){Text(t("Révoquer l’accès Google Drive","Revoke Google Drive access"))}
 }
 OutlinedButton(enabled=enabled,onClick={pending=true;try{picker.launch(arrayOf("application/json","application/octet-stream"))}catch(_:Exception){pending=false;msg=t("Fichier indisponible","File unavailable")}}){Text(t("Choisir une archive","Choose archive"))}
 Button(enabled=enabled&&raw!=null&&password.length>=12,onClick={run{archive=null;plan=null;ack=false;val x=withContext(Dispatchers.Default){ZippleFinanceArchive.open(requireNotNull(raw),password)};val m=call("finance_backup_manifest") as JSONObject;plan=ZippleFinanceArchive.plan(x,m);archive=x}}){Text(t("Vérifier et préparer la restauration","Verify and prepare restoration"))}
 plan?.let{q->Text(t("Intacts","Intact")+" : "+q.existing+" · "+t("Réparables","Repairable")+" : "+q.repair.size+" · "+t("Indisponibles ou bloqués","Unavailable or blocked")+" : "+q.unavailable)
 Row{Checkbox(checked=ack,onCheckedChange={ack=it},enabled=enabled);Text(t("Confirmer la réparation des pièces autorisées","Confirm repair of authorized documents"))}
 Button(enabled=enabled&&ack&&q.repair.isNotEmpty(),onClick={run{val x=requireNotNull(archive);val latest=ZippleFinanceArchive.plan(x,call("finance_backup_manifest") as JSONObject);var repaired=0;for(doc in latest.repair){val result=call("finance_backup_restore",JSONObject().put("document_id",doc.getString("id")).put("base64",doc.getString("base64")));require(result=="restored"||result=="existing");if(result=="restored")repaired++};clear();msg=t("Pièces réparées : ","Repaired documents: ")+repaired}}){Text(t("Réparer les justificatifs autorisés","Repair authorized documents"))}
 OutlinedButton(enabled=enabled,onClick={clear()}){Text(t("Annuler et effacer l’aperçu","Cancel and clear preview"))}}
 if(msg.isNotBlank())Text(msg)
}
