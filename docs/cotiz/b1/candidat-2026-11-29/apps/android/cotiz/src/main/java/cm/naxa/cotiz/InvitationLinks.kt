package cm.naxa.cotiz
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.unit.dp
import android.graphics.Bitmap
import java.security.SecureRandom
import java.time.Instant
import org.json.JSONObject
import org.json.JSONArray
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.BarcodeFormat
@Composable internal fun InvitationLinks(profile:JSONObject?,groups:JSONArray?,en:Boolean,call:(String,JSONObject,(Any)->Unit)->Unit,refresh:()->Unit){
 fun t(fr:String,eng:String)=if(en)eng else fr
 fun token(s:String):String{val v=s.trim();if(Regex("^[0-9a-f]{64}$").matches(v))return v;return runCatching{val u=java.net.URI(v);if(u.scheme!="https")"" else Regex("^invite=([0-9a-f]{64})$").matchEntire(u.fragment?:"")?.groupValues?.get(1)?:""}.getOrDefault("")}
 var group by remember{mutableStateOf("")};var rows by remember{mutableStateOf(JSONArray())};var code by remember{mutableStateOf("")};var preview by remember{mutableStateOf<JSONObject?>(null)};var consent by remember{mutableStateOf(false)};var link by remember{mutableStateOf("")};var qr by remember{mutableStateOf<Bitmap?>(null)};var feedback by remember{mutableStateOf("")}
 fun reload(g:String){if(g.isNotBlank())call("invite_link_list",JSONObject().put("group_id",g)){rows=it as JSONArray}}
 Text(t("Liens et QR d’invitation","Invitation links and QR"),style=MaterialTheme.typography.titleLarge)
 if(profile?.optBoolean("verified")==true&&profile.optBoolean("organizer")){
  (0 until (groups?.length()?:0)).mapNotNull{groups?.optJSONObject(it)}.filter{it.optString("creator")==profile.optString("id")&&it.optString("state")=="active"}.forEach{g->Row{RadioButton(group==g.optString("id"),{group=g.optString("id");link="";qr=null;rows=JSONArray();reload(group)});Text(g.optJSONObject("dossier")?.optString("name")?:"")}}
  Button(enabled=group.isNotBlank(),onClick={val raw=ByteArray(32).also{SecureRandom().nextBytes(it)}.joinToString(""){"%02x".format(it.toInt() and 255)};call("invite_link_create",JSONObject().put("group_id",group).put("token",raw).put("expires_at",Instant.now().plusSeconds(3600).toString())){val origin=BuildConfig.COTIZ_INVITE_URL;link=if(origin.isBlank())raw else origin+"#invite="+raw;val matrix=QRCodeWriter().encode(link,BarcodeFormat.QR_CODE,256,256);qr=Bitmap.createBitmap(256,256,Bitmap.Config.ARGB_8888).apply{for(y in 0..255)for(x in 0..255)setPixel(x,y,if(matrix[x,y])android.graphics.Color.BLACK else android.graphics.Color.WHITE)};reload(group)}}){Text(t("Créer un QR d’invitation","Create invitation QR"))}
  qr?.let{Image(it.asImageBitmap(),contentDescription="QR invitation COTIZ",modifier=Modifier.size(240.dp))};if(link.isNotBlank())OutlinedTextField(link,{},readOnly=true,label={Text(t("Lien ou code à transmettre","Link or code to share"))})
  (0 until rows.length()).mapNotNull{rows.optJSONObject(it)}.forEach{r->Text(r.optString("expires_at"));if(r.isNull("accepted_at")&&r.isNull("revoked_at"))Button(onClick={call("invite_link_revoke",JSONObject().put("id",r.optString("id"))){link="";qr=null;reload(group)}}){Text(t("Révoquer le lien","Revoke link"))}}
 }
 OutlinedTextField(code,{code=it;preview=null;consent=false;feedback=""},label={Text(t("Lien ou code reçu","Received link or code"))});Button(enabled=token(code).isNotBlank(),onClick={call("invite_link_resolve",JSONObject().put("token",token(code))){preview=it as JSONObject;consent=false}}){Text(t("Consulter l’invitation","View invitation"))}
 if(preview?.optString("state")=="verification_required")Text(t("Vérification COTIZ requise avant adhésion.","COTIZ verification required before joining."))
 if(preview?.optString("state")=="available"){Text(preview?.optString("group_name")?:"");Text(preview?.optString("rules")?:"");Row{Checkbox(consent,{consent=it});Text(t("J’accepte le règlement et mon adhésion","I accept the rules and membership"))};Button(enabled=consent&&token(code).isNotBlank(),onClick={call("invite_link_accept",JSONObject().put("token",token(code)).put("version",preview?.optInt("version")).put("accept_rules",true)){code="";preview=null;consent=false;feedback=t("Adhésion enregistrée","Membership recorded");refresh()}}){Text(t("Accepter cette invitation","Accept this invitation"))}}
 if(feedback.isNotBlank())Text(feedback)
}
