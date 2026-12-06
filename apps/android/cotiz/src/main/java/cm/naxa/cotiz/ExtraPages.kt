package cm.naxa.cotiz
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import kotlinx.coroutines.delay
import androidx.compose.ui.unit.dp
import org.json.JSONObject
import org.json.JSONArray
import java.security.SecureRandom
import java.security.MessageDigest
import java.time.Instant
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.BarcodeFormat
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import android.graphics.Bitmap
private fun arr(a:JSONArray)=(0 until a.length()).mapNotNull{a.optJSONObject(it)}
private fun hex(b:ByteArray)=b.joinToString(""){"%02x".format(it.toInt() and 255)}
@Composable internal fun ExtraPages(page:String,profile:JSONObject?,role:String,en:Boolean,load:(String,JSONObject,(Any)->Unit)->Unit){
 fun t(fr:String,eng:String)=if(en)eng else fr
 var rows by remember(page){mutableStateOf(JSONArray())};var result by remember(page){mutableStateOf("")};var qr by remember(page){mutableStateOf<Bitmap?>(null)};var qrRaw by remember(page){mutableStateOf("")};var qrExpiry by remember(page){mutableStateOf(0L)};var qrShareId by remember(page){mutableStateOf("")};var input by remember(page){mutableStateOf("")};var second by remember(page){mutableStateOf("")};var reason by remember(page){mutableStateOf("")};var state by remember(page){mutableStateOf("approved")};var consent by remember(page){mutableStateOf(false)};var messages by remember(page){mutableStateOf(JSONArray())}
 val list=when(page){"Appareils"->"devices";"COTIZ ID"->"shares";"Communautés"->"partners";"Adhésions"->"join_list";"Habilitation"->"organizer_queue";"Livechat"->if(role=="support")"support_inbox" else "";else->""}
 fun reload(){if(list.isNotBlank())load(list,JSONObject()){rows=it as JSONArray}}
 fun send(a:String,p:JSONObject){load(a,p){result=it.toString();reload()}}
 LaunchedEffect(page){reload()}
 fun clearExpiredQr(){if(qrExpiry>0L&&System.currentTimeMillis()>=qrExpiry){qr=null;qrRaw="";qrShareId="";qrExpiry=0L}}
 val lifecycle=(LocalContext.current as? LifecycleOwner)?.lifecycle
 DisposableEffect(lifecycle){val observer=LifecycleEventObserver{_,event->if(event==Lifecycle.Event.ON_RESUME)clearExpiredQr()};lifecycle?.addObserver(observer);onDispose{lifecycle?.removeObserver(observer)}}
 LaunchedEffect(qrExpiry){while(qrExpiry>0L){val remaining=qrExpiry-System.currentTimeMillis();if(remaining<=0L){clearExpiredQr();break};delay(remaining.coerceAtMost(1000L))}}
 Text(page,style=MaterialTheme.typography.titleLarge);if(result.isNotBlank())Text(result)
 when(page){
 "Appareils"->arr(rows).forEach{r->Text(r.optString("label")+" — "+if(r.optBoolean("revoked"))t("Révoqué","Revoked")else t("Actif","Active"));if(!r.optBoolean("revoked")&&!r.optBoolean("current"))Button(onClick={send("device_revoke",JSONObject().put("id",r.optString("id")))}){Text(t("Révoquer","Revoke"))}}
 "COTIZ ID"->{Text(t("Identité contrôlée, aucune garantie financière. Aucun justificatif partagé.","Identity checked, no financial guarantee. No documents shared."));if(profile?.optBoolean("verified")==true){Row{Checkbox(consent,{consent=it});Text(t("Partager mon nom","Share my name"))};Button(onClick={val raw=hex(ByteArray(32).also{SecureRandom().nextBytes(it)});val hash=hex(MessageDigest.getInstance("SHA-256").digest(raw.toByteArray()));val attrs=JSONArray().put("verified");if(consent)attrs.put("name");val expiry=Instant.now().plusSeconds(3600);load("share_create",JSONObject().put("hash",hash).put("attributes",attrs).put("expires_at",expiry.toString())){response->if(expiry.isAfter(Instant.now())){qrShareId=(response as JSONObject).optString("id");qrExpiry=expiry.toEpochMilli();val matrix=QRCodeWriter().encode(raw,BarcodeFormat.QR_CODE,256,256);qr=Bitmap.createBitmap(256,256,Bitmap.Config.ARGB_8888).apply{for(y in 0..255)for(x in 0..255)setPixel(x,y,if(matrix[x,y])android.graphics.Color.BLACK else android.graphics.Color.WHITE)};qrRaw=raw;result=""}else{clearExpiredQr()};reload()}}){Text(t("Créer QR","Create QR"))}};qr?.takeIf{qrExpiry>System.currentTimeMillis()}?.let{Image(it.asImageBitmap(),contentDescription="QR COTIZ ID",modifier=Modifier.size(240.dp).testTag("cotiz-id-qr"));Text(qrRaw,modifier=Modifier.testTag("cotiz-id-code"))};arr(rows).filter{!it.optBoolean("revoked")}.forEach{r->Text(r.optString("expires_at"));Button(modifier=Modifier.testTag("cotiz-id-revoke-"+r.optString("id")),onClick={val id=r.optString("id");load("share_revoke",JSONObject().put("id",id)){if(qrShareId==id){qr=null;qrRaw="";qrShareId="";qrExpiry=0L};result=t("Partage révoqué","Share revoked");reload()}}){Text(t("Révoquer","Revoke"))}};OutlinedTextField(input,{input=it},label={Text(t("Code reçu","Received code"))});Button(onClick={send("share_resolve",JSONObject().put("token",input))}){Text(t("Consulter","View"))}}
 "Communautés"->{arr(rows).forEach{Text(it.optString("name")+" — "+it.optString("state"))};if(role=="partners"){OutlinedTextField(input,{input=it},label={Text(t("Organisation","Organization"))});OutlinedTextField(reason,{reason=it},label={Text(t("Motif","Reason"))});Button(onClick={send("partner_create",JSONObject().put("name",input).put("reason",reason))}){Text(t("Intégrer","Add"))};OutlinedTextField(second,{second=it},label={Text("ID partenaire")});Button(onClick={send("affiliate",JSONObject().put("group_id",input).put("partner_id",second).put("reason",reason))}){Text(t("Affilier (ID tontine)","Affiliate (group ID)"))}}}
 "Habilitation"->{if(profile?.optBoolean("verified")==true&&profile.optBoolean("organizer")==false){OutlinedTextField(input,{input=it},label={Text(t("Justification","Statement"))});Button(onClick={send("organizer_submit",JSONObject().put("statement",input))}){Text(t("Soumettre","Submit"))}};arr(rows).forEach{r->Text(r.optString("statement")+" — "+r.optString("state"));if(role=="groups"){OutlinedTextField(reason,{reason=it},label={Text(t("Motif","Reason"))});listOf("approved","refused","complement").forEach{s->Button(onClick={send("organizer_review",JSONObject().put("id",r.optString("id")).put("state",s).put("reason",reason))}){Text(s)}}}}}
 "Adhésions"->{OutlinedTextField(input,{input=it},label={Text("ID tontine")});Button(onClick={send("join_apply",JSONObject().put("group_id",input))}){Text(t("Candidater","Apply"))};arr(rows).forEach{r->Text(r.optString("group_name")+" — "+r.optString("state"));if(r.isNull("rules")){Text(t("Adhésion indisponible","Membership unavailable"))}else if(r.optString("member_id")==profile?.optString("id")){if(r.optString("state")=="approved"){Row{Checkbox(consent,{consent=it});Text(t("J’accepte le règlement","I accept the rules"))};Button(enabled=consent,onClick={send("join_accept",JSONObject().put("id",r.optString("id")).put("version",r.optInt("current_version")).put("accept_rules",true))}){Text(t("Adhérer","Join"))}};Button(onClick={send("join_withdraw",JSONObject().put("id",r.optString("id")))}){Text(t("Retirer","Withdraw"))}}else{OutlinedTextField(reason,{reason=it},label={Text(t("Motif","Reason"))});listOf("approved","refused","complement","waiting").forEach{s->Button(onClick={send("join_review",JSONObject().put("id",r.optString("id")).put("state",s).put("reason",reason))}){Text(s)}}}}}
 "Livechat"->{arr(rows).forEach{r->Text(r.optString("subject")+" — "+r.optString("id"));if(r.isNull("assigned_to"))Button(onClick={send("support_claim",JSONObject().put("id",r.optString("id")))}){Text(t("Prendre en charge","Claim"))}};OutlinedTextField(input,{input=it},label={Text("ID ticket")});Button(onClick={load("support_thread",JSONObject().put("id",input)){messages=it as JSONArray}}){Text(t("Actualiser","Refresh"))};arr(messages).forEach{Text(it.optString("body"))};OutlinedTextField(second,{second=it},label={Text("Message")});Button(onClick={load("support_send",JSONObject().put("id",input).put("body",second)){second="";load("support_thread",JSONObject().put("id",input)){messages=it as JSONArray}}}){Text(t("Envoyer","Send"))};Button(enabled=input.isNotBlank(),onClick={load("support_close",JSONObject().put("id",input)){result=t("Conversation clôturée","Conversation closed");reload();load("support_thread",JSONObject().put("id",input)){messages=it as JSONArray}}}){Text(t("Clôturer la conversation","Close conversation"))}}
 }
}
