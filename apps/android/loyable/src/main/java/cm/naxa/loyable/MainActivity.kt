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
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp

class MainActivity:ComponentActivity(){
 override fun onCreate(savedInstanceState:Bundle?){super.onCreate(savedInstanceState);setContent{LoyableEntry()}}
}
@Composable private fun LoyableEntry(){
 var english by remember { mutableStateOf(false) }
 var dark by remember { mutableStateOf(false) }
 var identifier by remember { mutableStateOf("") }
 var password by remember { mutableStateOf("") }
 var recovery by remember { mutableStateOf(false) }
 var message by remember { mutableStateOf("") }
 val colors=if(dark) darkColorScheme(primary=Color(0xFFB4CCE4),background=Color(0xFF0A1650),surface=Color(0xFF14286E)) else lightColorScheme(primary=Color(0xFF002C98),background=Color(0xFFE8EEFC),surface=Color.White)
 MaterialTheme(colorScheme=colors){Surface(Modifier.fillMaxSize(),color=colors.background){Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),horizontalAlignment=Alignment.CenterHorizontally){
 Image(painterResource(R.drawable.loyable_logo),contentDescription="Loyable",modifier=Modifier.width(180.dp).height(120.dp))
 Row{TextButton(onClick={english=!english;message=""}){Text(if(english)"Français" else "English")};TextButton(onClick={dark=!dark}){Text(if(english)if(dark)"Light mode" else "Dark mode" else if(dark)"Mode clair" else "Mode nuit")}}
 Text(if(english)"Manage your property with peace of mind" else "Votre patrimoine, en toute sérénité",style=MaterialTheme.typography.headlineSmall)
 Spacer(Modifier.height(24.dp))
 OutlinedTextField(identifier,{identifier=it},label={Text(if(english)"Username" else "Identifiant")},singleLine=true,modifier=Modifier.fillMaxWidth())
 if(!recovery)OutlinedTextField(password,{password=it},label={Text(if(english)"Password" else "Mot de passe")},singleLine=true,visualTransformation=PasswordVisualTransformation(),modifier=Modifier.fillMaxWidth())
 Spacer(Modifier.height(16.dp))
 // No unverified local login or demo workspace is allowed. Gateway wiring is the next N1 step.
 Button(enabled=identifier.isNotBlank()&&(recovery||password.isNotBlank()),onClick={password="";message=if(english)"Service unavailable. Please try again later." else "Service indisponible. Veuillez réessayer ultérieurement."},colors=ButtonDefaults.buttonColors(containerColor=Color(0xFFFD6213),contentColor=Color(0xFF111B3D)),modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){Text(if(english)if(recovery)"Send request" else "Sign in" else if(recovery)"Envoyer la demande" else "Se connecter")}
 TextButton(onClick={recovery=!recovery;password="";message=""}){Text(if(english)if(recovery)"Back" else "Need help signing in?" else if(recovery)"Retour" else "Accès oublié ?")}
 if(message.isNotEmpty())Text(message)
 }}}}
