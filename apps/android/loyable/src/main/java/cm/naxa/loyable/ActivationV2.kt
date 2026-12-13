package cm.naxa.loyable

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException
import java.text.Normalizer
import java.util.Locale

internal fun canonicalActivationLogin(value:String):String? {
 val id=Normalizer.normalize(value.trim(),Normalizer.Form.NFKC).uppercase(Locale.ROOT)
 return id.takeIf{it.length in 5..49&&it.matches(Regex("LY-[A-Z0-9]+(?:-[A-Z0-9]+)*"))}
}
internal fun validActivationPassword(value:String):Boolean =
 value.codePointCount(0,value.length) in 8..64&&value.toByteArray(Charsets.UTF_8).size<=72&&value.any{!it.isWhitespace()}

@Composable internal fun ActivationV2Dialog(api:LoyableAuth,initialIdentifier:String,onClose:()->Unit,onActivated:(String)->Unit){
 var id by remember{mutableStateOf(initialIdentifier)}
 var code by remember{mutableStateOf("")}
 var password by remember{mutableStateOf("")}
 var confirmation by remember{mutableStateOf("")}
 var ticket by remember{mutableStateOf<String?>(null)}
 var expiry by remember{mutableLongStateOf(0L)}
 var busy by remember{mutableStateOf(false)}
 var review by remember{mutableStateOf(false)}
 var message by remember{mutableStateOf("")}
 val scope=rememberCoroutineScope()
 Dialog(onDismissRequest={if(!busy)onClose()}){
  Surface(Modifier.fillMaxWidth().testTag("activation-panel"),shape=MaterialTheme.shapes.extraLarge){
   Column(Modifier.padding(20.dp).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
    if(!review)Surface(shape=MaterialTheme.shapes.small,color=MaterialTheme.colorScheme.primaryContainer,
     contentColor=MaterialTheme.colorScheme.onPrimaryContainer){
     Text(if(ticket==null)"Étape 1 sur 2 · Code temporaire" else "Étape 2 sur 2 · Nouveaux accès",
      Modifier.padding(horizontal=10.dp,vertical=5.dp).testTag("activation-step"),style=MaterialTheme.typography.labelLarge)
    }
    Text(if(review)"Vérification nécessaire" else if(ticket==null)"Première connexion" else "Personnalisez vos accès",Modifier.semantics{heading()},style=MaterialTheme.typography.headlineSmall)
    if(!review){
     OutlinedTextField(id,{id=it.take(49)},label={Text(if(ticket==null)"Identifiant initial" else "Nouvel identifiant")},enabled=!busy,supportingText={Text("Commencez par LY-")},singleLine=true,modifier=Modifier.fillMaxWidth().testTag("activation-id"))
     if(ticket==null){
      OutlinedTextField(code,{code=it.filter{c->c in '0'..'9'}.take(6)},label={Text("Code temporaire")},enabled=!busy,supportingText={Text("6 chiffres")},singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.NumberPassword),visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth().testTag("activation-code"))
      Button(enabled=!busy&&canonicalActivationLogin(id)!=null&&code.length==6,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("activation-primary"),onClick={
       busy=true;message="";val supplied=code;code=""
       scope.launch{try{
        val r=withContext(Dispatchers.IO){api.beginActivation(id,supplied)}
        val t=r.optString("ticket");val confirmed=canonicalActivationLogin(r.optString("identifier"));val seconds=r.optInt("expiresIn")
        if(r.optBoolean("ok")&&t.matches(Regex("[a-f0-9]{64}"))&&confirmed!=null&&seconds in 1..300){id=confirmed;ticket=t;expiry=android.os.SystemClock.elapsedRealtime()+seconds*1000L}
        else message="Vérifiez votre identifiant et votre code."
       }catch(e:CancellationException){throw e}catch(_:Exception){message="Activation indisponible. Réessayez."}finally{busy=false}}
      }){Text("Continuer")}
     }else{
      OutlinedTextField(password,{password=it.take(128)},label={Text("Nouveau mot de passe")},enabled=!busy,singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Password),supportingText={Text("8 à 64 caractères")},visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth().testTag("activation-password"))
      OutlinedTextField(confirmation,{confirmation=it.take(128)},label={Text("Confirmer le mot de passe")},enabled=!busy,singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Password),visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth().testTag("activation-confirm"))
      Button(enabled=!busy&&canonicalActivationLogin(id)!=null&&validActivationPassword(password)&&password==confirmation,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("activation-primary"),onClick={
       if(android.os.SystemClock.elapsedRealtime()>=expiry){ticket=null;password="";confirmation="";message="Autorisation expirée. Demandez un nouveau code."}
       else {
        val proof=ticket!!;val chosen=id;val pw=password;val confirm=confirmation;busy=true;message=""
        scope.launch{try{
         val r=withContext(Dispatchers.IO){api.completeActivation(proof,chosen,pw,confirm)}
         if(r.optBoolean("ok")&&r.optString("identifier")==canonicalActivationLogin(chosen)){ticket=null;onActivated(r.getString("identifier"))}
         else when(r.optString("error")){
          "IDENTIFIER_UNAVAILABLE"->message="Cet identifiant est déjà utilisé."
          "PASSWORD_REJECTED"->message="Choisissez un autre mot de passe."
          else->{ticket=null;review=true;message="Activation non confirmée. Contactez NAXA."}
         }
        }catch(e:CancellationException){throw e}catch(_:Exception){ticket=null;review=true;message="Activation non confirmée. Contactez NAXA."}finally{password="";confirmation="";busy=false}}
       }
      }){Text("Activer mon compte")}
     }
    }
    if(busy)LinearProgressIndicator(Modifier.fillMaxWidth().testTag("activation-working"))
    if(message.isNotEmpty())Surface(Modifier.fillMaxWidth(),shape=MaterialTheme.shapes.medium,
     color=MaterialTheme.colorScheme.errorContainer,contentColor=MaterialTheme.colorScheme.onErrorContainer){
     Text(message,Modifier.fillMaxWidth().padding(12.dp).testTag("activation-message").semantics{liveRegion=LiveRegionMode.Polite},
      style=MaterialTheme.typography.bodyMedium)
    }
    TextButton(enabled=!busy,onClick=onClose,modifier=Modifier.heightIn(min=48.dp).testTag("activation-back")){Text("Retour à la connexion")}
   }
  }
 }
}
