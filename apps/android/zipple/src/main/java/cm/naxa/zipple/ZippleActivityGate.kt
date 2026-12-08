package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import org.json.JSONObject

internal fun verifiedZippleActivity(data:JSONObject?,role:String):String?{
 if(data==null||data.optString("role")!=role||data.opt("configured") !is Boolean)return null
 if(!data.optBoolean("configured"))return "unconfigured".takeIf{role=="promoteur"&&data.has("space")&&data.isNull("space")}
 return data.optString("space").takeIf{it in setOf("restaurant","snack_bar")}
}
@Composable internal fun ZippleActivityChoice(value:String,onChange:(String)->Unit,en:Boolean,enabled:Boolean=true){
 Text(if(en)"Choose your activity" else "Choisissez votre activité",style=MaterialTheme.typography.titleMedium)
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(6.dp)){
  listOf("restaurant" to "Restaurant-Bar","snack_bar" to "Snack-Bar").forEach{(id,label)->
   if(value==id)Button(onClick={onChange(id)},enabled=enabled,modifier=Modifier.fillMaxWidth()){Text(label)}
   else OutlinedButton(onClick={onChange(id)},enabled=enabled,modifier=Modifier.fillMaxWidth()){Text(label)}
  }
 }
}
@Composable internal fun ZippleActivityGate(enabled:Boolean,api:ZippleBusiness,session:Session,site:String,online:Boolean,activity:String,onActivity:(String)->Unit,en:Boolean,accountControls:@Composable ()->Unit,onLanguage:(Boolean)->Unit,content:@Composable ()->Unit){
 if(!enabled){content();return}
 var verified by remember(session.member,site,session.token){mutableStateOf<String?>(null)}
 var failed by remember(session.member,site,session.token){mutableStateOf(false)}
 var attempt by remember(session.member,site,session.token){mutableIntStateOf(0)}
 var profileOpen by remember(session.member,site,session.token){mutableStateOf(false)}
 LaunchedEffect(session.token,site,online,attempt){
  if(!online)return@LaunchedEffect
  failed=false
  try{verified=verifiedZippleActivity(api.call(session,site,"experience_context") as? JSONObject,session.role);failed=verified==null}
  catch(c:CancellationException){throw c}catch(_:Exception){verified=null;failed=true}
 }
 if(activity.isNotBlank()&&(verified==activity||verified=="unconfigured")){content();return}
 Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(12.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
  ZippleActivityChoice(activity,onActivity,en)
  Text(when{
   verified!=null&&verified!="unconfigured"&&verified!=activity->(if(en)"Choose the verified activity or another authorized site: " else "Choisissez l’activité vérifiée ou un autre établissement autorisé : ")+(if(verified=="restaurant")"Restaurant-Bar" else "Snack-Bar")
   !online->if(en)"Connection required to verify this site." else "Connexion requise pour vérifier cet établissement."
   failed->if(en)"Activity could not be verified." else "Activité non vérifiée."
   else->if(en)"Verifying your authorized site…" else "Vérification de votre établissement…"
  })
  if(failed&&online)OutlinedButton(onClick={attempt++}){Text(if(en)"Retry verification" else "Réessayer la vérification")}
  OutlinedButton(onClick={profileOpen=!profileOpen}){Text(if(en)"My profile" else "Mon profil")}
  if(profileOpen)ZippleIndependentProfile(api,session,site,en,online,onLanguage)
  accountControls()
 }
}

@Composable private fun ZippleIndependentProfile(api:ZippleBusiness,session:Session,site:String,en:Boolean,online:Boolean,onLanguage:(Boolean)->Unit){
 val prefs=remember(session.member,site,session.token){ZippleOwnPreferencesState()}
 LaunchedEffect(session.member,site,session.token,online){
  prefs.photo=null;prefs.ready=false;prefs.failed=false
  if(online){prefs.busy=true;try{prefs.photo=zippleOwnPreferences(api,session,site,"get");prefs.ready=true}
   catch(c:CancellationException){throw c}catch(_:Exception){prefs.failed=true}finally{prefs.busy=false}}
 }
 ZippleProfilePhoto(api,session,site,en,prefs,online)
 ZipplePortalWorkspace(api,session,site,en,"profile",onLanguage)
 ZipplePersonalHistory(api,session,site,en,online)
}
