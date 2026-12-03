package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import kotlinx.coroutines.*
import org.json.JSONObject
import java.util.UUID
@Composable internal fun OwnerFirstSite(api:LoyableAuth,s:NativeSession,locale:String,revision:Int,onChanged:()->Unit){
 val t=when(locale){
 "en"->listOf("First property site","Name your site to add units and tenants.","Site name","Create site","Unable to load or save. Try again.","Refresh setup")
 "ff-CM"->listOf("Nokkuure arande","Hokku nokkuure innde ngam ɓeydude cuuɗi e hoɗɓe.","Innde nokkuure","Sos nokkuure","Gollal ngal timmaaki.","Hesɗitin")
 "ar"->listOf("الموقع العقاري الأول","سمّ موقعك لإضافة العقارات والمستأجرين.","اسم الموقع","إنشاء الموقع","تعذر التحميل أو الحفظ. حاول مجدداً.","تحديث الإعداد")
 else->listOf("Premier site immobilier","Nommez votre site pour ajouter les logements et locataires.","Nom du site","Créer le site","Chargement ou enregistrement impossible. Réessayez.","Actualiser la configuration")}
 val scope=rememberCoroutineScope()
 var count by remember(s.org,s.member,s.device){mutableStateOf<Int?>(null)}
 var name by remember{mutableStateOf("")};var busy by remember{mutableStateOf(false)};var failed by remember{mutableStateOf(false)}
 var canCreate by remember{mutableStateOf(false)};var retry by remember{mutableStateOf<Pair<String,String>?>(null)}
 var reload by remember{mutableIntStateOf(0)}
 LaunchedEffect(revision,reload){try{val result=withContext(Dispatchers.IO){api.billing(s,"billing_status")};canCreate=result.optBoolean("active")||result.optBoolean("setup_open");count=if(canCreate)withContext(Dispatchers.IO){api.property(s,"architecture_members").getJSONArray("sites").length()}else null;failed=false}catch(e:CancellationException){throw e}catch(_:Exception){canCreate=false;failed=true}}
 if(count==0&&canCreate){Text(t[0],style=MaterialTheme.typography.titleLarge);Text(t[1]);OutlinedTextField(name,{name=it.take(120)},label={Text(t[2])},modifier=Modifier.fillMaxWidth().testTag("owner-first-site-name"),enabled=!busy)
 Button(enabled=!busy&&name.isNotBlank(),modifier=Modifier.testTag("owner-first-site-create"),onClick={if(!busy){busy=true;failed=false;scope.launch{try{val value=name.trim();val id=retry?.takeIf{it.first==value}?.second?:UUID.randomUUID().toString();retry=value to id;withContext(Dispatchers.IO){api.property(s,"architecture_site_create",JSONObject().put("name",value).put("event_id",id))};retry=null;name="";count=1;onChanged()}catch(e:CancellationException){throw e}catch(_:Exception){failed=true}finally{busy=false}}}}){Text(t[3])}}
 if(failed){Text(t[4]);TextButton(enabled=!busy,onClick={reload++}){Text(t[5])}}
}
