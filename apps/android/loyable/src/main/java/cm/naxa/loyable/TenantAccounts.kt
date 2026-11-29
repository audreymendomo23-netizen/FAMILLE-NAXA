package cm.naxa.loyable
import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import kotlinx.coroutines.*
import org.json.JSONObject
internal object TenantEntry{
 private val token=Regex("[a-f0-9]{64}")
 fun parse(value:String):String?{
  val v=value.trim();if(token.matches(v))return v
  return runCatching{val u=java.net.URI(v);require(u.scheme=="https"&&u.host=="loyable.naxa.cm"&&u.userInfo==null&&u.port==-1&&u.query==null&&u.path=="/");u.fragment.removePrefix("tenant=").takeIf{u.fragment.startsWith("tenant=")&&token.matches(it)}}.getOrNull()
 }
 fun link(value:String):String{require(token.matches(value));return "https://loyable.naxa.cm/#tenant="+value}
 fun matrix(value:String)=QRCodeWriter().encode(link(value),BarcodeFormat.QR_CODE,256,256)
}
private val tenantCopy=mapOf("fr" to listOf("Accès locataires","Nom du locataire","Site autorisé","Créer l’accès locataire","Afficher les locataires","Renouveler le lien","Révoquer le lien","Lien privé — à remettre au locataire vérifié","Le lien seul ne suffit pas.","Partager le lien","Masquer définitivement","Actif","Révoqué","Demande non aboutie","Confirmer la révocation ?","QR privé locataire"),
"en" to listOf("Tenant access","Tenant name","Authorized site","Create tenant access","Show tenants","Rotate link","Revoke link","Private link — verified tenant only","The link alone is insufficient.","Share link","Hide permanently","Active","Revoked","Request unsuccessful","Confirm revocation?","Private tenant QR"),
"ff-CM" to listOf("Naatugol jooɗiiɓe","Innde jooɗiiɗo","Nokkuure yamiraande","Sos naatugol","Hollu jooɗiiɓe","Waylu jokkol","Ittu jokkol","Jokkol suturo","Innol e finnde ena waɗɗii.","Lollin jokkol","Suuɗu haa abada","Huuwata","Ittinaama","Gollal ngal timmaaki","Tabbitin ittugol?","QR jooɗiiɗo"))
@Composable internal fun TenantAccounts(api:LoyableAuth,s:NativeSession,locale:String){
 val t=tenantCopy.getValue(locale);val scope=rememberCoroutineScope();val context=LocalContext.current;val window=(context as? android.app.Activity)?.window
 var name by remember{mutableStateOf("")};var site by remember{mutableStateOf("")};var rows by remember{mutableStateOf<org.json.JSONArray?>(null)}
 var secret by remember{mutableStateOf<JSONObject?>(null)};var revoke by remember{mutableStateOf<String?>(null)}
 var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)}
 DisposableEffect(secret!=null){val flag=android.view.WindowManager.LayoutParams.FLAG_SECURE;val already=(window?.attributes?.flags?.and(flag)?:0)!=0;if(secret!=null)window?.addFlags(flag);onDispose{if(!already)window?.clearFlags(flag)}}
 LaunchedEffect(secret){if(secret!=null){delay(60_000);secret=null}}
 fun run(action:String,body:JSONObject=JSONObject()){if(busy)return;busy=true;error=false;scope.launch{try{val r=withContext(Dispatchers.IO){api.tenantAction(s,action,body)};when(action){"tenant_list"->rows=r.getJSONArray("tenants");"tenant_link_revoke"->{rows=null;revoke=null};else->{secret=r;name="";site="";rows=null}}}catch(e:CancellationException){throw e}catch(e:Exception){error=true}finally{busy=false}}}
 Text(t[0],style=MaterialTheme.typography.titleLarge)
 val access=secret
 if(access!=null){
  val token=access.getString("entry_token");val link=TenantEntry.link(token)
  val image=remember(token){val m=TenantEntry.matrix(token);val pixels=IntArray(m.width*m.height){i->if(m[i%m.width,i/m.width])android.graphics.Color.BLACK else android.graphics.Color.WHITE};Bitmap.createBitmap(pixels,m.width,m.height,Bitmap.Config.ARGB_8888).asImageBitmap()}
  Text(t[7]);Text(t[8]);if(access.has("login_id")){Text(access.getString("login_id"),Modifier.testTag("tenant-login"));Text(access.getString("temporary_password"),Modifier.testTag("tenant-password"))};Image(image,t[15],Modifier.size(240.dp).testTag("tenant-qr"));Text(link,Modifier.testTag("tenant-link"))
  Button(onClick={context.startActivity(android.content.Intent.createChooser(android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT,link),t[9]))}){Text(t[9])};Button(onClick={secret=null}){Text(t[10])}
 }else{
  OutlinedTextField(name,{name=it.take(120)},label={Text(t[1])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("tenant-name"));Text(t[2])
  s.sites.forEach{p->Row{RadioButton(site==p.id,{site=p.id},modifier=Modifier.testTag("tenant-site-"+p.id),enabled=!busy);Text(p.name)}}
  Button(enabled=!busy&&name.isNotBlank()&&site.isNotBlank(),onClick={run("tenant_create",JSONObject().put("display_name",name).put("site_id",site))}){Text(t[3])}
  Button(enabled=!busy,onClick={run("tenant_list")}){Text(t[4])}
  rows?.let{r->for(i in 0 until r.length()){val row=r.getJSONObject(i);val id=row.getString("id");Text(row.getString("display_name")+" — "+row.getString("login_id")+" — "+if(row.getBoolean("link_active"))t[11] else t[12]);Button(enabled=!busy,onClick={run("tenant_link_rotate",JSONObject().put("tenant_id",id))}){Text(t[5])};if(row.getBoolean("link_active"))Button(enabled=!busy,onClick={revoke=id}){Text(t[6])};if(revoke==id){Text(t[14]);Button(enabled=!busy,onClick={run("tenant_link_revoke",JSONObject().put("tenant_id",id))}){Text(t[6])};TextButton(onClick={revoke=null}){Text("×")}}}}
 }
 if(error)Text(t[13],color=MaterialTheme.colorScheme.error)
}
