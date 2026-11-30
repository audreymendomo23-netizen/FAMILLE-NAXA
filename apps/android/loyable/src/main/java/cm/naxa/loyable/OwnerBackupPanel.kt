package cm.naxa.loyable
import android.util.Base64
import android.app.Activity
import androidx.activity.result.IntentSenderRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.ClearTokenRequest
import com.google.android.gms.common.api.Scope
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
 private fun valid(x:JSONObject):JSONObject {require(x.getInt("format")==1&&x.getString("coverage") in listOf("core_ledger_only","business_ledger_v2","business_ledger_v3","business_ledger_v4")&&x.getString("organization").matches(Regex("[0-9a-fA-F-]{36}"))&&x.getString("digest").matches(Regex("[a-f0-9]{64}")));val records=x.getJSONObject("records");val names=listOf("units","buildings","leases","dues","payments","charges","deposits","receipts","discharges","advance_allocations","advances")+(if(x.getString("coverage")!="core_ledger_only")listOf("month_targets","unit_profiles","principals","commission_agreements","principal_assignments","tenant_contacts","deposit_receipts","declarations","declaration_decisions","batches","reminders","reminder_decisions","reminder_deliveries","reminder_reads","reminder_attestations","rebills","rebill_payments","advance_refunds","finance_receipts","lease_requests","lease_request_decisions","renewal_reminders","lease_notices","lease_closures","lease_renewals","associate_shares","associate_payments","associate_reversals","associate_closed_months","manager_tasks","manager_task_events","maintenance_requests","maintenance_followups","maintenance_expenses")else emptyList())+(if(x.getString("coverage") in listOf("business_ledger_v3","business_ledger_v4"))listOf("listings","listing_views","market_proposals","missions","mission_quotes","mission_conversations","mission_messages","mission_message_reads")else emptyList())+(if(x.getString("coverage")=="business_ledger_v4")listOf("unit_photos","expense_proofs","declaration_proofs","contracts","contract_revocations")else emptyList());require(records.length()==names.size&&names.all{records.optJSONArray(it)!=null});return x}
 fun seal(x:JSONObject,password:String):ByteArray{val raw=valid(x).toString().toByteArray(Charsets.UTF_8);require(raw.size<=9*1024*1024);val salt=ByteArray(16).also{SecureRandom().nextBytes(it)};val iv=ByteArray(12).also{SecureRandom().nextBytes(it)};val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key(password,salt),GCMParameterSpec(128,iv));cipher.updateAAD(magic.toByteArray());return JSONObject().put("format",magic).put("kdf","PBKDF2-SHA256").put("iterations",iterations).put("salt",b64(salt)).put("iv",b64(iv)).put("ciphertext",b64(cipher.doFinal(raw))).toString().toByteArray(Charsets.UTF_8)}
 fun open(raw:ByteArray,password:String):JSONObject{require(raw.size<=15000000);val a=JSONObject(raw.toString(Charsets.UTF_8));require(a.getString("format")==magic&&a.getString("kdf")=="PBKDF2-SHA256"&&a.getInt("iterations")==iterations);val salt=unb64(a.getString("salt"));val iv=unb64(a.getString("iv"));val bytes=unb64(a.getString("ciphertext"));require(salt.size==16&&iv.size==12&&bytes.size in 16..(9*1024*1024+16));val c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(password,salt),GCMParameterSpec(128,iv));c.updateAAD(magic.toByteArray());return valid(JSONObject(c.doFinal(bytes).toString(Charsets.UTF_8)))}
}
@Composable internal fun OwnerBackupPanel(api:LoyableAuth,s:NativeSession,locale:String,driveClient:OwnerDriveClient=OwnerDrive,requestDrive:(suspend ()->com.google.android.gms.auth.api.identity.AuthorizationResult)?=null,clearDrive:((String)->Unit)?=null,backend:(suspend (String,JSONObject)->JSONObject)?=null){
 if(s.role!="owner")return
 val context=LocalContext.current;val scope=rememberCoroutineScope()
 fun t(fr:String,en:String,ar:String,ff:String=fr)=when(locale){"en"->en;"ar"->ar;"ff-CM"->ff;else->fr}
 var password by remember{mutableStateOf("")};var confirmation by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")};var preview by remember{mutableStateOf("")};var encrypted by remember{mutableStateOf<ByteArray?>(null)};var media by remember{mutableStateOf<JSONObject?>(null)};var restoreConfirm by remember{mutableStateOf(false)};var businessCore by remember{mutableStateOf<JSONObject?>(null)};var businessPlan by remember{mutableStateOf<JSONObject?>(null)};var businessConfirm by remember{mutableStateOf(false)};var n4 by remember{mutableStateOf<JSONObject?>(null)};var n4Confirm by remember{mutableStateOf(false)}
 var driveToken by remember{mutableStateOf<String?>(null)}
 var driveFiles by remember{mutableStateOf<List<OwnerDriveFile>>(emptyList())}
 var driveLast by remember{mutableStateOf("")}
 var authPending by remember{mutableStateOf(false)}
 var filePending by remember{mutableStateOf(false)}
 val authorization=remember(context){Identity.getAuthorizationClient(context)}
 fun clear(token:String){if(clearDrive!=null)clearDrive(token) else authorization.clearToken(ClearTokenRequest.builder().setToken(token).build())}
 suspend fun call(op:String,body:JSONObject=JSONObject()):JSONObject=withContext(Dispatchers.IO){if(backend!=null)backend(op,body) else api.transverse(s,op,body)}
 fun run(block:suspend ()->Unit){if(busy||authPending||filePending)return;busy=true;msg="";scope.launch{try{block()}catch(e:CancellationException){throw e}catch(e:OwnerDriveExpired){val expired=driveToken;driveToken=null;driveFiles=emptyList();driveLast="";preview="";media=null;restoreConfirm=false;businessCore=null;businessPlan=null;businessConfirm=false;n4=null;n4Confirm=false;if(expired!=null)clear(expired);msg=t("Reconnectez Google Drive.","Reconnect Google Drive.","أعد الاتصال بـ Google Drive","Jokkondir kadi e Google Drive.")}catch(_:Exception){msg=t("Opération non confirmée.","Operation not confirmed.","لم يتم تأكيد العملية","Gollal tabbitinaaka.")}finally{password="";confirmation="";busy=false}}}
 val save=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")){uri->filePending=false;val data=encrypted;encrypted=null;if(uri!=null&&data!=null)run{withContext(Dispatchers.IO){requireNotNull(context.contentResolver.openOutputStream(uri)).use{it.write(data)}};msg=t("Archive chiffrée enregistrée dans le fournisseur choisi.","Encrypted archive saved to selected provider.","تم حفظ الأرشيف المشفر","Dannditol suuɗiingol danndaama e nokku cuɓaaɗo.")} }
 suspend fun inspect(raw:ByteArray,p:String){
    preview="";media=null;restoreConfirm=false;businessCore=null;businessPlan=null;businessConfirm=false;n4=null;n4Confirm=false
    val x=withContext(Dispatchers.IO){OwnerArchive.open(raw,p)}
    val r=call("n6_backup_compare",JSONObject().put("organization",x.getString("organization")).put("digest",x.getString("digest")))
    require(x.getString("organization")==s.org)
    if(x.has("manifest_id")){val core=JSONObject(x.toString()).apply{remove("media");remove("n4_media")};val plan=call("n6_backup_business_preview",core);businessCore=core;businessPlan=plan}
    media=x.optJSONObject("media")?.takeIf{it.optString("organization")==x.getString("organization")}
    n4=x.optJSONObject("n4_media")?.also{require(it.getString("organization")==s.org&&it.getJSONArray("items").length()<=200)}
    val rows=x.getJSONObject("records")
    preview=x.getString("created_at")+"\n"+rows.keys().asSequence().joinToString("\n"){it+": "+rows.getJSONArray(it).length()}+"\n"+if(r.optBoolean("same"))t("Empreinte identique. Aucune écriture.","Same fingerprint. No write.","بصمة مطابقة","Maandere wootere. Winndugol alaa.")else t("État différent : vérifier le plan de récupération.","Different state: check recovery plan.","استعادة السجل محظورة","Keɓe ceerti: artirgol haɗaama.")
 }
 suspend fun archive(p:String)=withContext(Dispatchers.IO){
    val snap=call("n6_backup_snapshot");val attachments=call("n6_backup_media_export")
    require(snap.getString("organization")==s.org&&attachments.getString("organization")==snap.getString("organization"))
    val n4Media=call("n6_backup_n4_export");require(n4Media.getString("organization")==s.org);OwnerArchive.seal(snap.put("media",attachments).put("n4_media",n4Media),p)
 }
 val open=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->filePending=false;if(uri!=null)run{
    preview="";media=null;restoreConfirm=false;businessCore=null;businessPlan=null;businessConfirm=false;n4=null;n4Confirm=false
    val p=password
    val raw=withContext(Dispatchers.IO){OwnerDrive.bounded(requireNotNull(context.contentResolver.openInputStream(uri)),15000000)}
    inspect(raw,p)
 }}
 val consent=rememberLauncherForActivityResult(ActivityResultContracts.StartIntentSenderForResult()){result->
    authPending=false
    if(result.resultCode==Activity.RESULT_OK&&result.data!=null)run{
        val token=ownerDriveToken(authorization.getAuthorizationResultFromIntent(requireNotNull(result.data)))
        driveFiles=withContext(Dispatchers.IO){driveClient.list(token)};driveToken=token
        msg=t("Google Drive connecté.","Google Drive connected.","تم الاتصال بـ Google Drive","Google Drive jokkaa.")
    }else msg=t("Autorisation annulée.","Authorization cancelled.","تم إلغاء التفويض","Yamiroore haaytii.")
 }
 Text(t("Registre principal et pièces N6 autorisées. Google Drive direct ou fichier local.","Core ledger and authorized N6 attachments. Direct Google Drive or local file.","السجل الأساسي والمرفقات المصرح بها. Google Drive أو ملف محلي.","Deftere mawnde e ɗereeji N6 yamiraaɗi. Google Drive walla fiilde."))
 Button(enabled=!busy&&!filePending&&!authPending&&driveToken==null,onClick={run{
    val result=if(requestDrive!=null)requestDrive() else authorization.authorize(AuthorizationRequest.builder().setRequestedScopes(listOf(Scope(ownerDriveScope))).build()).ownerAwait()
    if(result.hasResolution()){
        val pending=requireNotNull(result.pendingIntent);authPending=true
        try{consent.launch(IntentSenderRequest.Builder(pending.intentSender).build())}catch(e:Exception){authPending=false;throw e}
    }else{
        val token=ownerDriveToken(result);driveFiles=withContext(Dispatchers.IO){driveClient.list(token)};driveToken=token
        msg=t("Google Drive connecté.","Google Drive connected.","تم الاتصال بـ Google Drive","Google Drive jokkaa.")
    }
 }}){Text(t("Connecter Google Drive","Connect Google Drive","اتصال Google Drive","Jokkondir Google Drive"))}
 driveToken?.let{token->
    Text(t("Google Drive connecté — autorisation de session.","Google Drive connected — session authorization.","Google Drive متصل","Google Drive jokkaa."))
    Button(enabled=!busy&&!filePending&&!authPending,onClick={run{
        withContext(Dispatchers.IO){driveClient.revoke(token)}
        driveToken=null;driveFiles=emptyList();driveLast="";preview="";media=null;restoreConfirm=false;businessCore=null;businessPlan=null;businessConfirm=false;n4=null;n4Confirm=false
        clear(token)
        msg=t("Accès Google révoqué.","Google access revoked.","تم إلغاء الوصول","Yamiroore Google ittaama.")
    }}){Text(t("Déconnecter et révoquer","Disconnect and revoke","قطع الاتصال وإلغاء الوصول","Seerndu e ittu yamiroore"))}
    TextButton(enabled=!busy&&!filePending&&!authPending,onClick={driveToken=null;driveFiles=emptyList();driveLast="";preview="";media=null;restoreConfirm=false;businessCore=null;businessPlan=null;businessConfirm=false;n4=null;n4Confirm=false;clear(token);msg=t("Session locale fermée. Autorisation Google non révoquée.","Local session closed. Google grant not revoked.","تم إغلاق الجلسة المحلية دون إلغاء التفويض","Naatal ndee udditaama. Yamiroore Google ittaaka.")}){Text(t("Fermer la session locale","Close local session","إغلاق الجلسة المحلية","Udditu naatal") )}
    Button(enabled=!busy&&!filePending&&!authPending,onClick={run{driveFiles=withContext(Dispatchers.IO){driveClient.list(token)}}}){Text(t("Actualiser les sauvegardes","Refresh backups","تحديث النسخ الاحتياطية","Hesɗitin dannditooji"))}
    if(driveFiles.isEmpty())Text(t("Aucune archive visible.","No visible archive.","لا توجد أرشيفات","Dannditol alaa."))
    if(driveLast.isNotBlank())Text(t("Dernier envoi : ","Last upload: ","آخر تحميل: ","Neldol sakkitiingol: ")+driveLast)
    driveFiles.forEach{file->
        Text(file.name)
        TextButton(enabled=!busy&&!filePending&&!authPending&&password.length>=12,onClick={val p=password;run{
            preview="";media=null;restoreConfirm=false;businessCore=null;businessPlan=null;businessConfirm=false;n4=null;n4Confirm=false
            val raw=withContext(Dispatchers.IO){driveClient.get(token,file.id)}
            inspect(raw,p)
        }}){Text(t("Vérifier cette archive","Verify this archive","التحقق من الأرشيف","Ƴeewto dannditol ngol"))}
    }
 }
 OutlinedTextField(password,{password=it.take(256)},enabled=!busy&&!filePending&&!authPending,label={Text(t("Phrase secrète","Passphrase","عبارة المرور","Kelme suuɗiiɗe"))},visualTransformation=PasswordVisualTransformation())
 OutlinedTextField(confirmation,{confirmation=it.take(256)},enabled=!busy&&!filePending&&!authPending,label={Text(t("Confirmer","Confirm","تأكيد","Tabbitin"))},visualTransformation=PasswordVisualTransformation())
 driveToken?.let{token->Button(enabled=!busy&&!filePending&&!authPending&&password.length>=12&&password==confirmation,onClick={val p=password;run{val raw=archive(p);driveLast=withContext(Dispatchers.IO){driveClient.put(token,raw)};msg=t("Archive chiffrée envoyée.","Encrypted archive uploaded.","تم رفع الأرشيف المشفر","Dannditol suuɗiingol neldaama.");driveFiles=withContext(Dispatchers.IO){driveClient.list(token)}}}){Text(t("Sauvegarder dans Google Drive","Back up to Google Drive","الحفظ في Google Drive","Danndu e Google Drive"))}}
 Button(enabled=!busy&&!filePending&&!authPending&&password.length>=12&&password==confirmation,onClick={val p=password;run{encrypted=archive(p);filePending=true;try{save.launch("LOYABLE-"+java.time.LocalDate.now()+".lybackup")}catch(e:Exception){filePending=false;encrypted=null;throw e}}}){Text(t("Créer l’archive chiffrée","Create encrypted archive","إنشاء أرشيف مشفر","Sos dannditol suuɗiingol"))}
 Button(enabled=!busy&&!filePending&&!authPending&&password.length>=12,onClick={filePending=true;try{open.launch(arrayOf("application/json","application/octet-stream"))}catch(_:Exception){filePending=false;msg=t("Opération non confirmée.","Operation not confirmed.","لم يتم تأكيد العملية","Gollal tabbitinaaka.")}}){Text(t("Choisir et vérifier une archive","Choose and verify archive","اختيار الأرشيف والتحقق","Suɓo, ƴeewto dannditol"))}
 if(preview.isNotBlank())Text(preview);businessPlan?.let{plan->Text(if(plan.optBoolean("restore_allowed"))t("Données métier manquantes : ","Missing business records: ","السجلات المفقودة: ","Keɓe gollal ɗi ngalaa: ")+plan.optInt("missing") else t("Conflit : restauration refusée.","Conflict: restore denied.","تعارض: تم رفض الاستعادة.","Keɓe ceerti: artirgol haɗaama."));if(plan.optBoolean("restore_allowed")&&plan.optInt("missing")>0){TextButton(enabled=!busy&&!filePending&&!authPending,onClick={businessConfirm=!businessConfirm}){Text(t("Confirmer la récupération du registre","Confirm ledger recovery","تأكيد استعادة السجل","Tabbitin artirgol deftere")+if(businessConfirm)" ✓" else "")};Button(enabled=!busy&&!filePending&&!authPending&&businessConfirm,onClick={run{val out=call("n6_backup_business_restore",JSONObject(requireNotNull(businessCore).toString()).put("confirmed",true));require(out.optBoolean("restore_allowed"));msg=t("Données métier restaurées : ","Business records restored: ","السجلات المستعادة: ","Keɓe gollal artiraaɗe: ")+out.optInt("restored");businessPlan=JSONObject().put("restore_allowed",true).put("missing",0);businessConfirm=false}}){Text(t("Restaurer le registre métier","Restore business ledger","استعادة سجل الأعمال","Artir deftere gollal"))}}};n4?.let{m->if(businessPlan?.let{!it.optBoolean("restore_allowed")||it.optInt("missing")>0}==true)Text(t("Restaurez d’abord le registre métier.","Restore the business ledger first.","استعد سجل الأعمال أولاً","Artir deftere gollal tawo."));Text(t("Justificatifs N4 : ","N4 documents: ","المستندات: ","Ɗereeji: ")+m.getJSONArray("items").length());TextButton(enabled=!busy&&!filePending&&!authPending,onClick={n4Confirm=!n4Confirm}){Text(t("Confirmer la récupération des justificatifs","Confirm document recovery","تأكيد استعادة المستندات","Tabbitin artirgol ɗereeji")+if(n4Confirm)" ✓" else "")};Button(enabled=!busy&&!filePending&&!authPending&&n4Confirm&&(businessPlan?.let{it.optBoolean("restore_allowed")&&it.optInt("missing")==0}?:true),onClick={run{val out=call("n6_backup_n4_restore",JSONObject(m.toString()).put("confirmed",true));msg=t("Justificatifs restaurés / existants : ","Documents restored / existing: ","المستندات المستعادة / الموجودة: ","Ɗereeji artiraaɗi / gonɗi: ")+out.optInt("restored")+" / "+out.optInt("existing");n4=null;n4Confirm=false}}){Text(t("Restaurer les justificatifs N4","Restore N4 documents","استعادة المستندات","Artir ɗereeji"))}};media?.let{m->Text(t("Pièces autorisées : ","Authorized attachments: ","المرفقات المصرح بها: ","Ɗereeji yamiraaɗi: ")+m.getJSONArray("items").length());TextButton(enabled=!busy&&!filePending&&!authPending,onClick={restoreConfirm=!restoreConfirm}){Text(t("Confirmer la restauration des pièces manquantes","Confirm missing attachment recovery","تأكيد استعادة المرفقات المفقودة","Tabbitin artirgol ɗereeji ɗi ngalaa")+if(restoreConfirm)" ✓" else "")};Button(enabled=!busy&&!filePending&&!authPending&&restoreConfirm&&(businessPlan?.let{it.optBoolean("restore_allowed")&&it.optInt("missing")==0}?:true),onClick={run{val out=call("n6_backup_media_restore",JSONObject(m.toString()).put("confirmed",true));msg=t("Restaurées / ignorées : ","Restored / skipped: ","المستعادة / المتخطاة: ","Artiraaɗi / accaaɗi: ")+out.optInt("restored")+" / "+out.optInt("skipped");media=null;restoreConfirm=false}}){Text(t("Restaurer","Restore","استعادة","Artir"))}};if(msg.isNotBlank())Text(msg)
}
