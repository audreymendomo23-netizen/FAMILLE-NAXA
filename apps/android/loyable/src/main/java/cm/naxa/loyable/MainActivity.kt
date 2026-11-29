package cm.naxa.loyable
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.CancellationException
private val copy=mapOf("fr" to mapOf("login_title" to "Bienvenue","login_subtitle" to "Connecte-toi à ton espace professionnel.","login_identifier" to "Identifiant LOYABLE","password" to "Mot de passe","remember_me" to "Rester connecté sur cet appareil","sign_in" to "Se connecter","sign_out" to "Se déconnecter","forgot_password" to "Mot de passe oublié ?","show" to "Afficher","hide" to "Masquer","recovery_title" to "Récupérer mon accès","recovery_explainer" to "Ton responsable t’aidera à retrouver ton accès après vérification de ton identité.","recovery_note" to "Note pour le responsable (facultatif)","send_recovery" to "Envoyer la demande","back_to_login" to "Retour à la connexion","change_password_title" to "Sécurise ton compte","change_password_explainer" to "Change le mot de passe temporaire avant de continuer.","current_password" to "Mot de passe temporaire / actuel","new_password" to "Nouveau mot de passe (10 caractères minimum)","confirm_password" to "Confirmer le nouveau mot de passe","save_password" to "Enregistrer le nouveau mot de passe"),
"en" to mapOf("login_title" to "Welcome","login_subtitle" to "Sign in to your professional workspace.","login_identifier" to "LOYABLE ID","password" to "Password","remember_me" to "Stay signed in on this device","sign_in" to "Sign in","sign_out" to "Sign out","forgot_password" to "Forgot password?","show" to "Show","hide" to "Hide","recovery_title" to "Recover access","recovery_explainer" to "Your manager will help you regain access after verifying your identity.","recovery_note" to "Note for the manager (optional)","send_recovery" to "Submit request","back_to_login" to "Back to sign in","change_password_title" to "Secure your account","change_password_explainer" to "Change the temporary password before continuing.","current_password" to "Temporary / current password","new_password" to "New password (at least 10 characters)","confirm_password" to "Confirm new password","save_password" to "Save new password"),
"ff-CM" to mapOf("login_title" to "A jaɓɓaama","login_subtitle" to "Naatu e nokkuure golle maa.","login_identifier" to "Innol LOYABLE","password" to "Finnde","remember_me" to "Heddo e naatugol e kaɓirgol ngol","sign_in" to "Naatu","sign_out" to "Yaltu","forgot_password" to "A yejjitii finnde maa?","show" to "Hollu","hide" to "Suuɗu","recovery_title" to "Heɓtu naatugol maa","recovery_explainer" to "Hooreejo maa maa wallu ma heɓtude naatugol maa.","recovery_note" to "Ɓatakuru to hooreejo (so a yiɗi)","send_recovery" to "Neldu ɗaɓɓitannde","back_to_login" to "Rutto to naatugol","change_password_title" to "Reenu konte maa","change_password_explainer" to "Waylu finnde arande hade naatugol.","current_password" to "Finnde jooni","new_password" to "Finnde hesere (binndi sappo walla ɓuri)","confirm_password" to "Tabbitin finnde hesere","save_password" to "Danndu finnde hesere"))
class MainActivity:ComponentActivity(){override fun onCreate(savedInstanceState:Bundle?){super.onCreate(savedInstanceState);setContent{LoyableEntry()}}}
@Composable private fun LoyableEntry(){
 val context=LocalContext.current
 val api=remember{LoyableAuth(context)}
 val vault=remember{SessionVault(context)}
 val scope=rememberCoroutineScope()
 var locale by remember{mutableStateOf("fr")}
 val t=copy.getValue(locale)
 fun tr(key:String)=t.getValue(key)
 var dark by remember{mutableStateOf(false)}
 var identifier by remember{mutableStateOf("")}
 var password by remember{mutableStateOf("")}
 var next by remember{mutableStateOf("")}
 var confirm by remember{mutableStateOf("")}
 var note by remember{mutableStateOf("")}
 var rememberMe by remember{mutableStateOf(false)}
 var reveal by remember{mutableStateOf(false)}
 var recovery by remember{mutableStateOf(false)}
 var session by remember{mutableStateOf<NativeSession?>(null)}
 var busy by remember{mutableStateOf(true)}
 var message by remember{mutableStateOf("")}
 fun errorText()=when(locale){"en"->"Unable to complete your request. Please try again or contact support.";"ff-CM"->"Rutto to naatugol.";else->"Impossible de traiter votre demande. Réessayez ou contactez l’assistance."}
 fun persist(s:NativeSession){if(rememberMe)vault.save(s) else vault.clear();session=s}
 LaunchedEffect(Unit){
  try{val binding=withContext(Dispatchers.IO){vault.loadBinding()};if(binding!=null){
    val s=withContext(Dispatchers.IO){api.refresh(binding.getString("token"))}
    require(s.member==binding.getString("member")&&s.org==binding.getString("org")&&s.device==binding.getString("device"))
    rememberMe=true;persist(s)
  }}catch(e:CancellationException){throw e}catch(e:Exception){runCatching{vault.clear()}}finally{busy=false}
 }
 LaunchedEffect(session){val s=session?:return@LaunchedEffect;kotlinx.coroutines.delay((s.expiresAt-System.currentTimeMillis()).coerceAtLeast(0));session=null}
 fun submit(){if(busy)return;busy=true;message="";scope.launch{
  try{val s=session
   if(s!=null&&s.mustChange){val out=withContext(Dispatchers.IO){api.changePassword(s,password,next,rememberMe)};require(out.member==s.member&&out.org==s.org&&out.device==s.device&&!out.mustChange);persist(out)}
   else if(recovery){withContext(Dispatchers.IO){api.recovery(identifier,note)};message=tr("recovery_explainer")}
   else{val out=withContext(Dispatchers.IO){api.login(identifier,password,rememberMe)};persist(out)}
  }catch(e:CancellationException){throw e}catch(e:Exception){message=errorText()}finally{password="";next="";confirm="";busy=false}
 }}
 val colors=if(dark)darkColorScheme(primary=Color(0xFFB4CCE4),background=Color(0xFF0A1650),surface=Color(0xFF14286E))else lightColorScheme(primary=Color(0xFF002C98),background=Color(0xFFE8EEFC),surface=Color.White)
 MaterialTheme(colorScheme=colors){Surface(Modifier.fillMaxSize(),color=colors.background){Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(24.dp),horizontalAlignment=Alignment.CenterHorizontally){
 Image(painterResource(R.drawable.loyable_logo),"LOYABLE",modifier=Modifier.width(180.dp).height(120.dp))
 Row{TextButton(onClick={dark=!dark}){Text(if(dark)"☀" else "☾")};listOf("fr","en","ff-CM").forEach{l->TextButton(onClick={locale=l;message=""},enabled=locale!=l){Text(if(l=="ff-CM")"FF" else l.uppercase())}}}
 val s=session
 Text(tr(if(s?.mustChange==true)"change_password_title" else if(recovery)"recovery_title" else "login_title"),style=MaterialTheme.typography.headlineMedium)
 Spacer(Modifier.height(12.dp))
 if(s==null||s.mustChange){
 Text(tr(if(s?.mustChange==true)"change_password_explainer" else if(recovery)"recovery_explainer" else "login_subtitle"))
 if(s==null)OutlinedTextField(identifier,{identifier=it.uppercase()},label={Text(tr("login_identifier"))},placeholder={Text("LY-000000")},singleLine=true,modifier=Modifier.fillMaxWidth())
 if(recovery&&s==null)OutlinedTextField(note,{note=it.take(500)},label={Text(tr("recovery_note"))},modifier=Modifier.fillMaxWidth())
 else{
 OutlinedTextField(password,{password=it},label={Text(tr(if(s?.mustChange==true)"current_password" else "password"))},singleLine=true,visualTransformation=if(reveal)VisualTransformation.None else PasswordVisualTransformation(),trailingIcon={TextButton(onClick={reveal=!reveal}){Text(tr(if(reveal)"hide" else "show"))}},modifier=Modifier.fillMaxWidth())
 if(s?.mustChange==true){OutlinedTextField(next,{next=it},label={Text(tr("new_password"))},visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth());OutlinedTextField(confirm,{confirm=it},label={Text(tr("confirm_password"))},visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth())}
 else Row(verticalAlignment=Alignment.CenterVertically){Checkbox(rememberMe,{rememberMe=it});Text(tr("remember_me"))}
 }
 Button(onClick={submit()},enabled=!busy&&(if(s?.mustChange==true)password.isNotBlank()&&next.length>=10&&next==confirm else identifier.isNotBlank()&&(recovery||password.isNotBlank())),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFFFD6213),contentColor=Color(0xFF111B3D)),modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){if(busy)CircularProgressIndicator(Modifier.size(20.dp))else Text(tr(if(s?.mustChange==true)"save_password" else if(recovery)"send_recovery" else "sign_in"))}
 if(s==null)TextButton(onClick={recovery=!recovery;password="";message=""},enabled=!busy){Text(tr(if(recovery)"back_to_login" else "forgot_password"))}
 }else{
 // Legal/role gate: do not give access to business data until approved document flow exists.
 Text(if(s.legalAccepted)tr("login_title") else if(locale=="en")"Terms of use and privacy policy — acceptance required." else if(locale=="ff-CM")"Reenu konte maa" else "Conditions d’utilisation et confidentialité — acceptation requise.")
 }
 if(s!=null)TextButton(onClick={if(!busy){busy=true;session=null;scope.launch{try{withContext(Dispatchers.IO){vault.clear();api.logout(s.access)}}catch(e:Exception){message=errorText()}finally{busy=false}}}},enabled=!busy){Text(tr("sign_out"))}
 if(message.isNotEmpty())Text(message)
 }}}}
