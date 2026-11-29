package cm.naxa.cotiz
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import android.util.Base64
import org.json.JSONObject
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
@Composable internal fun NativeKycEditor(id:String,agent:Boolean,en:Boolean,call:(String,JSONObject,(Any)->Unit)->Unit){
 fun t(fr:String,eng:String)=if(en)eng else fr
 if(!BuildConfig.COTIZ_KYC_APPROVED){Text(t("Collecte et décision désactivées : autorisation et infrastructure privées requises.","Collection and review disabled: approval and private infrastructure required."));return}
 val ctx=LocalContext.current;val scope=rememberCoroutineScope()
 var data by remember(id){mutableStateOf<JSONObject?>(null)};var reason by remember(id){mutableStateOf("")};var address by remember(id){mutableStateOf("")};var note by remember(id){mutableStateOf("")};var consent by remember(id){mutableStateOf(false)};var feedback by remember(id){mutableStateOf("")};var kind by remember(id){mutableStateOf("")}
 fun load(){call("kyc_detail",JSONObject().put("id",id).put("reason",reason)){val d=it as JSONObject;data=d;address=d.optJSONObject("details")?.optString("address")?:"";note=d.optJSONObject("details")?.optString("location_note")?:"";consent=d.optJSONObject("details")?.optBoolean("consent")==true}}
 fun send(action:String,body:JSONObject){call(action,body.put("id",id)){load()}}
 val picker=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->
  val selectedKind=kind;kind=""
  if(uri!=null&&selectedKind.isNotBlank()&&BuildConfig.COTIZ_KYC_APPROVED&&BuildConfig.COTIZ_KYC_UPLOAD_APPROVED)scope.launch{
   try{val encoded=withContext(Dispatchers.IO){
    val mime=ctx.contentResolver.getType(uri)?:"";require(mime in listOf("image/jpeg","image/png","application/pdf"))
    val bytes=ctx.contentResolver.openInputStream(uri)?.use{stream->val out=ByteArrayOutputStream();val buf=ByteArray(8192);while(true){val n=stream.read(buf);if(n<0)break;require(out.size()+n<=5242880);out.write(buf,0,n)};out.toByteArray()}?:error("unreadable")
    require(bytes.isNotEmpty());JSONObject().put("kind",selectedKind).put("mime",mime).put("data",Base64.encodeToString(bytes,Base64.NO_WRAP))
   };send("kyc_upload",encoded)}catch(e:Exception){feedback=t("Document refusé ou illisible.","Document refused or unreadable.")}
  }
 }
 if(feedback.isNotBlank())Text(feedback)
 if(agent)OutlinedTextField(reason,{reason=it},label={Text(t("Motif de consultation","Access reason"))})
 Button(enabled=!agent||reason.isNotBlank(),onClick={load()}){Text(t("Ouvrir le dossier","Open dossier"))}
 val d=data?:return
 Text(d.optString("state"))
 if(!agent&&d.optString("state") in listOf("draft","complement")){
  OutlinedTextField(address,{address=it},label={Text(t("Adresse déclarée","Declared address"))});OutlinedTextField(note,{note=it},label={Text(t("Repère manuel","Manual location note"))});Row{Checkbox(consent,{consent=it});Text(t("Exactitude et consentement","Accuracy and consent"))}
  Button(enabled=consent&&address.isNotBlank(),onClick={send("kyc_edit",JSONObject().put("address",address).put("location_note",note).put("consent",true))}){Text(t("Enregistrer le dossier","Save dossier"))}
  if(BuildConfig.COTIZ_KYC_UPLOAD_APPROVED)listOf("front" to t("Recto CNI","ID front"),"back" to t("Verso CNI","ID back"),"portrait" to "Portrait","location_plan" to t("Plan de localisation","Location plan")).forEach{(k,label)->Button(onClick={kind=k;picker.launch(arrayOf("image/jpeg","image/png","application/pdf"))}){Text(label)}}
  else Text(t("Dépôt de documents désactivé.","Document upload disabled."))
  Button(enabled=consent,onClick={send("kyc_submit",JSONObject())}){Text(t("Soumettre","Submit"))}
 }
 if(agent){Text(d.optJSONObject("details")?.optString("address")?:"");val docs=d.optJSONArray("documents");for(i in 0 until (docs?.length()?:0))Text(docs?.optJSONObject(i)?.optString("kind")?:"")
  val states=when(d.optString("state")){"submitted","appeal"->listOf("review");"review"->listOf("approved","refused","complement");else->emptyList()}
  states.forEach{s->Button(enabled=reason.isNotBlank(),onClick={send("kyc_review",JSONObject().put("state",s).put("reason",reason))}){Text(s)}}}
 if(!agent&&d.optString("state")=="refused"){OutlinedTextField(reason,{reason=it},label={Text(t("Motif du recours","Appeal reason"))});Button(enabled=reason.isNotBlank(),onClick={send("kyc_appeal",JSONObject().put("reason",reason))}){Text(t("Soumettre le recours","Submit appeal"))}}
}
