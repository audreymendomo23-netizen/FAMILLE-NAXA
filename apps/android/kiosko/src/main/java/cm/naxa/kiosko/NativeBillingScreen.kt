package cm.naxa.kiosko

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException

@Composable fun NativeBillingScreen(scope:NativeBillingScope,gateway:NativeTreasuryGateway,onBack:()->Unit,onRefreshAccess:()->Unit){
 var history by remember(scope){mutableStateOf<List<NativeBillingIntent>>(emptyList())}
 var claims by remember(scope){mutableStateOf<List<NativeBillingClaim>>(emptyList())}
 var intent by remember(scope){mutableStateOf("")};var provider by remember(scope){mutableStateOf("OM")};var reference by remember(scope){mutableStateOf("")};var amount by remember(scope){mutableStateOf("")}
 var pending by remember(scope){mutableStateOf<NativeBillingCommand?>(null)};var busy by remember(scope){mutableStateOf(false)};var status by remember(scope){mutableStateOf("")};var allowed by remember(scope){mutableStateOf<Boolean?>(null)}
 val coroutine=rememberCoroutineScope()
 suspend fun refresh(){val h=gateway.billingHistory(scope);val c=gateway.billingClaims(scope);val access=gateway.billingAllowed(scope);history=h;claims=c;allowed=access;val p=pending;if(p!=null&&c.any{it.id==p.id&&it.intentId==p.intentId&&it.provider==p.provider&&it.reference==p.reference&&it.amount==p.amount.toString()}){pending=null;reference="";amount="";status="Justificatif retrouvé."}}
 fun run(action:suspend ()->Unit){if(busy)return;busy=true;coroutine.launch{try{action()}catch(e:CancellationException){throw e}catch(e:Exception){status=if(pending!=null)"Réponse non confirmée. Reprendre le même justificatif ou actualiser." else "Accès ou données indisponibles."}finally{busy=false}}}
 LaunchedEffect(scope){busy=true;try{refresh()}catch(e:CancellationException){throw e}catch(e:Exception){status="Abonnement indisponible."}finally{busy=false}}
 val locked=busy||pending!=null
 Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
  Text("Abonnement My NAXA",style=MaterialTheme.typography.headlineSmall)
  Text(when(allowed){true->"Accès métier autorisé par My NAXA";false->"Accès métier suspendu";null->"Accès à vérifier"})
  Button(enabled=!busy,onClick={run{refresh()}}){Text("Actualiser")}
  Button(enabled=!busy,onClick=onRefreshAccess){Text("Revérifier les droits d’accès")}
  Text("Déclarez un règlement déjà effectué. Ne saisissez jamais de PIN, OTP ou SMS brut. Aucun paiement ni activation n’est déclenché ici.")
  history.filter{it.status in listOf("pending","submitted","matched")}.forEach{h->FilterChip(selected=intent==h.id,enabled=!locked,onClick={intent=h.id},label={Text(h.amount+" FCFA · "+h.status+" · "+h.id.takeLast(8))})}
  Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){listOf("OM" to "Orange Money","MTN" to "MTN MoMo").forEach{(k,l)->FilterChip(selected=provider==k,enabled=!locked,onClick={provider=k},label={Text(l)})}}
  OutlinedTextField(value=reference,onValueChange={reference=it.take(64)},enabled=!locked,label={Text("Référence opérateur")},modifier=Modifier.fillMaxWidth())
  OutlinedTextField(value=amount,onValueChange={amount=it},enabled=!locked,label={Text("Montant réellement réglé (FCFA)")},modifier=Modifier.fillMaxWidth())
  Button(enabled=!busy&&(pending!=null||intent.isNotEmpty()&&reference.isNotBlank()&&amount.isNotBlank()),onClick={run{
   val cmd=pending?:NativeBillingPolicy.prepare(scope,intent,provider,reference,amount.toLongOrNull()?:error("INVALID_AMOUNT"))
   pending=cmd;val matches=gateway.submitBillingClaim(scope,cmd);pending=null;reference="";amount="";status=if(matches)"Justificatif enregistré, en attente de rapprochement." else "Justificatif enregistré : montant à examiner.";refresh()
  }}){Text(if(pending!=null)"Reprendre le même justificatif" else "Déclarer le justificatif")}
  Text("Justificatifs",style=MaterialTheme.typography.titleMedium)
  claims.forEach{c->Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp)){Text(c.provider+" · "+c.reference+" · "+c.amount+" FCFA");Text(if(c.status=="canonical_match")"Rapprochement central confirmé" else "À examiner");if(c.acknowledged)Text("Accusé local enregistré") else if(c.status=="canonical_match")Button(enabled=!locked,onClick={run{gateway.acknowledgeBillingClaim(scope,c.id);refresh()}}){Text("Enregistrer l’accusé local")}}}}
  Text(status);Button(enabled=!busy,onClick=onBack){Text("Retour")}
 }
}
