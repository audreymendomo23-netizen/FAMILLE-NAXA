package cm.naxa.grillad

import android.os.SystemClock
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

internal data class GrilladActivationProof(val ok:Boolean,val identifier:String="",val ticket:String="",val expiresIn:Int=0)
internal data class GrilladActivationCompletion(val ok:Boolean,val identifier:String="",val error:String="")
internal interface GrilladActivationTransport {
    suspend fun begin(fields:Map<String,String>):GrilladActivationProof
    suspend fun complete(ticket:String,fields:Map<String,String>):GrilladActivationCompletion
}

/** Candidate UI: only composed when the host supplies an explicitly qualified transport.
 * No saved state, preferences, disk cache or account/session changes in this component.
 */
@Composable internal fun GrilladActivationSetup(
    transport:GrilladActivationTransport,initialIdentifier:String="",
    onActivated:(String)->Unit,onCancel:()->Unit
){
    val scope=rememberCoroutineScope()
    var identifier by remember{mutableStateOf(initialIdentifier)}
    var code by remember{mutableStateOf("")}
    var password by remember{mutableStateOf("")}
    var confirmation by remember{mutableStateOf("")}
    var ticket by remember{mutableStateOf<String?>(null)}
    var deadline by remember{mutableLongStateOf(0L)}
    var phase by remember{mutableStateOf("proof")}
    var busy by remember{mutableStateOf(false)}
    var message by remember{mutableStateOf("")}
    fun clear(){code="";password="";confirmation="";ticket=null;deadline=0L}
    fun cancel(){if(!busy){clear();onCancel()}}
    BackHandler(true){cancel()}
    Column(Modifier.fillMaxSize().safeDrawingPadding().imePadding().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement=Arrangement.spacedBy(12.dp)){
        GrilladBrandMark()
        if(phase=="proof"){
            Text("Première connexion",style=MaterialTheme.typography.headlineMedium)
            OutlinedTextField(identifier,{identifier=it},label={Text("Identifiant initial")},singleLine=true,enabled=!busy,modifier=Modifier.fillMaxWidth())
            OutlinedTextField(code,{code=it.filter{c->c in '0'..'9'}.take(6)},label={Text("Code temporaire")},singleLine=true,
                enabled=!busy,visualTransformation=PasswordVisualTransformation(),keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.NumberPassword),modifier=Modifier.fillMaxWidth())
            Button({
                val fields=GrilladIdentityV2Candidate.activationFields(identifier,code)
                if(fields==null){message="Vérifiez votre identifiant et le code à six chiffres."}
                else if(!busy){busy=true;message="";scope.launch{
                    try{
                        val result=transport.begin(fields)
                        val normalized=GrilladIdentityV2Candidate.identifier(result.identifier)
                        if(result.ok&&normalized!=null&&Regex("[a-f0-9]{64}").matches(result.ticket)&&result.expiresIn in 1..300){
                            identifier=normalized;ticket=result.ticket;deadline=SystemClock.elapsedRealtime()+result.expiresIn*1000L;phase="setup"
                        }else message="Accès provisoire non confirmé. Vérifiez ou demandez un nouveau code."
                    }catch(e:CancellationException){throw e}
                    catch(_:Exception){message="Activation indisponible. Réessayez."}
                    finally{code="";busy=false}
                }}
            },enabled=!busy,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp)){Text("Continuer")}
        }else if(phase=="setup"){
            Text("Personnalisez vos accès",style=MaterialTheme.typography.headlineMedium)
            OutlinedTextField(identifier,{identifier=it},label={Text("Nouvel identifiant")},singleLine=true,enabled=!busy,modifier=Modifier.fillMaxWidth())
            OutlinedTextField(password,{password=it},label={Text("Nouveau mot de passe")},singleLine=true,enabled=!busy,visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth())
            OutlinedTextField(confirmation,{confirmation=it},label={Text("Confirmer le mot de passe")},singleLine=true,enabled=!busy,visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth())
            Button({
                val currentTicket=ticket
                val fields=GrilladIdentityV2Candidate.setupFields(mapOf("identifier" to identifier,"password" to password,"confirmation" to confirmation))
                if(currentTicket==null||SystemClock.elapsedRealtime()>=deadline){clear();phase="proof";message="Autorisation expirée. Demandez un nouveau code."}
                else if(fields==null){message="Vérifiez votre identifiant et vos deux mots de passe."}
                else if(!busy){busy=true;message="";scope.launch{
                    try{
                        val result=transport.complete(currentTicket,fields)
                        if(result.ok&&result.identifier==fields["identifier"]){clear();onActivated(result.identifier)}
                        else if(result.error=="IDENTIFIER_UNAVAILABLE"){message="Cet identifiant est déjà utilisé."}
                        else if(result.error=="PASSWORD_REJECTED"){message="Choisissez un autre mot de passe."}
                        else {clear();phase="review";message="Activation non confirmée. Faites vérifier votre compte."}
                    }catch(e:CancellationException){throw e}
                    catch(_:Exception){clear();phase="review";message="Activation non confirmée. Faites vérifier votre compte."}
                    finally{password="";confirmation="";busy=false}
                }}
            },enabled=!busy,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp)){Text("Activer mon compte")}
        }else Text("Vérification nécessaire",style=MaterialTheme.typography.headlineMedium)
        if(message.isNotBlank())Text(message)
        TextButton({cancel()},enabled=!busy,modifier=Modifier.fillMaxWidth()){Text("Retour à la connexion")}
    }
}
