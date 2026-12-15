package cm.naxa.loyable
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.foundation.clickable
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.activity.compose.PredictiveBackHandler
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowCompat
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.Spring
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import kotlinx.coroutines.flow.collect
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.platform.testTag
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.CancellationException
private val copy=mapOf("fr" to mapOf("login_title" to "Bienvenue","login_subtitle" to "Connecte-toi à ton espace professionnel.","login_identifier" to "Identifiant LOYABLE","password" to "Mot de passe","remember_me" to "Rester connecté sur cet appareil","sign_in" to "Se connecter","sign_out" to "Se déconnecter","forgot_password" to "Mot de passe oublié ?","show" to "Afficher","hide" to "Masquer","recovery_title" to "Récupérer mon accès","recovery_explainer" to "Ton responsable t’aidera à retrouver ton accès après vérification de ton identité.","recovery_note" to "Note pour le responsable (facultatif)","send_recovery" to "Envoyer la demande","back_to_login" to "Retour à la connexion","change_password_title" to "Sécurise ton compte","change_password_explainer" to "Change le mot de passe temporaire avant de continuer.","current_password" to "Mot de passe temporaire / actuel","new_password" to "Nouveau mot de passe (10 caractères minimum)","confirm_password" to "Confirmer le nouveau mot de passe","save_password" to "Enregistrer le nouveau mot de passe"),
"en" to mapOf("login_title" to "Welcome","login_subtitle" to "Sign in to your professional workspace.","login_identifier" to "LOYABLE ID","password" to "Password","remember_me" to "Stay signed in on this device","sign_in" to "Sign in","sign_out" to "Sign out","forgot_password" to "Forgot password?","show" to "Show","hide" to "Hide","recovery_title" to "Recover access","recovery_explainer" to "Your manager will help you regain access after verifying your identity.","recovery_note" to "Note for the manager (optional)","send_recovery" to "Submit request","back_to_login" to "Back to sign in","change_password_title" to "Secure your account","change_password_explainer" to "Change the temporary password before continuing.","current_password" to "Temporary / current password","new_password" to "New password (at least 10 characters)","confirm_password" to "Confirm new password","save_password" to "Save new password"),
"ff-CM" to mapOf("login_title" to "A jaɓɓaama","login_subtitle" to "Naatu e nokkuure golle maa.","login_identifier" to "Innol LOYABLE","password" to "Finnde","remember_me" to "Heddo e naatugol e kaɓirgol ngol","sign_in" to "Naatu","sign_out" to "Yaltu","forgot_password" to "A yejjitii finnde maa?","show" to "Hollu","hide" to "Suuɗu","recovery_title" to "Heɓtu naatugol maa","recovery_explainer" to "Hooreejo maa maa wallu ma heɓtude naatugol maa.","recovery_note" to "Ɓatakuru to hooreejo (so a yiɗi)","send_recovery" to "Neldu ɗaɓɓitannde","back_to_login" to "Rutto to naatugol","change_password_title" to "Reenu konte maa","change_password_explainer" to "Waylu finnde arande hade naatugol.","current_password" to "Finnde jooni","new_password" to "Finnde hesere (binndi sappo walla ɓuri)","confirm_password" to "Tabbitin finnde hesere","save_password" to "Danndu finnde hesere"),"ar" to mapOf("login_title" to "مرحبًا","login_subtitle" to "سجّل الدخول إلى مساحتك المهنية.","login_identifier" to "معرّف LOYABLE","password" to "كلمة المرور","remember_me" to "البقاء متصلًا على هذا الجهاز","sign_in" to "تسجيل الدخول","sign_out" to "تسجيل الخروج","forgot_password" to "نسيت كلمة المرور؟","show" to "إظهار","hide" to "إخفاء","recovery_title" to "استعادة الوصول","recovery_explainer" to "سيساعدك المسؤول على استعادة الوصول بعد التحقق من هويتك.","recovery_note" to "ملاحظة للمسؤول (اختيارية)","send_recovery" to "إرسال الطلب","back_to_login" to "العودة إلى تسجيل الدخول","change_password_title" to "أمّن حسابك","change_password_explainer" to "غيّر كلمة المرور المؤقتة قبل المتابعة.","current_password" to "كلمة المرور المؤقتة أو الحالية","new_password" to "كلمة مرور جديدة (10 أحرف على الأقل)","confirm_password" to "تأكيد كلمة المرور الجديدة","save_password" to "حفظ كلمة المرور الجديدة"))
private val pinCopy=mapOf("fr" to mapOf("local_pin_title" to "Protection de l’application","local_pin_setup_explainer" to "Crée un code personnel à 4 chiffres. Il sera demandé à chaque retour dans LOYABLE.","local_pin_unlock_explainer" to "Saisis ton code personnel pour retrouver ton espace sécurisé.","local_pin_entry" to "Code à 4 chiffres","local_pin_confirmation" to "Confirmer le code","local_pin_create" to "Enregistrer mon code","local_pin_unlock" to "Déverrouiller","local_pin_four_digits" to "Le code doit contenir exactement 4 chiffres.","local_pin_mismatch" to "Les deux codes ne correspondent pas.","local_pin_invalid_attempts" to "Code incorrect. Il reste %1\$d tentative(s) avant le blocage temporaire.","local_pin_blocked" to "Trop de tentatives. Réessaie dans %1\$d seconde(s).","local_pin_storage_error" to "Protection indisponible. Reconnectez-vous pour réinitialiser le code."),
"en" to mapOf("local_pin_title" to "App protection","local_pin_setup_explainer" to "Create your personal 4-digit code. It will be requested whenever you return to LOYABLE.","local_pin_unlock_explainer" to "Enter your personal code to reopen your secure workspace.","local_pin_entry" to "4-digit code","local_pin_confirmation" to "Confirm code","local_pin_create" to "Save my code","local_pin_unlock" to "Unlock","local_pin_four_digits" to "The code must contain exactly 4 digits.","local_pin_mismatch" to "The two codes do not match.","local_pin_invalid_attempts" to "Incorrect code. %1\$d attempt(s) remain before a temporary lockout.","local_pin_blocked" to "Too many attempts. Try again in %1\$d second(s).","local_pin_storage_error" to "Protection unavailable. Sign in again to reset your code."),
"ff-CM" to mapOf("local_pin_title" to "Kisal aplikasiyoŋ","local_pin_setup_explainer" to "Sos kode maa limoore nay. Ɗaɓɓetee nde a ruttata LOYABLE.","local_pin_unlock_explainer" to "Winndu kode maa ngam naatude e nokkuure maa.","local_pin_entry" to "Kode limoore nay","local_pin_confirmation" to "Tabbitin kode","local_pin_create" to "Danndu kode am","local_pin_unlock" to "Uddit","local_pin_four_digits" to "Kode ngol foti jogaade limoore nay tan.","local_pin_mismatch" to "Kode ɗiɗi ɗin nanndaani.","local_pin_invalid_attempts" to "Kode feewaani. A heddii e etaali %1\$d hade uddude seeɗa.","local_pin_blocked" to "Etaali ɓurii. Eto kadi caggal sekon %1\$d.","local_pin_storage_error" to "Kisal heɓotaako. Naatu kadi ngam waylude kode."),"ar" to mapOf("local_pin_title" to "حماية التطبيق","local_pin_setup_explainer" to "أنشئ رمزًا شخصيًا من أربعة أرقام.","local_pin_unlock_explainer" to "أدخل رمزك الشخصي لفتح مساحتك الآمنة.","local_pin_entry" to "رمز من 4 أرقام","local_pin_confirmation" to "تأكيد الرمز","local_pin_create" to "حفظ الرمز","local_pin_unlock" to "فتح","local_pin_four_digits" to "يجب أن يتكون الرمز من أربعة أرقام.","local_pin_mismatch" to "الرمزان غير متطابقين.","local_pin_invalid_attempts" to "رمز خاطئ. تبقى %1\$d محاولة.","local_pin_blocked" to "محاولات كثيرة. حاول مجددًا بعد %1\$d ثانية.","local_pin_storage_error" to "الحماية غير متاحة. سجّل الدخول لإعادة ضبط الرمز."))
private val flowCopy=mapOf("fr" to mapOf("legal" to "Conditions d’utilisation et confidentialité — acceptation requise.","read" to "Lire les documents","terms" to "Conditions d’utilisation","privacy" to "Politique de confidentialité","accept" to "J’ai lu et j’accepte","continue" to "Continuer","discovery" to "Découvrir LOYABLE","tour" to "Prise en main","discoveryText" to "Gérez votre patrimoine et retrouvez les services correspondant à vos droits.","tourText" to "Retrouvez votre espace personnel. Vos données et vos accès restent protégés.","owner" to "Espace bailleur","manager" to "Espace responsable","associate" to "Espace associé","concierge" to "Espace concierge","tenant" to "Espace locataire","publisher" to "Publication immobilière","support" to "Assistance"),
"en" to mapOf("legal" to "Terms of use and privacy policy — acceptance required.","read" to "Read documents","terms" to "Terms of use","privacy" to "Privacy policy","accept" to "I have read and accept","continue" to "Continue","discovery" to "Discover LOYABLE","tour" to "Getting started","discoveryText" to "Manage your property and find the services available to your role.","tourText" to "Open your personal workspace. Your data and access remain protected.","owner" to "Landlord workspace","manager" to "Manager workspace","associate" to "Associate workspace","concierge" to "Caretaker workspace","tenant" to "Tenant workspace","publisher" to "Property listings","support" to "Support"),
"ff-CM" to mapOf("legal" to "Sarɗiiji kuutorgol e kisal keɓe.","read" to "Janngu ɗerewol","terms" to "Sarɗiiji kuutorgol","privacy" to "Kisal keɓe","accept" to "Mi janngii, mi jaɓii","continue" to "Jokku","discovery" to "Anndu LOYABLE","tour" to "Fuɗɗo","discoveryText" to "Naatu e nokkuure golle maa.","tourText" to "Reenu konte maa.","owner" to "Nokkuure joom suudu","manager" to "Nokkuure hooreejo","associate" to "Nokkuure renndiiɗo","concierge" to "Nokkuure reenooɗo","tenant" to "Nokkuure jooɗiiɗo","publisher" to "Hollude suudu","support" to "Ballal"),"ar" to mapOf("legal" to "يجب قبول شروط الاستخدام وسياسة الخصوصية.","read" to "قراءة المستندات","terms" to "شروط الاستخدام","privacy" to "سياسة الخصوصية","accept" to "قرأت وأوافق","continue" to "متابعة","discovery" to "اكتشف LOYABLE","tour" to "البدء","discoveryText" to "أدر ممتلكاتك واستخدم الخدمات المتاحة حسب صلاحياتك.","tourText" to "مساحتك الشخصية وبياناتك محمية.","owner" to "مساحة المؤجر","manager" to "مساحة المسؤول","associate" to "مساحة الشريك","concierge" to "مساحة المشرف","tenant" to "مساحة المستأجر","publisher" to "الإعلانات العقارية","support" to "الدعم"))
class MainActivity:ComponentActivity(){
 private companion object { var startupPlayed=false }
 private var startupVisible by mutableStateOf(false)
 private var lockGeneration by mutableIntStateOf(0)
 private var incomingTenantEntry by mutableStateOf<String?>(null)
 private fun acceptLink(value:android.content.Intent){
  if(value.action==android.content.Intent.ACTION_VIEW){incomingTenantEntry=value.dataString?.takeIf{TenantEntry.isEntry(it)||ReferralEntry.parse(it)!=null};setIntent(android.content.Intent(android.content.Intent.ACTION_MAIN))}
 }
 override fun onCreate(savedInstanceState:Bundle?){
  super.onCreate(savedInstanceState);enableEdgeToEdge();acceptLink(intent)
  startupVisible=!startupPlayed&&savedInstanceState==null&&android.animation.ValueAnimator.areAnimatorsEnabled()
  startupPlayed=true
  setContent{
   Box(Modifier.fillMaxSize().then(if(startupVisible)Modifier.pointerInput(Unit){
    awaitPointerEventScope{while(true){val event=awaitPointerEvent(androidx.compose.ui.input.pointer.PointerEventPass.Initial);if(event.changes.any{it.pressed&&!it.previousPressed}){startupVisible=false;break}}}
   }else Modifier)){
    LoyableEntry(lockGeneration,incomingTenantEntry){incomingTenantEntry=null}
    if(startupVisible)LoyableStartup{startupVisible=false}
   }
  }
 }
 override fun onNewIntent(intent:android.content.Intent){super.onNewIntent(intent);acceptLink(intent)}
 override fun onStop(){startupVisible=false;lockGeneration++;super.onStop()}
}
@OptIn(ExperimentalFoundationApi::class)
@Composable internal fun LoyableEntry(lockGeneration:Int,incomingTenantEntry:String?=null,apiOverride:LoyableAuth?=null,onLinkConsumed:()->Unit={}){
 val context=LocalContext.current
 val api=remember(apiOverride){apiOverride?:LoyableAuth(context)}
 val vault=remember{SessionVault(context)}
 val offlineStore=remember{OfflineSummaryStore(context)}
 val pinManager=remember{LocalAccessPinManager(context)}
 val biometric=remember{LocalBiometric(context as android.app.Activity)}
 var biometricSignal by remember{mutableStateOf<android.os.CancellationSignal?>(null)}
 DisposableEffect(Unit){onDispose{biometricSignal?.cancel()}}
 var unlocked by remember{mutableStateOf<String?>(null)}
 var pinReset by remember{mutableStateOf(false)}
 var pinResetPassword by remember{mutableStateOf("")}
 var pinRevision by remember{mutableIntStateOf(0)}
 LaunchedEffect(lockGeneration){unlocked=null;pinReset=false;pinResetPassword="";biometricSignal?.cancel();biometricSignal=null}
 fun localScope(s:NativeSession)=s.org+":"+s.member+":"+s.device
 val scope=rememberCoroutineScope()
 var locale by remember{mutableStateOf(context.getSharedPreferences("loyable_locale",0).getString("locale","fr")?.takeIf{it in setOf("fr","en","ff-CM","ar")} ?: "fr")}
 val legacyLocale=if(locale=="ar")"fr" else locale
 val t=copy.getValue(locale)
 val f=flowCopy.getValue(locale)
 LaunchedEffect(locale){context.getSharedPreferences("loyable_locale",0).edit().putString("locale",locale).apply()}
 fun tr(key:String)=t.getValue(key)
 var dark by remember{mutableStateOf(context.getSharedPreferences("loyable_locale",0).getBoolean("dark",false))}
 val themeMotion=remember{LivingLampMotion()}
 val themeScope=rememberCoroutineScope()
 val themeContent=rememberGraphicsLayer()
 var themeJob by remember{mutableStateOf<kotlinx.coroutines.Job?>(null)}
 LaunchedEffect(dark){context.getSharedPreferences("loyable_locale",0).edit().putBoolean("dark",dark).apply()}
 var identifier by remember{mutableStateOf("")}

 var password by remember{mutableStateOf("")}
 var next by remember{mutableStateOf("")}
 var confirm by remember{mutableStateOf("")}
 var note by remember{mutableStateOf("")}
 var rememberMe by remember{mutableStateOf(false)}
 var reveal by remember{mutableStateOf(false)}
 var recovery by remember{mutableStateOf(false)}
 var activationOpen by remember(lockGeneration){mutableStateOf(false)}
 var session by remember{mutableStateOf<NativeSession?>(null)}
 LaunchedEffect(lockGeneration,session?.member,session?.org){themeJob?.cancel();themeJob=null}
 var assistantOpen by remember(session?.org,session?.member,session?.device,lockGeneration){mutableStateOf(false)}
 val navigationScope=session?.let{localScope(it) to it.role}
 val latestNavigationGeneration by rememberUpdatedState(lockGeneration)
 fun canNavigate():Boolean=session?.let{
  latestNavigationGeneration==lockGeneration&&navigationScope==(localScope(it) to it.role)&&it.role in setOf("owner","tenant")&&!it.mustChange&&unlocked==localScope(it)&&it.expiresAt>System.currentTimeMillis()&&(it.role=="owner"||(it.discoveryCompleted&&it.tourCompleted))
 }==true
 val roleNav=canNavigate()
 val exploreMemory=remember(session?.org,session?.member,session?.device,lockGeneration){B5PageMemory()}
 var rootNavigation by remember(session?.org,session?.member,session?.device,session?.role,roleNav,lockGeneration){mutableStateOf(LivingRootNavigation())}
 val selectedNav=rootNavigation.selected
 var backProgress by remember(session?.org,session?.member,session?.device,lockGeneration){mutableFloatStateOf(0f)}
 var backDirection by remember{mutableIntStateOf(1)}
 val drawerState=key(roleNav,lockGeneration){rememberDrawerState(DrawerValue.Closed)}
 var notificationEpoch by remember(session?.org,session?.member,session?.device,lockGeneration){mutableIntStateOf(0)}
 val secondaryRequest=rootNavigation.request
 val directStack=rootNavigation.directStack
 val directRevision=rootNavigation.revision
 val activeDirect=directStack.lastOrNull()
 var busy by remember{mutableStateOf(true)}
 var message by remember{mutableStateOf("")}
 var landlordFocus by remember{mutableStateOf<String?>(null)}
 var referralFocus by remember{mutableStateOf("")}
 LaunchedEffect(incomingTenantEntry){if(incomingTenantEntry!=null){landlordFocus=TenantEntry.landlordCode(incomingTenantEntry);referralFocus=ReferralEntry.parse(incomingTenantEntry)?:"";recovery=false;onLinkConsumed()}}
 fun errorText()=when(locale){"en"->"Unable to complete your request. Please try again or contact support.";"ff-CM"->"Rutto to naatugol.";else->"Impossible de traiter votre demande. Réessayez ou contactez l’assistance."}
 fun authErrorText(e:Exception,initialLogin:Boolean):String {
  val kind=when {
   BuildConfig.LOYABLE_AUTH_URL.isBlank()||BuildConfig.LOYABLE_PUBLIC_KEY.isBlank()->"configuration"
   initialLogin&&canonicalActivationLogin(identifier)==null->"identifier"
   e is java.io.IOException->"network"
   e is AuthFailure && e.status==401->"credentials"
   e is AuthFailure && e.status==403->"forbidden"
   e is AuthFailure && e.status==429->"rate"
   e is AuthFailure && e.status in 500..599->"service"
   else->"unknown"
  }
  // Only categorical diagnostics, never identifiers, passwords, tokens or response bodies.
  android.util.Log.w("LoyableAuth","authentication_failure:"+kind)
  return when(locale){
   "fr"->when(kind){
    "configuration"->"Cette version de LOYABLE ne permet pas la connexion. Installez une version configurée."
    "identifier"->"Format d’identifiant incorrect. Utilisez votre identifiant LOYABLE attribué."
    "network"->"Connexion réseau indisponible. Vérifiez votre connexion Internet."
    "credentials"->"Identifiant ou mot de passe incorrect, ou session expirée."
    "forbidden"->"Accès refusé. Contactez l’assistance LOYABLE."
    "rate"->"Trop de tentatives. Réessayez plus tard."
    "service"->"Service de connexion temporairement indisponible."
    else->errorText()
   }
   "en"->when(kind){
    "configuration"->"This LOYABLE build is not configured for sign-in."
    "identifier"->"Invalid identifier format. Use your assigned LOYABLE ID."
    "network"->"Network unavailable. Check your internet connection."
    "credentials"->"Incorrect identifier or password, or expired session."
    "forbidden"->"Access denied. Contact LOYABLE support."
    "rate"->"Too many attempts. Try again later."
    "service"->"Sign-in service temporarily unavailable."
    else->errorText()
   }
   else->errorText()
  }
 }
 fun persist(s:NativeSession){offlineStore.clear();if(rememberMe)vault.save(s) else vault.clear();unlocked=null;session=s}
 var restoreAttempt by remember{mutableIntStateOf(0)}
 var restoreRetry by remember{mutableStateOf(false)}
 LaunchedEffect(restoreAttempt){
  busy=true;restoreRetry=false
  try{val binding=withContext(Dispatchers.IO){vault.loadBinding()};if(binding!=null){
    val s=withContext(Dispatchers.IO){api.refresh(binding.getString("token"))}
    require(s.member==binding.getString("member")&&s.org==binding.getString("org")&&s.device==binding.getString("device"))
    rememberMe=true;persist(s);message=""
  }}catch(e:CancellationException){throw e}catch(e:Exception){
   if(SessionRestorePolicy.retryable(e)){restoreRetry=true;message=errorText()}
   else{runCatching{vault.clear();offlineStore.clear()}}
  }finally{busy=false}
 }
 LaunchedEffect(session){val s=session?:return@LaunchedEffect;kotlinx.coroutines.delay((s.expiresAt-System.currentTimeMillis()).coerceAtLeast(0));session=null}
 fun submit(){if(busy)return;busy=true;message="";scope.launch{
  try{val s=session
   if(s!=null&&s.mustChange){val out=withContext(Dispatchers.IO){api.changePassword(s,password,next,rememberMe)};require(out.member==s.member&&out.org==s.org&&out.device==s.device&&!out.mustChange);persist(out)}
   else if(recovery){withContext(Dispatchers.IO){api.recovery(identifier,note)};message=tr("recovery_explainer")}
   else{val out=withContext(Dispatchers.IO){api.login(identifier,password,rememberMe)};persist(out)}
  }catch(e:CancellationException){throw e}catch(e:Exception){message=authErrorText(e,session==null&&!recovery)}finally{password="";next="";confirm="";busy=false}
 }}
 val ownProfile=remember(session?.let{localScope(it)},session?.role,roleNav,lockGeneration){LivingProfileState()}
 LaunchedEffect(roleNav,session?.access,lockGeneration){
  val current=session
  if(roleNav&&current!=null){
   ownProfile.busy=true
   try{ownProfile.photo=readOwnProfile(api,current);ownProfile.failed=false}
   catch(e:CancellationException){throw e}catch(_:Exception){ownProfile.failed=true}
   finally{ownProfile.busy=false}
  }
 }
 // Keep root positions in volatile authorized-session memory; never persist business navigation state.
 val rootScrolls=remember(navigationScope,roleNav,lockGeneration){LivingRootDestination.values().associateWith{androidx.compose.foundation.ScrollState(0)}}
 val fallbackScroll=key(roleNav,lockGeneration){rememberScrollState()}
 val entryScroll=if(roleNav)rootScrolls.getValue(rootNavigation.root) else fallbackScroll
 val focusManager=LocalFocusManager.current
 // Recheck current authorization at each route boundary; UI visibility alone is not authority.
 fun navigateLiving(target:Int,shortcut:String?=null){
  if(!canNavigate())return
  if(shortcut!=null&&session?.role?.let{LivingShortcut.allowed(shortcut,target,it)}!=true)return
  val next=rootNavigation.navigate(target,shortcut)
  if(next==rootNavigation)return
  backProgress=0f;focusManager.clearFocus(force=true);rootNavigation=next
 }
 fun completeLivingBack(expectedRevision:Long){
  if(!canNavigate())return
  val next=rootNavigation.back(expectedRevision)
  if(next==rootNavigation)return
  focusManager.clearFocus(force=true);backProgress=0f;rootNavigation=next
 }
 fun openDirect(destination:LivingDirectDestination){
  if(!canNavigate())return
  val role=session?.role?:return
  val next=rootNavigation.openDirect(destination,role)
  if(next==rootNavigation)return
  focusManager.clearFocus(force=true);backProgress=0f;rootNavigation=next
 }
 fun closeDirect(expectedRevision:Long){
  if(!canNavigate())return
  val next=rootNavigation.closeDirect(expectedRevision)
  if(next==rootNavigation)return
  focusManager.clearFocus(force=true);backProgress=0f;rootNavigation=next
 }
 BackHandler(enabled=roleNav&&activeDirect!=null&&!drawerState.isOpen&&!assistantOpen){closeDirect(directRevision)}
 LaunchedEffect(roleNav,lockGeneration){drawerState.snapTo(DrawerValue.Closed)}
 PredictiveBackHandler(enabled=roleNav&&activeDirect==null&&selectedNav!=0&&!drawerState.isOpen&&!assistantOpen){events->
  val revisionAtStart=rootNavigation.revision
  try{events.collect{event->if(rootNavigation.revision==revisionAtStart){backProgress=event.progress.coerceIn(0f,1f);backDirection=if(event.swipeEdge==0)1 else -1}};completeLivingBack(revisionAtStart)}
  finally{backProgress=0f}
 }
 // Explicit root entry starts at the top; back and direct overlay dismissal keep the origin position.
 LaunchedEffect(roleNav,rootNavigation.scrollResetSerial){if(roleNav&&secondaryRequest==null)entryScroll.scrollTo(0)}
 LaunchedEffect(roleNav,landlordFocus,referralFocus){if(roleNav){if(session?.role=="tenant"&&landlordFocus!=null)navigateLiving(1) else if(session?.role=="owner"&&referralFocus.isNotBlank())openDirect(LivingDirectDestination.SUBSCRIPTION)}}
 // Keep a true white canvas and brand accents in the light theme.
 val colors=if(dark)LoyableDark else LoyableLight
 val compactContent=LocalDensity.current.fontScale<=1.25f
 val configuration=LocalConfiguration.current
 val heroOnHome=roleNav&&activeDirect==null&&selectedNav==0&&compactContent&&configuration.screenHeightDp>=650
 val heroOnLogin=session==null&&!recovery&&!restoreRetry&&compactContent&&configuration.screenHeightDp>=740
 val immersiveHero=heroOnHome||heroOnLogin
 val heroHeight=livingHeroHeightDp(configuration.screenHeightDp).dp
 val topInset=WindowInsets.safeDrawing.asPaddingValues().calculateTopPadding()
 val heroAsset=if(heroOnLogin)"images/editorial/dec02/photo-15.jpg" else if(session?.role=="owner")"images/editorial/slides/photo-06.jpg" else "images/editorial/interieur-lumiere.jpg"
 SideEffect{val window=(context as android.app.Activity).window;val controller=WindowCompat.getInsetsController(window,window.decorView);controller.isAppearanceLightStatusBars=!dark&&!immersiveHero;controller.isAppearanceLightNavigationBars=!dark}
 CompositionLocalProvider(LocalLayoutDirection provides if(locale=="ar") LayoutDirection.Rtl else LayoutDirection.Ltr){MaterialTheme(colorScheme=colors,shapes=LoyableShapes,typography=loyableTypography(locale)){Surface(Modifier.fillMaxSize(),color=colors.background){
 ModalNavigationDrawer(drawerState=drawerState,gesturesEnabled=roleNav&&drawerState.isOpen,drawerContent={
  if(roleNav)ModalDrawerSheet(drawerState=drawerState,modifier=if(drawerState.currentValue==DrawerValue.Open&&drawerState.targetValue==DrawerValue.Open)Modifier.testTag("living-drawer-ready") else Modifier){
   val drawerScroll=rememberScrollState()
   LaunchedEffect(drawerState.isOpen){if(drawerState.isOpen)drawerScroll.scrollTo(0)}
   Column(Modifier.fillMaxHeight().padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
    Image(painterResource(R.drawable.loyable_ui_wordmark),"LOYABLE",modifier=Modifier.width(118.dp).height(30.dp),contentScale=ContentScale.Fit)
    val labels=loyableNavLabels(session!!.role,locale)
    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
     LivingProfileAvatar(ownProfile,locale){navigateLiving(4);scope.launch{drawerState.close()}}
     Text(f.getValue(session!!.role),style=MaterialTheme.typography.titleMedium)
    }
    NavigationDrawerItem(label={Text(labels[4])},selected=activeDirect==null&&selectedNav==4,onClick={navigateLiving(4);scope.launch{drawerState.close()}},modifier=Modifier.testTag("living-drawer-4"),icon={LoyableNavIcon(4,selectedNav==4)})
    NavigationDrawerItem(label={Text(labels[3])},selected=activeDirect==null&&selectedNav==3,onClick={navigateLiving(3);scope.launch{drawerState.close()}},modifier=Modifier.testTag("living-drawer-services"),icon={LoyableNavIcon(3,selectedNav==3)})
    Column(Modifier.weight(1f).verticalScroll(drawerScroll),verticalArrangement=Arrangement.spacedBy(8.dp)){
    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
     LoyableLanguageMenu(locale){locale=it;message=""}
     Text(when(locale){"en"->"Dark theme";"ar"->"المظهر الداكن";"ff-CM"->"Jamma";else->"Mode nuit"},modifier=Modifier.weight(1f))
     Switch(checked=dark,onCheckedChange={dark=it},modifier=Modifier.testTag("living-drawer-theme"))
    }
    HorizontalDivider()
    LivingDirectDestination.available(session!!.role).forEach{destination->
     NavigationDrawerItem(label={Text(destination.title(locale))},selected=activeDirect==destination,onClick={openDirect(destination);scope.launch{drawerState.close()}},modifier=Modifier.testTag("living-drawer-secondary-"+destination.id))
    }
    }
   }
  }
 }){
 Box(Modifier.fillMaxSize(),contentAlignment=Alignment.TopCenter){
 Box(Modifier.fillMaxSize().drawWithContent{
  themeContent.record { drawRect(colors.background);this@drawWithContent.drawContent() }
  drawLayer(themeContent)
 },contentAlignment=Alignment.TopCenter){
 val s=session
 val animateHero=heroOnHome&&livingMotionEnabled()
 val heroScrollRange=with(LocalDensity.current){144.dp.toPx()}
 if(immersiveHero)LivingEdgeHero(heroAsset,heroHeight){
  if(animateHero)(entryScroll.value/heroScrollRange).coerceIn(0f,1f) else 0f
 }
 // Keep the actual brand artwork; use an opaque light backing in dark mode instead of tinting it.
 @Composable fun EntryBrand(modifier:Modifier,compact:Boolean=false){
  Surface(modifier=modifier.height(if(compact)36.dp else 44.dp).semantics(mergeDescendants=true){contentDescription="LOYABLE"},shape=MaterialTheme.shapes.small,color=if(dark||immersiveHero)Color.White else Color.Transparent){
   Image(painterResource(R.drawable.loyable_ui_wordmark),null,modifier=Modifier.fillMaxSize().padding(horizontal=4.dp,vertical=2.dp),contentScale=ContentScale.Fit)
  }
 }
 @Composable fun EntryHeader(){
  if(!roleNav){
   // Preserve the compact sign-in layout and its existing qualification.
   LoyableModule {
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.SpaceBetween){
     EntryBrand(Modifier.weight(1f,fill=false).width(172.dp))
     Row(verticalAlignment=Alignment.CenterVertically){
      LoyableLanguageMenu(locale){locale=it;message=""}
      Spacer(Modifier.width(36.dp))
     }
    }
   }
  }else{
   @Composable fun Menu(){
    IconButton(onClick={scope.launch{drawerState.open()}},modifier=Modifier.size(48.dp).testTag("living-drawer-open").semantics{contentDescription=when(locale){"en"->"Open navigation menu";"ar"->"افتح القائمة";"ff-CM"->"Uddit dosol";else->"Ouvrir le menu"}}){Icon(painterResource(R.drawable.ly_symbol_menu),contentDescription=null,tint=if(immersiveHero)Color.White else LocalContentColor.current)}
   }
   @Composable fun Brand(modifier:Modifier){
    Box(modifier,contentAlignment=Alignment.CenterStart){
     EntryBrand(Modifier.widthIn(max=120.dp).fillMaxWidth().testTag("living-header-wordmark"),compact=true)
    }
   }
   @Composable fun Actions(){
    Row(verticalAlignment=Alignment.CenterVertically){
     IconButton(onClick={openDirect(LivingDirectDestination.NOTIFICATIONS)},modifier=Modifier.size(48.dp).testTag("living-notifications")){Icon(painterResource(R.drawable.ly_symbol_notifications),when(locale){"en"->"Notifications";"ar"->"الإشعارات";"ff-CM"->"Tintine";else->"Notifications"},tint=if(immersiveHero)Color.White else LocalContentColor.current)}
     val role=session?.role
     if(role!=null&&activeDirect==null)LivingContextMenu(role,rootNavigation.root,locale,active=canNavigate()&&!drawerState.isOpen&&!assistantOpen,onShortcut={shortcut->navigateLiving(shortcut.destination.index,shortcut.id)},onDirect={destination->openDirect(destination)},onPhoto=immersiveHero)
    }
   }
   BoxWithConstraints(Modifier.fillMaxWidth().testTag("living-auth-header")){
    if(maxWidth>=260.dp){
     Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
      Menu()
      Brand(Modifier.weight(1f))
      Actions()
     }
    }else{
     Column(Modifier.fillMaxWidth()){
      Row(verticalAlignment=Alignment.CenterVertically){Menu();Brand(Modifier.weight(1f))}
      Box(Modifier.fillMaxWidth(),contentAlignment=Alignment.CenterEnd){Actions()}
     }
    }
   }
  }
 }
 val assistantOwner=session?.takeIf{activeDirect==null&&it.role=="owner"&&!it.mustChange&&unlocked==localScope(it)&&it.expiresAt>System.currentTimeMillis()}
 val assistantLabel=when(locale){"en"->"Open property assistant";"ar"->"افتح المساعد العقاري";"ff-CM"->"Uddit ballal cuudi";else->"Ouvrir l’assistant immobilier"}
 Column(Modifier.widthIn(max=920.dp).fillMaxWidth().fillMaxHeight().windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top+WindowInsetsSides.Horizontal)).navigationBarsPadding().imePadding().padding(start=if(roleNav&&compactContent)12.dp else 16.dp,end=if(roleNav&&compactContent)12.dp else 16.dp,top=if(s==null)4.dp else 6.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(if(s==null)4.dp else 8.dp)){
 if(roleNav||heroOnLogin)EntryHeader()
 if(immersiveHero)Spacer(Modifier.height((heroHeight-topInset-(if(heroOnHome)74.dp else 56.dp)).coerceAtLeast(0.dp)))
 BoxWithConstraints(Modifier.weight(1f).fillMaxWidth().testTag("living-content-viewport").then(if(immersiveHero)Modifier.clip(RoundedCornerShape(topStart=24.dp,topEnd=24.dp)).background(colors.background).padding(horizontal=10.dp,vertical=8.dp) else Modifier)){
 val compactLogin=s==null&&maxHeight<650.dp
 val shortLogin=s==null&&maxHeight<440.dp
 // Keep primary form composition but place only the current destination.
 Layout(content={
 Column(Modifier.fillMaxSize().then(if(activeDirect!=null&&roleNav)Modifier.clearAndSetSemantics{} else Modifier).testTag(if(roleNav)"living-authenticated-scroll" else if(s==null)"living-login-fixed" else "living-entry-scroll").then(if(s!=null)Modifier.verticalScroll(entryScroll) else if(heroOnLogin)Modifier.verticalScroll(fallbackScroll) else Modifier).padding(bottom=if(s==null)0.dp else 20.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(if(s==null)4.dp else if(roleNav&&compactContent)8.dp else 12.dp)){
 if(!roleNav&&!shortLogin&&!heroOnLogin)EntryHeader()
 if(s==null&&!shortLogin&&!recovery&&!restoreRetry&&!heroOnLogin)LoyableLoginHero(locale,compactLogin)
 if(!roleNav&&s!=null)Text(tr(if(s.mustChange)"change_password_title" else if(recovery)"recovery_title" else "login_title"),style=MaterialTheme.typography.headlineMedium)
 if(s!=null&&!(roleNav&&(selectedNav==0||(s.role=="owner"&&selectedNav==1))))Spacer(Modifier.height(12.dp))
 if(s==null||s.mustChange){
 LoyableLoginFrame(s==null){
 if(s==null)Text(if(recovery)tr("recovery_title") else when(locale){"en"->"Sign in to LOYABLE";"ar"->"تسجيل الدخول إلى LOYABLE";"ff-CM"->"Naatu e LOYABLE";else->"Connexion à LOYABLE"},style=if(compactLogin)MaterialTheme.typography.titleLarge else MaterialTheme.typography.headlineMedium,modifier=Modifier.fillMaxWidth(),textAlign=androidx.compose.ui.text.style.TextAlign.Center)
 Text(if(s==null&&!recovery)when(locale){"en"->"Access your property owner workspace";"ar"->"الوصول إلى مساحة المالك";"ff-CM"->"Naatu e nokkuure joom suudu maa";else->"Accéder à votre espace propriétaire"} else tr(if(s?.mustChange==true)"change_password_explainer" else "recovery_explainer"),modifier=Modifier.fillMaxWidth(),textAlign=androidx.compose.ui.text.style.TextAlign.Center,style=MaterialTheme.typography.bodyMedium)
 if(s==null&&restoreRetry){
  var offlineOpen by remember{mutableStateOf(false)}
  TextButton(onClick={offlineOpen=true}){Text(when(locale){"en"->"Offline summary";"ar"->"ملخص دون اتصال";"ff-CM"->"Tonngol";else->"Consulter mon résumé hors connexion"})}
  if(offlineOpen)Dialog(onDismissRequest={offlineOpen=false}){Surface(shape=MaterialTheme.shapes.large){Column(Modifier.padding(16.dp).verticalScroll(rememberScrollState())){OfflineSummaryPanel(api,null,locale);TextButton(onClick={offlineOpen=false}){Text(when(locale){"en"->"Close";"ar"->"إغلاق";"ff-CM"->"Uddu";else->"Fermer"})}}}}
 }
 if(s==null&&restoreRetry)TextButton(onClick={restoreAttempt++},enabled=!busy){Text(when(locale){"en"->"Retry saved session";"ff-CM"->"Fuɗɗito naatugol";else->"Réessayer la session enregistrée"})}
 
 if(s==null)OutlinedTextField(identifier,{identifier=it.uppercase()},label={Text(tr("login_identifier"))},placeholder={Text("LY-000000")},singleLine=true,modifier=Modifier.fillMaxWidth().testTag("living-login-id"))

 if(recovery&&s==null)OutlinedTextField(note,{note=it.take(500)},label={Text(tr("recovery_note"))},modifier=Modifier.fillMaxWidth())
 else{
 OutlinedTextField(password,{password=it},label={Text(tr(if(s?.mustChange==true)"current_password" else "password"))},singleLine=true,visualTransformation=if(reveal)VisualTransformation.None else PasswordVisualTransformation(),trailingIcon={TextButton(onClick={reveal=!reveal}){Text(tr(if(reveal)"hide" else "show"))}},modifier=Modifier.fillMaxWidth().testTag("living-login-password"))
 if(s?.mustChange==true){OutlinedTextField(next,{next=it},label={Text(tr("new_password"))},visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth());OutlinedTextField(confirm,{confirm=it},label={Text(tr("confirm_password"))},visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth())}
 else Row(verticalAlignment=Alignment.CenterVertically){Checkbox(rememberMe,{rememberMe=it});Text(tr("remember_me"))}
 }
 Button(onClick={submit()},enabled=!busy&&(if(s?.mustChange==true)password.isNotBlank()&&next.length>=10&&next==confirm else identifier.isNotBlank()&&(recovery||password.isNotBlank())),colors=ButtonDefaults.buttonColors(containerColor=colors.primary,contentColor=colors.onPrimary),modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){if(busy)CircularProgressIndicator(Modifier.size(20.dp))else Text(tr(if(s?.mustChange==true)"save_password" else if(recovery)"send_recovery" else "sign_in"))}
 if(s==null)TextButton(onClick={recovery=!recovery;password="";message=""},enabled=!busy){Text(tr(if(recovery)"back_to_login" else "forgot_password"))}
 if(s==null&&!recovery)TextButton(onClick={password="";message="";activationOpen=true},enabled=!busy){Text("Première connexion")}
 if(s==null&&activationOpen)ActivationV2Dialog(api,identifier,onClose={activationOpen=false},onActivated={id->identifier=id;password="";activationOpen=false;message="Compte activé. Connectez-vous avec vos nouveaux accès."})
 if(s==null){
  HorizontalDivider()
  val contactPrefix=when(locale){"en"->"Don't have an account yet?";"ar"->"ليس لديك حساب بعد؟";"ff-CM"->"A alaa konte tawo?";else->"Vous n’avez pas encore de compte ?"}
  val contactLabel=when(locale){"en"->"Contact NAXA";"ar"->"تواصل مع NAXA";"ff-CM"->"Jokkondir e NAXA";else->"Contactez NAXA"}
  val contactColor=MaterialTheme.colorScheme.primary
  Text(buildAnnotatedString{
   append(contactPrefix);append(" ")
   withLink(LinkAnnotation.Url(LOYABLE_NAXA_WHATSAPP,TextLinkStyles(style=SpanStyle(color=contactColor,fontWeight=FontWeight.SemiBold,textDecoration=TextDecoration.Underline)),linkInteractionListener={
    val intent=android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse(LOYABLE_NAXA_WHATSAPP))
    try{context.startActivity(intent)}catch(_:android.content.ActivityNotFoundException){message=when(locale){"en"->"No browser available.";"ar"->"لا يوجد متصفح متاح.";"ff-CM"->"Wanngorde heɓotaako.";else->"Aucun navigateur disponible."}}
   })){append(contactLabel)}
  },modifier=Modifier.fillMaxWidth().testTag("living-login-contact-naxa"),style=MaterialTheme.typography.bodyMedium,textAlign=androidx.compose.ui.text.style.TextAlign.Center)
  if(message.isNotEmpty())Text(message)
 }
 }
  
 }else if(unlocked!=localScope(s)){
 val pinScope=localScope(s)
 val resetLabel=when(locale){"en"->"Reset forgotten PIN";"ff-CM"->"Waylu kode yejjitaande";else->"Réinitialiser le code oublié"}
 if(pinReset){
  Text(resetLabel)
  OutlinedTextField(pinResetPassword,{pinResetPassword=it.take(256)},label={Text(tr("password"))},enabled=!busy,visualTransformation=PasswordVisualTransformation(),singleLine=true,modifier=Modifier.fillMaxWidth())
  Button(enabled=!busy&&pinResetPassword.isNotBlank(),onClick={
   busy=true;message="";val expected=lockGeneration;val proof=pinResetPassword;pinResetPassword=""
   scope.launch{try{
    withContext(Dispatchers.IO){api.verifyPinReset(s.access,proof)}
    if(session==s&&expected==lockGeneration&&s.expiresAt>System.currentTimeMillis()){
     biometric.set(pinScope,false);check(pinManager.resetAfterValidatedLogin(pinScope));pinRevision++;pinReset=false
    }
   }catch(e:CancellationException){throw e}catch(e:Exception){message=errorText()}finally{busy=false}}
  }){Text(f.getValue("continue"))}
  TextButton(enabled=!busy,onClick={pinReset=false;pinResetPassword=""}){Text(tr("back_to_login"))}
 }else{
  key(pinScope,pinRevision){LocalPinPanel(pinManager,pinScope,locale){if(session==s&&s.expiresAt>System.currentTimeMillis())unlocked=pinScope}}
  if(pinManager.isConfigured(pinScope))TextButton(enabled=!busy,onClick={biometricSignal?.cancel();pinReset=true;pinResetPassword=""}){Text(resetLabel)}
  if(LocalBiometricPolicy.allowed(pinManager.canUseBiometric(pinScope),biometric.enabled(pinScope),biometric.available(),session==s,s.expiresAt,System.currentTimeMillis()))TextButton(enabled=!busy,onClick={if(pinManager.canUseBiometric(pinScope)){biometricSignal?.cancel();val expected=lockGeneration;biometricSignal=biometric.authenticate("LOYABLE",tr("back_to_login")){if(session==s&&lockGeneration==expected&&s.expiresAt>System.currentTimeMillis()&&pinManager.canUseBiometric(pinScope))unlocked=pinScope}}}){Text(if(locale=="en")"Use biometrics" else if(locale=="ff-CM")"Uddit" else "Déverrouillage biométrique")}
 }
 }else{
 if((!roleNav||selectedNav==4)&&biometric.available()){var opted by remember(localScope(s)){mutableStateOf(biometric.enabled(localScope(s)))};Row(verticalAlignment=Alignment.CenterVertically){Checkbox(opted,{biometric.set(localScope(s),it);opted=it});Text(if(locale=="en")"Enable biometrics" else if(locale=="ff-CM")"Kisal kaɓirgol" else "Activer la biométrie")}}
 if(s.role!="owner"&&(!s.discoveryCompleted||!s.tourCompleted)){val step=if(s.discoveryCompleted)"tour" else "discovery";Text(f.getValue(step),style=MaterialTheme.typography.titleLarge);Text(f.getValue(if(step=="tour")"tourText" else "discoveryText"));Button(enabled=!busy,onClick={busy=true;scope.launch{try{withContext(Dispatchers.IO){api.onboard(s.access,step)};if(session==s)session=if(step=="tour")s.copy(tourCompleted=true)else s.copy(discoveryCompleted=true)}catch(e:CancellationException){throw e}catch(e:Exception){message=errorText()}finally{busy=false}}}){Text(f.getValue("continue"))}}else{
 if(roleNav){
  val labels=loyableNavLabels(s.role,locale)
  val owner=s.role=="owner"
  // Form objects outlive an individual destination composition, never an authorization scope.
  val propertyState=remember(localScope(s),s.role,lockGeneration){PropertyWorkspaceState()}
  val tenantState=remember(localScope(s),s.role,lockGeneration){TenantDossierReadState()}
  val propertyDraft=remember(localScope(s),s.role,lockGeneration){PropertyWorkspaceDraft(LivingSections.propertyWorkspace.minOrNull()!!)}
  val financeDraft=remember(localScope(s),s.role,lockGeneration){PropertyWorkspaceDraft(LivingSections.financeWorkspace.minOrNull()!!)}
  val tenantMaintenanceDraft=remember(localScope(s),s.role,lockGeneration){TenantMaintenanceDraft()}
  val propertyB5Memory=remember(localScope(s),s.role,lockGeneration){B5RootMemory()}
  val serviceB5Memory=remember(localScope(s),s.role,lockGeneration){B5RootMemory()}
  val propertyAdvancedDraft=remember(localScope(s),s.role,lockGeneration){PropertyAdvancedDraft(livingAdvancedTabs(owner,LivingSections.propertyAdvanced).firstOrNull()?:0)}
  val financeAdvancedDraft=remember(localScope(s),s.role,lockGeneration){PropertyAdvancedDraft(livingAdvancedTabs(owner,LivingSections.financeAdvanced).firstOrNull()?:0)}
  var tenantDeclarationsSelected by remember(localScope(s),s.role,lockGeneration){mutableStateOf(false)}
  LivingRouteHost(rootNavigation.root,rootNavigation.origin,backProgress,backDirection){destination->
  when(destination){
  LivingRootDestination.HOME->key("living-home:"+localScope(s),lockGeneration){
   Column(Modifier.fillMaxWidth().livingRouteSemantics(0,selectedNav),verticalArrangement=Arrangement.spacedBy(if(compactContent)8.dp else 12.dp)){
    val homeShortcuts=LivingShortcut.available(s.role).filter{it!=LivingShortcut.DECLARATION}
    val homeActive=selectedNav==0&&activeDirect==null&&!drawerState.isOpen&&!assistantOpen
    val openHomeShortcut:(LivingShortcut)->Unit={shortcut->
     if(canNavigate()&&rootNavigation.selected==0&&rootNavigation.directStack.isEmpty()&&!drawerState.isOpen&&!assistantOpen)
      navigateLiving(shortcut.destination.index,shortcut.id)
    }
    Text(f.getValue(s.role),style=MaterialTheme.typography.headlineSmall,color=colors.onBackground,modifier=Modifier.testTag("living-hero-"+s.role))
    // Put the two common decisions before the data-heavy dashboard.
    val mainShortcut=if(owner)LivingShortcut.RECEIPT else LivingShortcut.RENT
    LivingHomeActionPair(
     first={layout->LivingQuickAction(mainShortcut,0,locale,homeActive,primary=true,onNavigate=openHomeShortcut,layout=layout)},
     second={layout->
      if(owner)LivingQuickAction(LivingShortcut.UNIT,1,locale,homeActive,primary=false,onNavigate=openHomeShortcut,layout=layout)
      else FilledTonalButton(enabled=homeActive,onClick={openHomeShortcut(LivingShortcut.DECLARATION)},
       modifier=layout.heightIn(min=48.dp).testTag("living-home-declare-payment"),
       colors=ButtonDefaults.filledTonalButtonColors(containerColor=colors.secondaryContainer,contentColor=colors.onSecondaryContainer)){
       Text(LivingShortcut.DECLARATION.title(locale),textAlign=androidx.compose.ui.text.style.TextAlign.Center)
      }
     }
    )
    if(owner){
     OwnerHomeHoldings(api,s,locale,propertyState,homeActive,
      onPortfolio={navigateLiving(LivingRootDestination.PROPERTY.index)},
      onUnitLeases={id->
       propertyDraft.leaseInspectionUnit.value=id
       propertyDraft.tab.intValue=1
       navigateLiving(LivingRootDestination.PROPERTY.index)
      })
     OwnerRentPhoto(propertyState.data.value,locale,propertyState.busy.value,homeStyle=true)
    }else LoyableTenantHomeSummary(api,s,locale,tenantState,homeActive)
    val remainingShortcuts=if(owner)homeShortcuts.drop(2) else homeShortcuts.drop(1)
    if(remainingShortcuts.isNotEmpty())LivingQuickActions(remainingShortcuts,locale,homeActive,openHomeShortcut,startIndex=if(owner)2 else 1)
    OutlinedButton(enabled=homeActive,onClick={openDirect(LivingDirectDestination.EXPLORE)},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-home-explore")){
     Text(LivingDirectDestination.EXPLORE.title(locale))
    }
    if(!owner){
     TenantHomeReceipt(api,s,legacyLocale,homeActive)
     if(session?.role=="tenant")OutlinedButton(onClick={openDirect(LivingDirectDestination.SUPPORT)},modifier=Modifier.fillMaxWidth().testTag("living-tenant-support")){
      Text(LivingDirectDestination.SUPPORT.title(locale))
     }
    }
   }
  }
  LivingRootDestination.PROPERTY->key("living-property:"+localScope(s),lockGeneration){
   Column(Modifier.fillMaxWidth().livingRouteSemantics(1,selectedNav),verticalArrangement=Arrangement.spacedBy(12.dp)){
    Box(if(owner)Modifier else Modifier.testTag("tenant-home-card")){
     LivingSectionTitle(labels[1],modifier=Modifier.testTag("living-route-heading-1"),compact=owner)
    }
    if(owner){
     Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
      PropertyWorkspace(api,s,locale,propertyState,LivingSections.propertyWorkspace,false,false,selectedNav in 0..2,secondaryRequest.takeIf{selectedNav==1},loadEpoch=selectedNav,draft=propertyDraft)
     }
     LoyableModule{TenantAccounts(api,s,legacyLocale,active=selectedNav==1)}
     LoyableModule{PropertyDraftPanel(api,s,locale)}
     LoyableModule{B5Pages(api,s,locale,LivingSections.propertyPages,memory=propertyB5Memory)}
    }else{
     Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(4.dp)){
      TenantDossiers(api,s,locale,tenantState,showMaintenance=false,focusRequest=secondaryRequest.takeIf{selectedNav==1})
     }
     key(landlordFocus){LoyableModule{TenantMemberships(api,s,legacyLocale,landlordFocus){landlordFocus=null}}}
     LoyableModule{PrivateDraftPanel(s,legacyLocale)}
    }
    LoyableModule{PropertyAdvanced(api,s,legacyLocale,LivingSections.propertyAdvanced,draft=propertyAdvancedDraft)}
    
   }
  }
  LivingRootDestination.FINANCE->key("living-finance:"+localScope(s),lockGeneration){
   Column(Modifier.fillMaxWidth().livingRouteSemantics(2,selectedNav),verticalArrangement=Arrangement.spacedBy(if(owner)12.dp else 8.dp)){
    LivingSectionTitle(labels[2],modifier=Modifier.testTag("living-route-heading-2"))
    if(owner)LoyableModule{PropertyWorkspace(api,s,locale,propertyState,LivingSections.financeWorkspace,false,true,false,secondaryRequest.takeIf{selectedNav==2},draft=financeDraft)}
    if(owner)LoyableModule{OfflineSummaryPanel(api,s,locale)}
    if(owner){
     LoyableModule{PropertyAdvanced(api,s,legacyLocale,LivingSections.financeAdvanced,draft=financeAdvancedDraft)}
     LoyableModule{ReceiptArchive(api,s,legacyLocale)}
     LivingFocusedModule("rent",secondaryRequest.takeIf{selectedNav==2}){ReceiptHistory(api,s,legacyLocale,storyVisible=selectedNav==2&&activeDirect==null)}
    }else{
     val rentShortcut=secondaryRequest.takeIf{selectedNav==2}
     LaunchedEffect(rentShortcut){ if(rentShortcut!=null)tenantDeclarationsSelected=rentShortcut.first==LivingShortcut.DECLARATION.id }
     val documentsLabel=when(locale){"en"->"Receipts";"ar"->"الإيصالات";"ff-CM"->"Seedeeji";else->"Quittances"}
     val declarationsLabel=when(locale){"en"->"Declarations";"ar"->"التصريحات";"ff-CM"->"Hollirde";else->"Déclarations"}
     TabRow(selectedTabIndex=if(tenantDeclarationsSelected)1 else 0,modifier=Modifier.testTag("tenant-rent-card")){
      Tab(selected=!tenantDeclarationsSelected,onClick={tenantDeclarationsSelected=false},text={Text(documentsLabel)},modifier=Modifier.testTag("tenant-rent-documents"))
      Tab(selected=tenantDeclarationsSelected,onClick={tenantDeclarationsSelected=true},text={Text(declarationsLabel)},modifier=Modifier.testTag("tenant-rent-declarations"))
     }
     if(tenantDeclarationsSelected){
      Box(Modifier.testTag("tenant-rent-declarations-panel")){
       Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
        PropertyAdvanced(api,s,legacyLocale,LivingSections.financeAdvanced,draft=financeAdvancedDraft,autoLoad=selectedNav==2&&activeDirect==null)
       }
      }
     }else{
      Box(Modifier.testTag("tenant-rent-documents-panel")){
       Column(verticalArrangement=Arrangement.spacedBy(12.dp)){
        LivingFocusedModule("rent",rentShortcut){ReceiptHistory(api,s,legacyLocale,storyVisible=selectedNav==2&&activeDirect==null&&!tenantDeclarationsSelected)}
        LoyableModule{ReceiptArchive(api,s,legacyLocale)}
       }
      }
     }
    }
   }
  }
  LivingRootDestination.SERVICES->key("living-services:"+localScope(s),lockGeneration){
   Column(Modifier.fillMaxWidth().livingRouteSemantics(3,selectedNav),verticalArrangement=Arrangement.spacedBy(12.dp)){
    Box(if(owner)Modifier else Modifier.testTag("tenant-services-card")){
     LivingSectionTitle(labels[3],modifier=Modifier.testTag("living-route-heading-3"))
    }
    if(!owner)LivingFocusedModule("maintenance",null){TenantDossiers(api,s,locale,tenantState,showSummary=false,autoLoad=false,draft=tenantMaintenanceDraft,focusRequest=secondaryRequest.takeIf{selectedNav==3})}
    LoyableModule{B5Pages(api,s,locale,LivingSections.servicePages,memory=serviceB5Memory)}
    
   }
  }
  LivingRootDestination.ACCOUNT->key("living-profile:"+localScope(s),lockGeneration){
   Column(Modifier.fillMaxWidth().livingRouteSemantics(4,selectedNav),verticalArrangement=Arrangement.spacedBy(12.dp)){
    Box(if(owner)Modifier else Modifier.testTag("tenant-account-card")){
     LivingSectionTitle(labels[4],modifier=Modifier.testTag("living-route-heading-4"))
    }
    if(selectedNav==4)key(localScope(s),lockGeneration){LoyableModule{LivingProfilePhoto(api,s,locale,ownProfile){canNavigate()&&rootNavigation.selected==4&&rootNavigation.directStack.isEmpty()&&session==s}}}
    
    LoyableModule{
      val preferences=when(locale){"en"->"Preferences";"ar"->"التفضيلات";"ff-CM"->"Cuɓe";else->"Préférences"}
      LivingSectionTitle(preferences,compact=true,modifier=Modifier.testTag("living-account-preferences"))
     LoyableTransverse(api,s,locale,emptySet(),true)
    }
   }
  }
  }
  }
 }else if(s.role=="manager"||s.role=="associate"){
  key(localScope(s),lockGeneration){CollaboratorWorkspace(api,s,locale,legacyLocale)}
 }else{
  LoyableModule{Text(f.getValue(s.role),style=MaterialTheme.typography.headlineSmall,color=colors.primary);Text(tr("login_subtitle"),style=MaterialTheme.typography.bodyMedium)}
  key("n6:"+localScope(s),lockGeneration){LoyableModule{LoyableTransverse(api,s,locale)}}
  key("b5:"+localScope(s),lockGeneration){LoyableModule{B5Pages(api,s,locale)}}
  if(s.role=="concierge")key("concierge:"+localScope(s),lockGeneration){LoyableModule{SupervisionTaskPanel(api,s,legacyLocale)}}
  if(s.role=="support")key(localScope(s),lockGeneration){SupportAccounts(api,s,legacyLocale){verified->if(session==s){if(rememberMe)vault.save(verified) else vault.clear();session=verified}}}
 }
 if(locale=="ar")Text("بعض الشاشات القديمة متاحة حاليًا باللغة الفرنسية.")
}
 }
 if(s!=null&&(!roleNav||selectedNav==4))TextButton(onClick={if(!busy){offlineStore.clear();busy=true;biometricSignal?.cancel();biometricSignal=null;session=null;unlocked=null;pinReset=false;pinResetPassword="";scope.launch{try{withContext(Dispatchers.IO){runCatching{api.transverse(s,"n6_push_unregister")};vault.clear();api.logout(s.access)}}catch(e:Exception){message=errorText()}finally{busy=false}}}},enabled=!busy){Text(tr("sign_out"))}
 if(s!=null&&message.isNotEmpty())Text(message)
 }
 if(roleNav&&s!=null&&activeDirect!=null){
  Box(Modifier.fillMaxSize()){
   LivingDirectHost(directStack,locale,{closeDirect(directRevision)}){destination->
    if(destination.allowed(s.role)){
     when(destination){
      LivingDirectDestination.EXPLORE->LivingExploreMarketplace(api,s,locale,exploreMemory)
      LivingDirectDestination.SUBSCRIPTION->BillingPanel(api,s,legacyLocale,referralFocus,showTitle=false)
      LivingDirectDestination.COLLABORATORS->OwnerAccounts(api,s,legacyLocale)
      else->LoyableTransverse(api,s,locale,setOf(destination.id),false,directTab=destination.id)
     }
    }
   }
  }
 }
 },modifier=Modifier.fillMaxSize()){measurables,constraints->
  val active=measurables[if(roleNav&&activeDirect!=null)1 else 0].measure(constraints)
  layout(active.width,active.height){active.placeRelative(0,0)}
 }
 }
 if(roleNav&&(activeDirect==null||activeDirect==LivingDirectDestination.EXPLORE)){
  // Measured siblings: scroll viewport never extends beneath fixed navigation or assistance controls.
  Column(Modifier.fillMaxWidth().testTag("living-fixed-dock"),verticalArrangement=Arrangement.spacedBy(4.dp)){
   if(assistantOwner!=null&&selectedNav==0){
    Box(Modifier.fillMaxWidth(),contentAlignment=Alignment.CenterEnd){
     OutlinedButton(onClick={assistantOpen=true},modifier=Modifier.semantics{contentDescription=assistantLabel},shape=MaterialTheme.shapes.small,colors=ButtonDefaults.outlinedButtonColors(containerColor=colors.surface,contentColor=colors.primary)){
      Text(when(locale){"en"->"Property assistant";"ar"->"المساعد العقاري";"ff-CM"->"Ballal cuudi";else->"Assistant immobilier"})
     }
    }
   }
 val dockIndex=when{activeDirect==LivingDirectDestination.EXPLORE->2;selectedNav==2->3;selectedNav in 0..1->selectedNav;else->-1}
 fun selectDock(i:Int){when(i){0,1->navigateLiving(i);2->openDirect(LivingDirectDestination.EXPLORE);3->navigateLiving(2)}}
 Surface(modifier=Modifier.fillMaxWidth(),color=colors.surface,shadowElevation=4.dp,
  border=BorderStroke(1.dp,colors.outlineVariant),shape=RoundedCornerShape(28.dp)){
  NavigationBar(modifier=Modifier.testTag("living-bottom-bar").livingTabSwipe(dockIndex,locale){selectDock(it)},containerColor=colors.surface,windowInsets=WindowInsets(0,0,0,0)){
   val labels=loyableNavLabels(session!!.role,locale)
   val tabs=listOf(labels[0],labels[1],LivingDirectDestination.EXPLORE.title(locale),labels[2])
   tabs.forEachIndexed{i,label->NavigationBarItem(
    modifier=Modifier.testTag(when(i){2->"living-nav-market";3->"living-nav-2";else->"living-nav-"+i}),
    colors=NavigationBarItemDefaults.colors(selectedIconColor=colors.onPrimaryContainer,
     selectedTextColor=colors.primary,indicatorColor=colors.primaryContainer),
    selected=dockIndex==i,onClick={selectDock(i)},icon={if(i==2)LivingSearchIcon() else LoyableNavIcon(if(i==3)2 else i,dockIndex==i)},
    label={Text(label,style=MaterialTheme.typography.labelSmall,maxLines=2,textAlign=androidx.compose.ui.text.style.TextAlign.Center)},alwaysShowLabel=true)}
  }
 }
  }
 }
 }
 if(assistantOwner!=null&&assistantOpen)Dialog(onDismissRequest={assistantOpen=false},properties=DialogProperties(usePlatformDefaultWidth=false)){Surface(modifier=Modifier.fillMaxWidth(0.94f).fillMaxHeight(0.85f),shape=MaterialTheme.shapes.large){Column(Modifier.fillMaxSize().padding(16.dp)){Text(assistantLabel,style=MaterialTheme.typography.titleLarge);TextButton(onClick={assistantOpen=false}){Text(when(locale){"en"->"Close";"ar"->"إغلاق";"ff-CM"->"Uddu";else->"Fermer"})};Column(Modifier.weight(1f).verticalScroll(rememberScrollState())){OwnerInsightPanel(api,assistantOwner,locale)}}}}
 }
 if(themeMotion.busy)Canvas(Modifier.matchParentSize().testTag("living-theme-transition")){
  val frame=themeMotion.oldFrame
  val alpha=themeMotion.veil.value.coerceIn(0f,1f)
  if(frame!=null)drawImage(frame,dstSize=IntSize(size.width.toInt(),size.height.toInt()),alpha=alpha)
  else drawRect(Color.Black,alpha=alpha)
 }
 if(!roleNav)BoxWithConstraints(Modifier.align(Alignment.TopCenter).widthIn(max=920.dp).fillMaxWidth().fillMaxHeight()){
  val cord=(maxHeight*.18f).coerceIn(64.dp,156.dp)
  LivingHangingLamp(dark,locale,themeMotion,cord,Modifier.align(Alignment.TopEnd).windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal))){
   if(!themeMotion.busy){
    if(android.animation.ValueAnimator.areAnimatorsEnabled()&&themeJob?.isActive!=true)themeJob=themeScope.launch{
     themeMotion.play(dark,{try{themeContent.toImageBitmap()}catch(e:CancellationException){throw e}catch(_:Exception){null}}){dark=!dark}
    }
    else dark=!dark
   }
  }
 }
 }}}}}}

// Keep in-memory form state during tab switches; only the selected route is measured and placed.
@Composable private fun LivingRouteHost(selected:LivingRootDestination,previous:LivingRootDestination,progress:Float,direction:Int,content:@Composable (LivingRootDestination)->Unit){
 val motionEnabled=android.animation.ValueAnimator.areAnimatorsEnabled()
 val visualProgress by animateFloatAsState(if(motionEnabled)progress else 0f,animationSpec=spring(stiffness=Spring.StiffnessMediumLow),label="predictive-back")
 val destinations=LivingRootDestination.values()
 Layout(content={destinations.forEach{destination->key(destination){content(destination)}}},modifier=Modifier.fillMaxWidth()){measurables,constraints->
  check(measurables.size==destinations.size)
  val active=measurables[destinations.indexOf(selected)].measure(constraints.copy(minHeight=0))
  val preview=if(selected!=previous&&selected!=LivingRootDestination.HOME&&visualProgress>0.001f)measurables[destinations.indexOf(previous)].measure(constraints.copy(minHeight=0)) else null
  layout(active.width,active.height){
   preview?.placeRelative(0,0)
   if(visualProgress<=0.001f)active.placeRelative(0,0) else active.placeRelativeWithLayer(0,0){translationX=direction*active.width*visualProgress*.80f;scaleX=1f-.08f*visualProgress;scaleY=scaleX;alpha=1f-.10f*visualProgress;clip=true}
  }
 }
}
private fun Modifier.livingRouteSemantics(index:Int,selected:Int):Modifier =
 if(index==selected)testTag("living-route-"+index) else clearAndSetSemantics{}

@Composable private fun LocalPinPanel(manager:LocalAccessPinManager,memberScope:String,locale:String,onUnlocked:()->Unit){
 val t=pinCopy.getValue(locale)
 val focus=LocalFocusManager.current
 var enrolled by remember(memberScope){mutableStateOf(manager.isConfigured(memberScope))}
 var pin by remember(memberScope){mutableStateOf("")}
 var confirm by remember(memberScope){mutableStateOf("")}
 var message by remember(memberScope){mutableStateOf("")}
 Text(t.getValue("local_pin_title"),style=MaterialTheme.typography.titleLarge)
 Text(t.getValue(if(enrolled)"local_pin_unlock_explainer" else "local_pin_setup_explainer"))
 OutlinedTextField(pin,{pin=it.filter{c->c in '0'..'9'}.take(4)},label={Text(t.getValue("local_pin_entry"))},visualTransformation=PasswordVisualTransformation(),singleLine=true,modifier=Modifier.fillMaxWidth().testTag("living-pin"))
 if(!enrolled)OutlinedTextField(confirm,{confirm=it.filter{c->c in '0'..'9'}.take(4)},label={Text(t.getValue("local_pin_confirmation"))},visualTransformation=PasswordVisualTransformation(),singleLine=true,modifier=Modifier.fillMaxWidth().testTag("living-pin-confirm"))
 Button(enabled=LocalAccessPinPolicy.isValid(pin)&&(enrolled||pin==confirm),onClick={
  val result=if(enrolled)manager.verify(memberScope,pin)else manager.enroll(memberScope,pin)
  pin="";confirm=""
  when(result.code){
   LocalAccessPinCode.SUCCESS->{enrolled=true;message="";focus.clearFocus(force=true);onUnlocked()}
   LocalAccessPinCode.INVALID->message=String.format(t.getValue("local_pin_invalid_attempts"),result.attemptsRemaining)
   LocalAccessPinCode.LOCKED->message=String.format(t.getValue("local_pin_blocked"),((result.retryAtMillis-System.currentTimeMillis()+999)/1000).coerceAtLeast(1))
   else->message=t.getValue("local_pin_storage_error")
  }
 },modifier=Modifier.fillMaxWidth()){Text(t.getValue(if(enrolled)"local_pin_unlock" else "local_pin_create"))}
 if(message.isNotBlank())Text(message,color=MaterialTheme.colorScheme.error)
}

internal const val LOYABLE_NAXA_WHATSAPP="https://wa.me/237681972237"
internal const val LOYABLE_LOGIN_PHOTO="images/editorial/dec02/photo-15.jpg"

@Composable private fun LoyableLanguageMenu(locale:String,onSelect:(String)->Unit){
 var open by remember{mutableStateOf(false)}
 val title=when(locale){"en"->"Choose language";"ar"->"اختر اللغة";"ff-CM"->"Suɓo ɗemngal";else->"Choisir la langue"}
 Box{
  TextButton(onClick={open=true},modifier=Modifier.testTag("living-language-menu").semantics{contentDescription=title}){
   val color=MaterialTheme.colorScheme.primary
   Canvas(Modifier.size(22.dp)){
    val stroke=androidx.compose.ui.graphics.drawscope.Stroke(width=1.5.dp.toPx())
    val radius=size.minDimension*.43f
    drawCircle(color,radius,style=stroke)
    drawOval(color,topLeft=Offset(size.width*.30f,size.height*.07f),size=androidx.compose.ui.geometry.Size(size.width*.40f,size.height*.86f),style=stroke)
    drawLine(color,Offset(size.width*.07f,size.height*.5f),Offset(size.width*.93f,size.height*.5f),strokeWidth=1.5.dp.toPx())
   }
   Spacer(Modifier.width(4.dp));Text(if(locale=="ff-CM")"FF" else locale.uppercase())
  }
  DropdownMenu(expanded=open,onDismissRequest={open=false}){
   listOf("fr" to "Français","en" to "English","ff-CM" to "Fulfulde","ar" to "العربية").forEach{(id,label)->
    DropdownMenuItem(text={Text(label+if(id==locale)" ✓" else "")},onClick={open=false;onSelect(id)})
   }
  }
 }
}

@Composable private fun LoyableLoginHero(locale:String,compact:Boolean){
 val phrases=when(locale){
  "en"->listOf("Property management, every day.","Your home, your peace of mind.","Keep your rental records close.","Manage your property with confidence.","A simpler rental experience.","Your property, at your fingertips.")
  "ar"->listOf("إدارة عقاراتك كل يوم.","مسكنك وراحة بالك.","ملفاتك الإيجارية في متناولك.","أدر ممتلكاتك بثقة.","تجربة إيجار أبسط.","عقاراتك في متناول يدك.")
  "ff-CM"->listOf("Toppitagol cuuɗi ñalnde kala.","Suudu maa, jam maa.","Fiilde maa e juuɗe maa.")
  else->listOf("Votre gestion immobilière au quotidien.","Votre logement, votre tranquillité.","Vos dossiers locatifs à portée de main.","Gérez votre patrimoine en toute confiance.","Simplifiez votre vie locative.","Votre immobilier, toujours à portée de main.","Bailleurs et locataires, plus proches.","L’essentiel de votre immobilier, réuni.")
 }
 var index by remember(locale){mutableIntStateOf(0)}
 LaunchedEffect(locale){while(true){kotlinx.coroutines.delay(4000);index=(index+1)%phrases.size}}
 Column(Modifier.fillMaxWidth().testTag("living-login-hero"),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(4.dp)){
  LoyableEditorialPhoto(locale,LOYABLE_LOGIN_PHOTO,showCaption=false,maxDecodeSize=1400,displayRatio=if(compact)4f else 2.8f)
  Box(Modifier.fillMaxWidth().heightIn(min=if(compact)36.dp else 48.dp),contentAlignment=Alignment.Center){
   androidx.compose.animation.Crossfade(targetState=index,animationSpec=tween(durationMillis=600,easing=androidx.compose.animation.core.FastOutSlowInEasing),label="login-tagline",modifier=Modifier.fillMaxWidth().testTag("living-login-tagline")){current->
    Text(phrases[current],style=if(compact)MaterialTheme.typography.titleSmall else MaterialTheme.typography.titleMedium,color=MaterialTheme.colorScheme.primary,textAlign=androidx.compose.ui.text.style.TextAlign.Center,maxLines=2,modifier=Modifier.fillMaxWidth())
   }
  }
 }
}
@Composable private fun LoyableLoginFrame(login:Boolean,content:@Composable ()->Unit){
 if(login)Column(Modifier.widthIn(max=440.dp).fillMaxWidth().testTag("living-login-frame"),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(2.dp)){content()} else content()
}
@OptIn(ExperimentalSharedTransitionApi::class)
@Composable internal fun LoyableEditorialPhoto(locale:String,asset:String="images/editorial/cuisine-bleue.jpg",showCaption:Boolean=true,maxDecodeSize:Int=1400,interactive:Boolean=false,active:Boolean=true,evidenceTag:String="living-photo-"+asset,displayRatio:Float=16f/9f,onOpen:((androidx.compose.ui.graphics.ImageBitmap,String)->Unit)?=null) {
 val context=LocalContext.current
 var finished by remember(context,asset,maxDecodeSize){mutableStateOf(false)}
 val photograph by produceState<androidx.compose.ui.graphics.ImageBitmap?>(null,context,asset,maxDecodeSize){value=null;finished=false;value=withContext(Dispatchers.IO){listOf(asset).firstNotNullOfOrNull{path->runCatching{run{val bounds=android.graphics.BitmapFactory.Options().apply{inJustDecodeBounds=true};context.assets.open(path).use{android.graphics.BitmapFactory.decodeStream(it,null,bounds)};require(bounds.outWidth>0&&bounds.outHeight>0);var sample=1;while(bounds.outWidth/sample>maxDecodeSize||bounds.outHeight/sample>maxDecodeSize)sample*=2;context.assets.open(path).use{android.graphics.BitmapFactory.decodeStream(it,null,android.graphics.BitmapFactory.Options().apply{inSampleSize=sample})?.asImageBitmap()}}}.getOrNull()}};finished=true}
 val decodedPhoto=photograph
 val description=when(locale){"en"->"Illustrative photograph";"ar"->"صورة توضيحية";"ff-CM"->"Natal hollirgal";else->"Photographie d’illustration"}
 if(decodedPhoto==null){
  if(!finished)LivingSkeletonBlock(Modifier.fillMaxWidth().aspectRatio(displayRatio))
  else Surface(Modifier.fillMaxWidth().aspectRatio(displayRatio),shape=MaterialTheme.shapes.large,color=MaterialTheme.colorScheme.surfaceVariant){
   Box(contentAlignment=Alignment.Center){Text(when(locale){"en"->"Photo unavailable";"ar"->"الصورة غير متاحة";"ff-CM"->"Natal heɓotaako";else->"Photo indisponible"},style=MaterialTheme.typography.bodyMedium)}
  }
 }else if(!interactive){
  Image(bitmap=decodedPhoto,contentDescription=description,modifier=Modifier.fillMaxWidth().aspectRatio(displayRatio).clip(MaterialTheme.shapes.large).testTag(evidenceTag),contentScale=ContentScale.Crop)
 }else{
  if(onOpen==null)LivingPhotoNavigator(decodedPhoto,asset,description,locale,active)
  else{
   val openLabel=when(locale){"en"->"Enlarge photo";"ar"->"تكبير الصورة";"ff-CM"->"Ƴellit natal";else->"Agrandir la photo"}
   Image(bitmap=decodedPhoto,contentDescription=description,modifier=Modifier.fillMaxWidth().aspectRatio(displayRatio).clip(MaterialTheme.shapes.large).clickable(enabled=active,onClickLabel=openLabel){onOpen(decodedPhoto,description)}.testTag(evidenceTag),contentScale=ContentScale.Crop)
  }
 }
 if(showCaption&&decodedPhoto!=null)Text(description,style=MaterialTheme.typography.labelSmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
}


private fun loyableNavLabels(role:String,locale:String):List<String> = when(locale){
 "en"->listOf("Home",if(role=="owner")"Properties" else "My home",if(role=="owner")"Finance" else "Rent","Services","Account")
 "ar"->listOf("الرئيسية",if(role=="owner")"العقارات" else "مسكني",if(role=="owner")"المالية" else "الإيجار","الخدمات","الحساب")
 "ff-CM"->listOf("Jaɓɓorgo",if(role=="owner")"Cuudi" else "Suudu am","Njoɓdi","Carwe","Konte")
 else->listOf("Accueil",if(role=="owner")"Patrimoine" else "Mon logement",if(role=="owner")"Finances" else "Loyers","Services","Compte")
}
@Composable private fun LoyableNavIcon(index:Int,selected:Boolean=false){
 val res=when(index){
  0->if(selected)R.drawable.ly_symbol_home_filled else R.drawable.ly_symbol_home
  1->if(selected)R.drawable.ly_symbol_key_filled else R.drawable.ly_symbol_key
  2->if(selected)R.drawable.ly_symbol_wallet_filled else R.drawable.ly_symbol_wallet
  3->if(selected)R.drawable.ly_symbol_service_filled else R.drawable.ly_symbol_service
  else->if(selected)R.drawable.ly_symbol_person_filled else R.drawable.ly_symbol_person
 }
 Icon(painterResource(res),contentDescription=null,modifier=Modifier.size(24.dp))
}

@Composable private fun LivingHomeActionPair(first:@Composable (Modifier)->Unit,second:@Composable (Modifier)->Unit){
 BoxWithConstraints(Modifier.fillMaxWidth().testTag("living-home-primary-actions")){
  if(maxWidth>=300.dp&&LocalDensity.current.fontScale<=1.1f){
   Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
    first(Modifier.weight(1f));second(Modifier.weight(1f))
   }
  }else{
   Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(4.dp)){
    first(Modifier.fillMaxWidth());second(Modifier.fillMaxWidth())
   }
  }
 }
}

@Composable private fun LivingQuickActions(shortcuts:List<LivingShortcut>,locale:String,active:Boolean,onNavigate:(LivingShortcut)->Unit,startIndex:Int){
 BoxWithConstraints(Modifier.fillMaxWidth()){
  if(maxWidth>=250.dp&&LocalDensity.current.fontScale<=1.3f){
   Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
    shortcuts.forEachIndexed{i,shortcut->LivingQuickAction(shortcut,i+startIndex,locale,active,primary=false,onNavigate=onNavigate,layout=Modifier.weight(1f))}
   }
  }else Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
   shortcuts.forEachIndexed{i,shortcut->LivingQuickAction(shortcut,i+startIndex,locale,active,primary=false,onNavigate=onNavigate)}
  }
 }
}

@Composable private fun LivingQuickAction(shortcut:LivingShortcut,index:Int,locale:String,active:Boolean,primary:Boolean,onNavigate:(LivingShortcut)->Unit,layout:Modifier=Modifier.fillMaxWidth()){
 val interaction=remember{MutableInteractionSource()}
 val pressed by interaction.collectIsPressedAsState()
 val motion=livingMotionEnabled()
 val scale by animateFloatAsState(if(pressed&&motion).97f else 1f,animationSpec=livingMotionSpec(motion,120),label="quick-action")
 val modifier=layout.heightIn(min=48.dp).testTag("living-quick-"+index).graphicsLayer{scaleX=scale;scaleY=scale}
 if(primary)Button(enabled=active,onClick={onNavigate(shortcut)},interactionSource=interaction,modifier=modifier,colors=ButtonDefaults.buttonColors()){Text(shortcut.title(locale))}
 else{
  val colors=MaterialTheme.colorScheme
  val tone=when(shortcut.id){
   "unit","maintenance"->ButtonDefaults.filledTonalButtonColors(containerColor=colors.tertiaryContainer,contentColor=colors.onTertiaryContainer)
   "rent","receipt"->ButtonDefaults.filledTonalButtonColors(containerColor=colors.secondaryContainer,contentColor=colors.onSecondaryContainer)
   else->ButtonDefaults.filledTonalButtonColors(containerColor=colors.primaryContainer,contentColor=colors.onPrimaryContainer)
  }
  FilledTonalButton(enabled=active,onClick={onNavigate(shortcut)},interactionSource=interaction,modifier=modifier,colors=tone){Text(shortcut.title(locale),textAlign=androidx.compose.ui.text.style.TextAlign.Center)}
 }
}

/** App-local swipe, limited to the navigation bar content. Never requests system gesture exclusion. */
@Composable private fun Modifier.livingTabSwipe(selected:Int,locale:String,onNavigate:(Int)->Unit):Modifier {
 val threshold=with(LocalDensity.current){72.dp.toPx()}
 val navigate by rememberUpdatedState(onNavigate)
 return pointerInput(selected,locale,threshold){
  var distance=0f
  detectHorizontalDragGestures(onDragStart={distance=0f},onDragEnd={
   if(kotlin.math.abs(distance)>=threshold){
    val step=(if(distance<0f)1 else -1)*(if(locale=="ar")-1 else 1)
    val target=(selected.coerceIn(0,3)+step).coerceIn(0,3)
    if(target!=selected)navigate(target)
   }
  },onDragCancel={distance=0f}){change,amount->change.consume();distance+=amount}
 }
}

/** Root-scoped action menu; uses the same typed navigation and permission gates as the drawer. */
@Composable private fun LivingContextMenu(role:String,root:LivingRootDestination,locale:String,active:Boolean,onShortcut:(LivingShortcut)->Unit,onDirect:(LivingDirectDestination)->Unit,onPhoto:Boolean=false){
 val shortcuts=LivingShortcut.contextual(role,root)
 val destinations=LivingDirectDestination.contextual(role,root)
 var open by remember(role,root){mutableStateOf(false)}
 LaunchedEffect(active){if(!active)open=false}
 if(shortcuts.isEmpty()&&destinations.isEmpty())return
 val title=when(locale){"en"->"More actions";"ar"->"إجراءات إضافية";"ff-CM"->"Goɗɗum";else->"Autres actions"}
 Box{
  IconButton(enabled=active,onClick={open=true},modifier=Modifier.size(48.dp).testTag("living-context-menu").semantics{contentDescription=title}){Text("⋮",style=MaterialTheme.typography.headlineMedium,color=if(onPhoto)Color.White else LocalContentColor.current)}
  DropdownMenu(expanded=open&&active,onDismissRequest={open=false}){
   shortcuts.forEach{shortcut->DropdownMenuItem(text={Text(shortcut.title(locale))},onClick={open=false;if(active)onShortcut(shortcut)},modifier=Modifier.testTag("living-context-shortcut-"+shortcut.id))}
   if(shortcuts.isNotEmpty()&&destinations.isNotEmpty())HorizontalDivider()
   destinations.forEach{destination->DropdownMenuItem(text={Text(destination.title(locale))},onClick={open=false;if(active)onDirect(destination)},modifier=Modifier.testTag("living-context-direct-"+destination.id))}
  }
 }
}
