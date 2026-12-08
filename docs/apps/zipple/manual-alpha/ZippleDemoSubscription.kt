package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

@OptIn(ExperimentalLayoutApi::class)
@Composable internal fun ZippleDemoSubscription(session:Session,en:Boolean){
 val billing=remember{ZippleDemoBilling.shared}
 var revision by remember{mutableIntStateOf(0)}
 var plan by remember{mutableStateOf("ACCESS")}
 var period by remember{mutableStateOf("monthly")}
 var provider by remember{mutableStateOf("orange_money")}
 var message by remember{mutableStateOf("")}
 val t:(String,String)->String={fr,eng->if(en)eng else fr}
 val owner=session.role=="promoteur"
 val i=remember(revision){billing.intent}
 val s=remember(revision){billing.subscription}
 val access=remember(revision){billing.access()}
 val status=i?.status
 val locked=status in setOf(ZippleDemoBilling.Status.QUOTED,ZippleDemoBilling.Status.PENDING,ZippleDemoBilling.Status.MATCHED)
 val fmt=remember{DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").withZone(ZoneId.of("Africa/Douala"))}
 fun date(value:Instant)=fmt.format(value)
 fun perform(block:()->Unit){if(!owner)return;try{block();message=""}catch(_:Exception){message=t("Action de simulation non autorisée.","Simulation action not allowed.")};revision++}
 Text(t("Mon abonnement","My subscription"),style=MaterialTheme.typography.headlineSmall)
 Text(t("ALPHA DÉMO • Aucun débit, aucun appel USSD réel. Les données sont fictives.","ALPHA DEMO • No charge or real USSD call. Synthetic data only."),color=MaterialTheme.colorScheme.error)
 Card(Modifier.fillMaxWidth()){
  Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(5.dp)){
   Text(when(access){ZippleDemoBilling.Access.NONE->t("Aucun abonnement actif","No active subscription");ZippleDemoBilling.Access.ACTIVE->t("Abonnement actif","Active subscription");ZippleDemoBilling.Access.GRACE->t("Délai de grâce — 72 heures","Grace period — 72 hours");ZippleDemoBilling.Access.EXPIRED->t("Abonnement expiré","Subscription expired")},style=MaterialTheme.typography.titleMedium)
   s?.let{Text(it.plan+" · "+(if(it.period=="annual")t("Annuel","Annual")else t("Mensuel","Monthly")));Text(t("Échéance : ","Expires: ")+date(it.ends));Text(t("Référence fictive : ","Synthetic reference: ")+it.receipt)}
   Text(t("Horloge de simulation : ","Simulation clock: ")+date(billing.now))
   if(owner&&access==ZippleDemoBilling.Access.ACTIVE)OutlinedButton(onClick={perform{billing.advanceToGrace()}}){Text(t("Simuler l’échéance","Simulate expiry date"))}
   if(owner&&access==ZippleDemoBilling.Access.GRACE){Text(t("Fin du délai : ","Grace ends: ")+date(requireNotNull(s).ends.plusSeconds(72*3600L)));OutlinedButton(onClick={perform{billing.advanceToExpired()}}){Text(t("Simuler la fin des 72 h","Simulate end of 72h grace"))}}
   if(access==ZippleDemoBilling.Access.EXPIRED)Text(t("En production, l'accès dépend du serveur. Ce démonstrateur ne modifie aucun droit métier réel.","In production, access depends on the server. This demo changes no real entitlement."))
  }
 }
 if(!owner){Text(t("Seul le promoteur peut simuler un paiement. Consultation uniquement.","Only the owner can simulate payment. View only."));return}
 Text(t("1. Formule","1. Plan"),style=MaterialTheme.typography.titleMedium)
 FlowRow(horizontalArrangement=Arrangement.spacedBy(6.dp)){
  listOf("ACCESS" to t("Accès","Access"),"PREMIUM" to "Premium").forEach{(id,label)->FilterChip(selected=plan==id,onClick={plan=id},enabled=!locked,label={Text(label)})}
 }
 Text(t("2. Durée","2. Period"),style=MaterialTheme.typography.titleMedium)
 FlowRow(horizontalArrangement=Arrangement.spacedBy(6.dp)){
  listOf("monthly" to t("Mensuelle","Monthly"),"annual" to t("Annuelle","Annual")).forEach{(id,label)->FilterChip(selected=period==id,onClick={period=id},enabled=!locked,label={Text(label)})}
 }
 if(period=="annual")Text(t("12 mois de service, 10 mois payés.","12 months of service, 10 months paid."))
 Text(t("3. Moyen de paiement","3. Payment method"),style=MaterialTheme.typography.titleMedium)
 FlowRow(horizontalArrangement=Arrangement.spacedBy(6.dp)){
  listOf("orange_money" to "Orange Money","mtn_momo" to "MTN MoMo").forEach{(id,label)->FilterChip(selected=provider==id,onClick={provider=id},enabled=!locked,label={Text(label)})}
 }
 Text(t("Montant : ","Amount: ")+billing.amount(plan,period)+" FCFA",style=MaterialTheme.typography.headlineSmall)
 Button(enabled=!locked,onClick={perform{billing.quote(plan,period,provider)}},modifier=Modifier.fillMaxWidth()){Text(if(s==null)t("Préparer le paiement","Prepare payment")else t("Renouveler / nouvelle formule","Renew / new plan"))}
 i?.let{p->
  Card(Modifier.fillMaxWidth()){
   Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
    Text(p.plan+" · "+p.amount+" FCFA · "+(if(p.provider=="orange_money")"Orange Money" else "MTN MoMo"))
    Text(t("Date/heure de l'intention : ","Intent date/time: ")+date(p.created))
    Text(when(p.status){ZippleDemoBilling.Status.QUOTED->t("Prêt à simuler","Ready to simulate");ZippleDemoBilling.Status.PENDING->t("Paiement en attente","Payment pending");ZippleDemoBilling.Status.MATCHED->t("Rapprochement fictif réussi","Simulated matching succeeded");ZippleDemoBilling.Status.CONFIRMED->t("Abonnement activé (simulation)","Subscription activated (simulation)");ZippleDemoBilling.Status.FAILED->t("Paiement échoué","Payment failed");ZippleDemoBilling.Status.CANCELLED->t("Paiement annulé","Payment cancelled")},style=MaterialTheme.typography.titleMedium)
    if(p.status==ZippleDemoBilling.Status.QUOTED){Button(onClick={perform{billing.launch()}},modifier=Modifier.fillMaxWidth()){Text(t("4. Simuler l’appel USSD","4. Simulate USSD call"))};Text(t("Aucun composeur téléphonique n’est ouvert.","No phone dialer is opened."));OutlinedButton(onClick={perform{billing.cancel()}}){Text(t("Annuler","Cancel"))}}
    if(p.status==ZippleDemoBilling.Status.PENDING){
     Text(t("5. Choisir le résultat du rapprochement (test)","5. Choose matching result (test)"))
     FlowRow(horizontalArrangement=Arrangement.spacedBy(6.dp)){
      Button(onClick={perform{billing.reconcile("success")}}){Text(t("Réussi","Success"))}
      OutlinedButton(onClick={perform{billing.reconcile("pending")}}){Text(t("En attente","Pending"))}
      OutlinedButton(onClick={perform{billing.reconcile("failed")}}){Text(t("Échoué","Failed"))}
      OutlinedButton(onClick={perform{billing.reconcile("cancelled")}}){Text(t("Annulé","Cancelled"))}
     }
    }
    p.matched?.let{Text(t("Rapproché le : ","Matched at: ")+date(it))}
    if(p.status==ZippleDemoBilling.Status.MATCHED)Button(onClick={perform{billing.confirm()}},modifier=Modifier.fillMaxWidth()){Text(t("6. Confirmer et activer (simulation)","6. Confirm and activate (simulation)"))}
   }
  }
 }
 if(message.isNotEmpty())Text(message,color=MaterialTheme.colorScheme.error)
 if(billing.history.isNotEmpty()){
  Text(t("Historique de simulation","Simulation history"),style=MaterialTheme.typography.titleMedium)
  billing.history.asReversed().forEach{h->Text(date(h.created)+" · "+h.amount+" FCFA · "+when(h.status){ZippleDemoBilling.Status.CONFIRMED->t("Confirmé","Confirmed");ZippleDemoBilling.Status.FAILED->t("Échoué","Failed");else->t("Annulé","Cancelled")})}
 }
}
