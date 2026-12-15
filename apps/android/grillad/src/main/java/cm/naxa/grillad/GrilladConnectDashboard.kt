package cm.naxa.grillad

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import org.json.JSONObject

internal fun grilladConnectMetric(summary:JSONObject?,key:String):String =
 summary?.let{grilladQuantityLabel(it,key)} ?: "—"

@Composable internal fun GrilladConnectDashboard(connect:JSONObject?,enabled:Boolean,tr:(String)->String,onOpen:(()->Unit)?=null){
 val summary=connect?.optJSONObject("summary")
 if(summary==null){
  if(connect?.optBoolean("available")==true)GrilladInfoCard(tr("ZIPPLE Connect"),tr("Indicateurs partenaires indisponibles."),Modifier.fillMaxWidth())
  return
 }
 val partners=rows(connect?.optJSONArray("partners"))
 val submitted=summary.optLong("submitted",-1)
 if(partners.isEmpty()&&submitted==0L&&summary.optLong("confirmed_today",-1)==0L)return
 val amount=grilladConnectMetric(summary,"receipts_today")
 val pending=grilladConnectMetric(summary,"pending_value")
 GrilladRecord{
  Column(Modifier.fillMaxWidth().testTag("grillad.connect.dashboard"),verticalArrangement=Arrangement.spacedBy(8.dp)){
   Text(tr("Pilotage ZIPPLE Connect"),style=MaterialTheme.typography.titleMedium)
   val overdue=summary.optLong("overdue",-1)
   if(overdue>0)GrilladStatusBanner(tr("Commandes Connect en retard")+" : "+overdue,warning=true)
   if(submitted>0)GrilladStatusBanner(tr("Commandes partenaires à traiter")+" : "+submitted,warning=true)
   GrilladAdaptiveMetrics(listOf(tr("En attente") to grilladConnectMetric(summary,"submitted"),tr("Acceptée") to grilladConnectMetric(summary,"accepted"),tr("En préparation") to grilladConnectMetric(summary,"preparing"),tr("Prête") to grilladConnectMetric(summary,"ready")))
   GrilladAdaptiveMetrics(listOf(tr("Montant des commandes ouvertes") to (if(pending=="—")pending else "$pending F"),tr("Encaissements Connect du jour") to (if(amount=="—")amount else "$amount F")))
   Text(tr("Les commandes ouvertes ne sont pas du chiffre d’affaires confirmé."),style=MaterialTheme.typography.bodySmall)
   partners.forEach{p->
    HorizontalDivider()
    Text(p.optString("partner_name"),style=MaterialTheme.typography.titleSmall)
    Text(tr("Commandes ouvertes")+" : "+grilladQuantityLabel(p,"open_orders")+" · "+tr("Encaissements du jour")+" : "+grilladQuantityLabel(p,"receipts_today")+" F",style=MaterialTheme.typography.bodySmall)
   }
   if(onOpen!=null)Button(onOpen,enabled=enabled,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("grillad.connect.dashboard.open")){Text(tr("Ouvrir les commandes partenaires"))}
  }
 }
}
