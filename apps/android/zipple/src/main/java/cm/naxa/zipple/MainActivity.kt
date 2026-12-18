package cm.naxa.zipple
import androidx.compose.foundation.Canvas
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.unit.IntSize
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.Animatable
import android.os.Bundle
import android.net.Uri
import androidx.activity.enableEdgeToEdge
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.scale
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import android.provider.Settings
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.fragment.app.FragmentActivity
import cm.naxa.core.security.BiometricGate
import kotlinx.coroutines.launch
class MainActivity:FragmentActivity(){
 override fun onCreate(savedInstanceState:Bundle?){super.onCreate(savedInstanceState);enableEdgeToEdge();setContent{ZippleRoot()}}
}
@Composable fun ZippleRoot(){
 val loginFocus=LocalFocusManager.current
 var dark by remember { mutableStateOf(false) };var en by remember { mutableStateOf(false) }
 val context=LocalContext.current;val scope=rememberCoroutineScope()
 val lampMotion=remember{ZippleLampMotion()};val themeContent=rememberGraphicsLayer()
 var themeJob by remember{mutableStateOf<kotlinx.coroutines.Job?>(null)}
 var splash by remember { mutableStateOf(runCatching{Settings.Global.getFloat(context.contentResolver,Settings.Global.ANIMATOR_DURATION_SCALE,1f)>0f}.getOrDefault(true)) }
 val lock=remember { LocalAccessPinManager(context) };val biometricPrefs=remember { ZippleBiometricPreferences(context) };val vault=remember { SessionVault(context) };val api=remember { ZippleAuth(BuildConfig.ZIPPLE_API_URL) }
 var showPassword by remember { mutableStateOf(false) };var rememberDevice by remember { mutableStateOf(false) };var identifier by remember { mutableStateOf("") };var password by remember { mutableStateOf("") }
 var session by remember { mutableStateOf<Session?>(null) };var site by remember { mutableStateOf("") };var activity by remember { mutableStateOf("") }
 var unlocked by remember { mutableStateOf(false) };var unlockedByPin by remember { mutableStateOf(false) };var biometricEnabled by remember { mutableStateOf(false) };var pin by remember { mutableStateOf("") };var message by remember { mutableStateOf("") };var busy by remember { mutableStateOf(false) }
 val tr:(String,String)->String={fr,eng->if(en)eng else fr}
 var supportRequest by remember(session?.member,site){mutableIntStateOf(0)}
 var supportOpen by remember(session?.member,site){mutableStateOf(false)}
 fun signOut(current:Session){ZippleSyncSession.current=null;vault.clear();session=null;site="";pin="";unlocked=false;unlockedByPin=false;message="";scope.launch{try{api.logout(current.token)}catch(_:Exception){message=tr("Session locale fermée ; révocation distante non confirmée","Local session closed; remote revocation unconfirmed")}}}
 val online=rememberZippleConnectivity()
 LaunchedEffect(online){
   if(!online||session!=null||busy)return@LaunchedEffect
   // A temporary outage must not destroy a valid remembered credential.
   val saved=vault.loadRefreshToken()
   if(saved!=null){rememberDevice=true;busy=true
     try{val restored=api.refresh(saved);val replacement=restored.refreshToken?:error("refresh missing");vault.save(replacement);session=restored;site=restored.sites.first().id;unlocked=false}
     catch(c:kotlinx.coroutines.CancellationException){throw c}
     catch(e:Exception){if(e is ZippleHttpException && e.status in listOf(401,403)){vault.clear();rememberDevice=false}else message=tr("Connexion requise pour restaurer la session. Vos opérations en attente sont conservées.","Connection required to restore the session. Pending operations are retained.")}
     finally{busy=false}
   }
 }
 LaunchedEffect(session?.member,unlocked){themeJob?.cancel();themeJob=null}
 val screenWidth=LocalConfiguration.current.screenWidthDp
 val panelWidth=if(session!=null&&unlocked)1000.dp else 570.dp
 val outerPadding=if(screenWidth<360)8.dp else 18.dp
 val innerPadding=if(screenWidth<360)12.dp else 24.dp
 val navy=Color(0xFF142744);val orange=Color(0xFFC1490A)
 val current=session
 LaunchedEffect(current?.member){biometricEnabled=current?.member?.let{biometricPrefs.enabled(it)}?:false;unlockedByPin=false}
 LaunchedEffect(current,unlocked){ZippleSyncSession.current=if(unlocked)current else null;if(unlocked&&current!=null)ZippleSyncSession.schedule(context)}
 DisposableEffect(Unit){onDispose{ZippleSyncSession.current=null}}
 if(current!=null){LaunchedEffect(current.expiresAt){kotlinx.coroutines.delay((current.expiresAt-System.currentTimeMillis()).coerceAtLeast(0));if(session==current){session=null;unlocked=false;site="";message=tr("Session expirée","Session expired")}}}
 val businessEndpoint=ZippleBusinessPolicy.endpoint(BuildConfig.ZIPPLE_BUSINESS_API_URL,BuildConfig.DEBUG)
 val experienceCandidate=BuildConfig.DEBUG&&BuildConfig.ZIPPLE_EXPERIENCE_CANDIDATE&&businessEndpoint?.let{it.startsWith("https://127.0.0.1:")||it.startsWith("https://localhost:")}==true
 val accountControls:@Composable ()->Unit={
  if(current!=null){
   Text(current.name,style=MaterialTheme.typography.titleLarge);Text(tr("Établissement autorisé","Authorized site"))
   current.sites.forEach { s->OutlinedButton(onClick={if(current.permits(s.id))site=s.id},enabled=current.permits(s.id)){Text((if(site==s.id)"✓ " else "")+s.name)} }
   if(unlockedByPin&&context is FragmentActivity&&BiometricGate.available(context)){Row(verticalAlignment=Alignment.CenterVertically){Checkbox(checked=biometricEnabled,onCheckedChange={biometricPrefs.set(current.member,it);biometricEnabled=it});Text(tr("Autoriser la biométrie de cet appareil","Allow this device biometrics"))}}
   TextButton(onClick={ZippleSyncSession.schedule(context)}){Text(tr("Synchroniser","Synchronize"))}
   TextButton(onClick={unlocked=false;unlockedByPin=false;ZippleSyncSession.current=null}){Text(tr("Verrouiller","Lock"))}
   TextButton(onClick={signOut(current)}){Text(tr("Déconnexion","Sign out"))}
  }
 }
 MaterialTheme(colorScheme=zippleExperienceColors(context,dark)){
 Surface(Modifier.fillMaxSize(),color=MaterialTheme.colorScheme.background){
 Box(Modifier.fillMaxSize().clipToBounds()){
 Box(Modifier.fillMaxSize().drawWithContent{themeContent.record{this@drawWithContent.drawContent()};drawLayer(themeContent)}){
 if(current!=null&&unlocked){
  Column(Modifier.fillMaxSize().safeDrawingPadding().imePadding().padding(top=64.dp)){
   if(message.isNotEmpty())Text(message,color=MaterialTheme.colorScheme.error)
   if(businessEndpoint!=null&&current.permits(site)){
    Box(Modifier.weight(1f).fillMaxWidth()){
     key(current.member,site,current.token){val business=remember(businessEndpoint){ZippleBusiness(businessEndpoint,BuildConfig.DEBUG)};LaunchedEffect(current.member,current.token){try{val profile=(business.call(current,site,"workspace_snapshot",org.json.JSONObject().put("page","profile")) as? org.json.JSONObject)?.optJSONObject("profile");if(session===current&&profile?.optBoolean("has_preference")==true)en=profile.optString("language")=="en"}catch(c:kotlinx.coroutines.CancellationException){throw c}catch(_:Exception){}};ZippleActivityGate(experienceCandidate,business,current,site,online,activity,{activity=it},en,accountControls,{en=it}){ZippleBusinessWorkspace(business,current,site,en,supportRequest=supportRequest,experienceCandidate=experienceCandidate,onLogout={signOut(current)},accountControls=accountControls,onHelp={supportOpen=true}){en=it}}}
    }
   }else{
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)){
     Text(tr("Espace professionnel indisponible","Professional workspace unavailable"))
     accountControls()
    }
   }
  }
 }else{
 Image(painterResource(R.drawable.zipple_restaurant_bar),contentDescription=null,contentScale=ContentScale.Crop,modifier=Modifier.fillMaxSize(),alpha=if(dark)0.62f else 1f)
 Column(Modifier.fillMaxSize().safeDrawingPadding().imePadding().verticalScroll(rememberScrollState()).padding(horizontal=outerPadding).padding(top=88.dp,bottom=if(unlocked)88.dp else outerPadding),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center){
 Surface(modifier=Modifier.widthIn(max=panelWidth).fillMaxWidth(),shape=RoundedCornerShape(13.dp),color=MaterialTheme.colorScheme.surface.copy(alpha=if(dark)0.94f else 0.88f),tonalElevation=0.dp){
 Column(Modifier.padding(innerPadding),verticalArrangement=Arrangement.spacedBy(14.dp)){
 if(session==null)Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.Start){TextButton(onClick={en=!en}){Text(if(en)"FR" else "EN")}}
 if(session==null){
 Column(Modifier.fillMaxWidth(),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(8.dp)){
  Image(painterResource(R.drawable.zipple_startup_logo),contentDescription="ZIPPLE",contentScale=ContentScale.Fit,modifier=Modifier.fillMaxWidth(.62f).heightIn(max=92.dp))
  ZippleLoginHero(en)
 }
 }
 if(!online)Text(tr("Hors connexion — seules les opérations mises en attente sont conservées","Offline — only queued operations are retained"),style=MaterialTheme.typography.bodyMedium)
 if(current==null){
 if(experienceCandidate)ZippleActivityChoice(activity,{activity=it},en,!busy)
 if(rememberDevice&&vault.loadRefreshToken()!=null) TextButton(enabled=!busy&&online,onClick={busy=true;scope.launch{try{val saved=vault.loadRefreshToken()?:error("NO_SESSION");val restored=api.refresh(saved);vault.save(requireNotNull(restored.refreshToken));session=restored;site=restored.sites.first().id;unlocked=false;message=""}catch(c:kotlinx.coroutines.CancellationException){throw c}catch(e:Exception){if(e is ZippleHttpException&&e.status in listOf(401,403)){vault.clear();rememberDevice=false};message=tr("Session non restaurée","Session not restored")}finally{busy=false}}}){Text(tr("Restaurer la session","Restore session"))}
 OutlinedTextField(identifier,{identifier=it},label={Text(tr("Identifiant","Identifier"))},singleLine=true,shape=RoundedCornerShape(12.dp),modifier=Modifier.fillMaxWidth())
 OutlinedTextField(password,{password=it},label={Text(tr("Mot de passe","Password"))},singleLine=true,keyboardOptions=KeyboardOptions(imeAction=ImeAction.Done),keyboardActions=KeyboardActions(onDone={loginFocus.clearFocus()}),visualTransformation=if(showPassword)VisualTransformation.None else PasswordVisualTransformation(),trailingIcon={TextButton(onClick={showPassword=!showPassword}){Text(if(showPassword)tr("Masquer","Hide") else tr("Afficher","Show"))}},shape=RoundedCornerShape(12.dp),modifier=Modifier.fillMaxWidth().testTag("zipple-login-password"))
 Row(verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){Checkbox(checked=rememberDevice,onCheckedChange={rememberDevice=it});Text(tr("Rester connecté","Remember me"))}
 Button(enabled=identifier.isNotBlank()&&password.isNotBlank()&&!busy&&online&&(!experienceCandidate||activity.isNotBlank()),modifier=Modifier.fillMaxWidth().heightIn(min=52.dp).testTag("zipple-login-submit"),shape=RoundedCornerShape(12.dp),onClick={busy=true;message="";scope.launch{try{val authenticated=api.login(identifier,password,rememberDevice);if(rememberDevice&&authenticated.refreshToken!=null)vault.save(authenticated.refreshToken)else vault.clear();session=authenticated;site=authenticated.sites.first().id;unlocked=false}catch(c:kotlinx.coroutines.CancellationException){throw c}catch(e:ZippleHttpException){message=when(e.status){400,401,403->tr("Identifiant ou mot de passe incorrect, ou compte à activer. Pour un nouveau compte, utilisez Première connexion.","Incorrect credentials or account awaiting activation. For a new account, use First sign-in.");429->tr("Trop de tentatives. Réessayez plus tard.","Too many attempts. Try again later.");else->tr("Service de connexion momentanément indisponible.","Sign-in service temporarily unavailable.")}}catch(_:Exception){message=tr("Connexion au service indisponible. Vérifiez votre réseau.","Unable to reach the service. Check your network.")}finally{password="";showPassword=false;busy=false}}}){Text(tr("Se connecter","Sign in"))}
 TextButton(enabled=!busy&&online,onClick={try{context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW,Uri.parse("https://naxa-zipple.pages.dev/")))}catch(_:android.content.ActivityNotFoundException){message=tr("Ouvrez naxa-zipple.pages.dev dans votre navigateur, puis Première connexion ZIPPLE.","Open naxa-zipple.pages.dev in your browser, then First ZIPPLE sign-in.")}}){Text(tr("Première connexion — ouvrir ZIPPLE Web","First sign-in — open ZIPPLE Web"))}
 TextButton(enabled=identifier.isNotBlank()&&!busy&&online,onClick={scope.launch{try{api.recovery(identifier);message=tr("Si le compte est reconnu, la demande sera traitée.","If recognized, your request will be processed.")}catch(_:Exception){message=tr("Assistance indisponible","Recovery unavailable")}}}){Text(tr("Mot de passe oublié","Forgot password"))}
 Text(tr("Accès professionnel sécurisé","Secure professional access"))
 }else if(!unlocked){
 Text(if(lock.isConfigured(current.member))tr("Déverrouiller","Unlock") else tr("Configurer votre code local","Set your local PIN"))
 OutlinedTextField(pin,{pin=it.filter{c->c in '0'..'9'}.take(4)},label={Text("PIN")},keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.NumberPassword),visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth())
 if(context is FragmentActivity&&ZippleBiometricPolicy.allowed(lock.canUseBiometric(current.member),biometricEnabled,BiometricGate.available(context),session===current,current.expiresAt,System.currentTimeMillis())){TextButton(onClick={BiometricGate.prompt(context,{if(ZippleBiometricPolicy.allowed(lock.canUseBiometric(current.member),biometricPrefs.enabled(current.member),BiometricGate.available(context),session===current,current.expiresAt,System.currentTimeMillis())){unlockedByPin=false;unlocked=true}},{message=tr("Biométrie non validée","Biometric verification failed")})}){Text(tr("Empreinte digitale","Fingerprint"))}}
 Button(enabled=pin.length==4,onClick={val result=if(!lock.isConfigured(current.member))lock.enroll(current.member,pin)else lock.verify(current.member,pin);unlocked=result.code==LocalAccessPinCode.SUCCESS;unlockedByPin=unlocked;if(!unlocked)message=tr("Code refusé ou verrouillé","PIN denied or locked");pin=""}){Text(tr("Continuer","Continue"))}
 }
 if(current!=null&&!unlocked)TextButton(onClick={ZippleSyncSession.current=null;vault.clear();session=null;site="";pin="";unlocked=false;unlockedByPin=false;message="";scope.launch{try{api.logout(current.token)}catch(_:Exception){message=tr("Session locale fermée ; révocation distante non confirmée","Local session closed; remote revocation unconfirmed")}}}){Text(tr("Déconnexion","Sign out"))}

 if(message.isNotEmpty())Text(message,color=MaterialTheme.colorScheme.error)
 }
 }
 }
 }
 }
 if(!splash&&unlocked&&session?.permits(site)==true){
  if(businessEndpoint==null)FloatingActionButton(onClick={supportOpen=true},modifier=Modifier.align(Alignment.BottomEnd).navigationBarsPadding().padding(16.dp)){Text(tr("Aide","Help"),style=MaterialTheme.typography.labelLarge,modifier=Modifier.padding(horizontal=6.dp))}
  val supportSession=session
  val supportEndpoint=ZippleBusinessPolicy.endpoint(BuildConfig.ZIPPLE_BUSINESS_API_URL,BuildConfig.DEBUG)
  if(supportSession!=null&&supportEndpoint!=null)key(supportSession.member,site,supportSession.token){
   val supportApi=remember(supportEndpoint){ZippleBusiness(supportEndpoint,BuildConfig.DEBUG)}
   ZippleCentralSupportDialog(supportApi,supportSession,site,en,online,supportOpen,{supportOpen=false},{supportOpen=false;supportRequest++})
  }else if(supportOpen)AlertDialog(onDismissRequest={supportOpen=false},title={Text(tr("Assistance NAXA","NAXA support"))},text={Text(tr("Service indisponible.","Service unavailable."))},confirmButton={TextButton(onClick={supportOpen=false}){Text(tr("Fermer","Close"))}})

 }
 if(lampMotion.busy)Canvas(Modifier.matchParentSize()){
  val alpha=lampMotion.veil.value.coerceIn(0f,1f)
  val frame=lampMotion.oldFrame
  if(frame!=null)drawImage(frame,dstSize=IntSize(size.width.toInt(),size.height.toInt()),alpha=alpha)else drawRect(Color.Black,alpha=alpha)
 }
 if(!splash)ZippleHangingLamp(dark,if(en)"en" else "fr",lampMotion,64.dp,Modifier.align(Alignment.TopEnd).statusBarsPadding()){
  if(!lampMotion.busy){
   if(android.animation.ValueAnimator.areAnimatorsEnabled()&&themeJob?.isActive!=true)themeJob=scope.launch{
    lampMotion.play(dark,{try{themeContent.toImageBitmap()}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(_:Exception){null}}){dark=!dark}
   }else if(themeJob?.isActive!=true)dark=!dark
  }
 }
 if(splash)ZippleSplash{ splash=false }
 }
 }
 }
}
// LOYABLE native reference timeline; product-specific transparent assets.
internal object ZippleStartupTimeline{
 private val ease=CubicBezierEasing(.42f,0f,.58f,1f)
 private fun ramp(elapsed:Float,start:Int,end:Int)=ease.transform(((elapsed-start)/(end-start)).coerceIn(0f,1f))
 fun brandAlpha(elapsed:Float)=ramp(elapsed,0,260)*(1f-ramp(elapsed,640,900))
 fun productAlpha(elapsed:Float)=ramp(elapsed,740,1080)
 fun overlayAlpha(elapsed:Float)=1f-ramp(elapsed,1640,2000)
 fun brandScale(elapsed:Float)=.97f+.03f*ramp(elapsed,0,360)
 fun productScale(elapsed:Float)=.97f+.03f*ramp(elapsed,740,1200)
}
@Composable private fun ZippleSplash(onFinished:()->Unit){
 val time=remember{Animatable(0f)};val finished by rememberUpdatedState(onFinished)
 LaunchedEffect(Unit){try{if(android.animation.ValueAnimator.areAnimatorsEnabled())time.animateTo(2000f,tween(2000,easing=LinearEasing))}finally{finished()}}
 Box(Modifier.fillMaxSize().alpha(ZippleStartupTimeline.overlayAlpha(time.value)).background(MaterialTheme.colorScheme.surface).clearAndSetSemantics{},contentAlignment=Alignment.Center){
  Image(painterResource(R.drawable.naxa_startup_brand),null,Modifier.fillMaxWidth(.52f).widthIn(max=260.dp).heightIn(max=144.dp).scale(ZippleStartupTimeline.brandScale(time.value)).alpha(ZippleStartupTimeline.brandAlpha(time.value)),contentScale=ContentScale.Fit)
  Image(painterResource(R.drawable.zipple_startup_logo),null,Modifier.fillMaxWidth(.52f).widthIn(max=260.dp).heightIn(max=144.dp).scale(ZippleStartupTimeline.productScale(time.value)).alpha(ZippleStartupTimeline.productAlpha(time.value)),contentScale=ContentScale.Fit)
 }
}
@Composable private fun ZippleLoginHero(en:Boolean){
 val phrases=if(en)listOf("Access your professional workspace","Every service, a unique experience","Your business at your fingertips","From counter to table")else listOf("Accéder à votre espace professionnel","Chaque service, une expérience unique","Votre établissement, à portée de main","Du comptoir à la table")
 var index by remember(en){mutableIntStateOf(0)}
 LaunchedEffect(en){if(android.animation.ValueAnimator.areAnimatorsEnabled())while(true){kotlinx.coroutines.delay(6000);index=(index+1)%phrases.size}}
 Image(painterResource(zippleHeroPhoto()),null,Modifier.fillMaxWidth().aspectRatio(2.8f).clip(RoundedCornerShape(16.dp)),contentScale=ContentScale.Crop)
 Crossfade(index,animationSpec=tween(if(android.animation.ValueAnimator.areAnimatorsEnabled())600 else 0),label="zipple-login-phrase"){i->Text(phrases[i],style=MaterialTheme.typography.titleMedium,textAlign=TextAlign.Center,modifier=Modifier.fillMaxWidth())}
}

@Composable internal fun zippleHeroPhoto():Int {
 val context=LocalContext.current
 return remember(context){context.resources.getIdentifier("zipple_hero_hd","drawable",context.packageName).takeIf{it!=0}?:R.drawable.zipple_restaurant_bar}
}

/** Android ALPHA visual mandate: Material You takes precedence, branded fallback for API 26–30. */
@Composable internal fun zippleExperienceColors(context:android.content.Context,dark:Boolean):ColorScheme =
 if(android.os.Build.VERSION.SDK_INT>=31){
  if(dark)dynamicDarkColorScheme(context)else dynamicLightColorScheme(context)
 }else if(dark)darkColorScheme(primary=Color(0xFFFFAB72),secondary=Color(0xFFC1490A),background=Color(0xFF0B1629),surface=Color(0xFF172B46))
 else lightColorScheme(primary=Color(0xFFC1490A),secondary=Color(0xFF142744),background=Color(0xFFE4EBF2),surface=Color(0xFFF9FAFC),onPrimary=Color.White)
