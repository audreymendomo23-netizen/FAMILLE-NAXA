package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.*
import org.json.JSONObject

private val centralCopy=mapOf(
 "fr" to listOf("Administration centrale","Vérification de sécurité","Configurer ou vérifier","Ajoutez cette clé à votre application d’authentification. Ne la partagez jamais.","Code de sécurité","Vérifier","Nouvelle organisation","Nom du bailleur","Contrôle d’identité effectué","Créer le compte bailleur","Identifiant et mot de passe temporaire","Remettre uniquement au bailleur vérifié.","Masquer définitivement","Impossible de traiter la demande.","Annuler","Demandes de récupération","Afficher les demandes","Réinitialiser le compte","Aucune demande"),
 "en" to listOf("Central administration","Security verification","Set up or verify","Add this key to your authenticator app. Never share it.","Security code","Verify","New organization","Landlord name","Identity check performed","Create landlord account","ID and temporary password","Hand only to the verified landlord.","Hide permanently","Unable to complete the request.","Cancel","Recovery requests","Show requests","Reset account","No requests"),
 "ff-CM" to listOf("Toppitagol hakkunde","Ƴeewtagol kisal","Hebul walla ƴeewto","Ɓeydu kelal ngal e aplikasiyoŋ kisal. Hoto lollin.","Kode kisal","Ƴeewto","Fedde hesere","Innde joom suudu","Ƴeewtagol innol","Sos konte joom suudu","Innol e finnde arande","Hokku joom suudu ƴeewtaaɗo tan.","Suuɗu haa abada","Gollal ngal waawaa timmude.","Haaytu","Ɗaɓɓitanɗe heɓtugol","Hollu ɗaɓɓitanɗe","Waylu konte","Alaa ɗaɓɓitannde")
)
internal object CentralPolicy{
 fun usable(verifiedAt:Long,now:Long)=verifiedAt>0&&now>=verifiedAt&&now-verifiedAt<9*60_000L
}
@Composable internal fun SupportAccounts(api:LoyableAuth,s:NativeSession,locale:String,onVerified:(NativeSession)->Unit){
 val t=centralCopy.getValue(locale);val scope=rememberCoroutineScope()
 val window=(LocalContext.current as? android.app.Activity)?.window
 var setup by remember{mutableStateOf<JSONObject?>(null)};var factor by remember{mutableStateOf("")};var code by remember{mutableStateOf("")}
 var reviewId by remember{mutableStateOf("")};var review by remember{mutableStateOf<JSONObject?>(null)}
 val rc=if(locale=="en")listOf("Referral review","Inspect landlord","Referral status","Rewards under review") else if(locale=="ff-CM")listOf("Ƴeewtagol jokkondiral","Ƴeewto joom suudu","Ngonka jokkondiral","Ɓeyditte ƴeewteteeɗe") else listOf("Revue des parrainages","Consulter le bailleur","État du parrainage","Récompenses en revue")
 var verifiedAt by remember{mutableLongStateOf(0L)}
 var fundId by remember{mutableStateOf("")};var fundMode by remember{mutableStateOf("naxa")};var fundNote by remember{mutableStateOf("")};var fundSaved by remember{mutableStateOf(false)}
 val fc=if(locale=="en")listOf("Sticker funding","Landlord ID","NAXA-funded","Landlord-funded","Verified funding reference","Record verified funding","Funding recorded") else if(locale=="ff-CM")listOf("Ballal ɗerewol","Innol joom suudu","NAXA yoɓi","Joom suudu yoɓi","Ƴeewtagol yoɓde","Winndu tabbitinol","Winndaama") else listOf("Financement du sticker","Identifiant du bailleur","Financé par NAXA","Financé par le bailleur","Référence ou justificatif vérifié","Enregistrer le financement vérifié","Financement enregistré")
 var org by remember{mutableStateOf("")};var name by remember{mutableStateOf("")};var note by remember{mutableStateOf("")}
 var rows by remember{mutableStateOf<List<NativeRecovery>?>(null)};var target by remember{mutableStateOf<NativeRecovery?>(null)};var recoveryNote by remember{mutableStateOf("")}
 var credential by remember{mutableStateOf<NativeCredential?>(null)}
 var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf(false)}
 DisposableEffect(Unit){
  val flag=android.view.WindowManager.LayoutParams.FLAG_SECURE
  val already=(window?.attributes?.flags?.and(flag)?:0)!=0
  window?.addFlags(flag);onDispose{if(!already)window?.clearFlags(flag)}
 }
 LaunchedEffect(credential){if(credential!=null){delay(60_000);credential=null}}
 LaunchedEffect(verifiedAt){if(verifiedAt>0){delay(9*60_000L);verifiedAt=0;credential=null;review=null;reviewId="";rows=null;target=null;recoveryNote="";note=""}}
 fun run(action:suspend ()->Unit){if(busy)return;busy=true;error=false;scope.launch{try{action()}catch(e:CancellationException){throw e}catch(e:Exception){error=true;code=""}finally{busy=false}}}
 LivingSectionTitle(t[0])
 val secret=credential
 if(secret!=null){
  Text(t[10]);Text(t[11]);Text(secret.login,Modifier.testTag("central-login"));Text(secret.password,Modifier.testTag("central-password"));Button(onClick={credential=null}){Text(t[12])}
 }else if(CentralPolicy.usable(verifiedAt,System.currentTimeMillis())){
  OutlinedTextField(org,{org=it.take(160)},label={Text(t[6])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("central-org"))
  OutlinedTextField(name,{name=it.take(120)},label={Text(t[7])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("central-name"))
  OutlinedTextField(note,{note=it.take(500)},label={Text(t[8])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("central-note"))
  Button(enabled=!busy&&org.isNotBlank()&&name.isNotBlank()&&note.trim().length>=10,onClick={val o=org;val n=name;val v=note;run{credential=withContext(Dispatchers.IO){api.provisionOwner(s,o,n,v)};org="";name="";note=""}}){Text(t[9])}
  Text(fc[0],style=MaterialTheme.typography.titleMedium)
  OutlinedTextField(fundId,{fundId=it.uppercase().take(15);fundSaved=false},label={Text(fc[1])},modifier=Modifier.fillMaxWidth())
  Row{RadioButton(fundMode=="naxa",{fundMode="naxa";fundSaved=false});Text(fc[2])}
  Row{RadioButton(fundMode=="owner",{fundMode="owner";fundSaved=false});Text(fc[3])}
  OutlinedTextField(fundNote,{fundNote=it.take(500);fundSaved=false},label={Text(fc[4])},modifier=Modifier.fillMaxWidth())
  Button(enabled=!busy&&fundId.matches(Regex("LY-[A-Z0-9]{4,12}"))&&fundNote.trim().length>=10,onClick={val id=fundId;val mode=fundMode;val note=fundNote;run{withContext(Dispatchers.IO){api.stickerFunding(s,id,mode,note)};fundSaved=true;fundNote=""}}){Text(fc[5])}
  if(fundSaved)Text(fc[6])
  PremiumEntitlementPanel(api,s,locale)
  Text(rc[0],style=MaterialTheme.typography.titleMedium)
  OutlinedTextField(reviewId,{reviewId=it.uppercase().take(15);review=null},label={Text(fc[1])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("central-referral-review-id"))
  Button(enabled=!busy&&reviewId.matches(Regex("LY-[A-Z0-9]{4,12}")),onClick={val id=reviewId;review=null;run{review=withContext(Dispatchers.IO){api.referralReview(s,id)}}}){Text(rc[1])}
  review?.let{Text(rc[2]+" : "+it.getString("state")+(if(it.isNull("reason"))"" else " — "+it.getString("reason"))+" · "+rc[3]+" : "+it.getJSONArray("reward_reviews").length(),Modifier.testTag("central-referral-review-result"))}
  Text(t[15],style=MaterialTheme.typography.titleMedium)
  Button(enabled=!busy,onClick={run{rows=withContext(Dispatchers.IO){api.recoveryRequests(s)}}}){Text(t[16])}
  if(rows?.isEmpty()==true)Text(t[18])
  rows?.forEach{r->LivingRecord{TextButton(enabled=!busy,onClick={target=r;recoveryNote=""},modifier=Modifier.fillMaxWidth()){Text(r.name+" — "+r.login)}}}
  target?.let{r->OutlinedTextField(recoveryNote,{recoveryNote=it.take(500)},label={Text(t[8])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("central-recovery-note"));Button(enabled=!busy&&recoveryNote.trim().length>=10,onClick={val v=recoveryNote;run{credential=withContext(Dispatchers.IO){api.completeRecovery(s,r,v)};rows=null;target=null;recoveryNote=""}}){Text(t[17])}}
 }else{
  Text(t[1])
  val init=setup
  if(init==null)Button(enabled=!busy,onClick={run{setup=withContext(Dispatchers.IO){api.operatorSetup(s)};factor=setup!!.getJSONArray("factors").getJSONObject(0).getString("id")}}){Text(t[2])}
  else{
   if(init.getBoolean("enrollment_required")){Text(t[3]);Text(init.getString("secret"),Modifier.testTag("central-totp-seed"))}
   val fs=init.getJSONArray("factors");if(fs.length()>1)for(i in 0 until fs.length()){val f=fs.getJSONObject(i).getString("id");Row{RadioButton(factor==f,{factor=f},enabled=!busy);Text((i+1).toString())}}
   OutlinedTextField(code,{code=it.filter{c->c in '0'..'9'}.take(6)},label={Text(t[4])},visualTransformation=PasswordVisualTransformation(),enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("central-totp-code"))
   Button(enabled=!busy&&code.length==6,onClick={val f=factor;val c=code;code="";run{val next=withContext(Dispatchers.IO){api.operatorVerify(s,f,c)};onVerified(next);setup=null;verifiedAt=System.currentTimeMillis()}}){Text(t[5])}
   TextButton(enabled=!busy,onClick={setup=null;code=""}){Text(t[14])}
  }
 }
 if(error)Text(t[13],color=MaterialTheme.colorScheme.error)
}
