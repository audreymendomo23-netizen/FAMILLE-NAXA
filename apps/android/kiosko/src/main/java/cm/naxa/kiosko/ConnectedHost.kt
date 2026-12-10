package cm.naxa.kiosko

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import java.util.UUID

// The central Application implementation must provide an authenticated gateway;
// no token, identity, endpoint or credentials are accepted from an external Intent.
interface KioskoSessionHost { fun authenticatedTreasuryGateway():NativeTreasuryGateway? }

data class AuthorizedSite(val scope:TreasuryScope,val name:String,val canRead:Boolean,val canWrite:Boolean)
object NativeSitePolicy {
 private val uuid=Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
 fun authorized(appId:String,actor:String,rows:List<AuthorizedSite>):List<AuthorizedSite>{
  require(uuid.matches(appId)&&uuid.matches(actor))
  require(rows.all{it.scope.appId==appId&&it.scope.userId==actor&&uuid.matches(it.scope.orgId)&&uuid.matches(it.scope.siteId)&&it.name.isNotBlank()&&(it.canRead||it.canWrite)})
  require(rows.map{it.scope.orgId+":"+it.scope.siteId}.distinct().size==rows.size)
  return rows.filter{it.canRead}
 }
}
@Composable fun ConnectedHostScreen(gateway:NativeTreasuryGateway?){
 if(gateway==null){Column(Modifier.padding(20.dp)){Text("KIOSKO",style=MaterialTheme.typography.headlineMedium);Text("Session centrale indisponible. Aucun accès métier.")};return}
 var supportSites by remember{mutableStateOf<List<NativeSupportSite>>(emptyList())}
 var supportSite by remember{mutableStateOf<NativeSupportSite?>(null)}
 var sites by remember{mutableStateOf<List<AuthorizedSite>>(emptyList())}
 var billingOrgs by remember{mutableStateOf<List<Pair<NativeBillingScope,String>>>(emptyList())}
 var billing by remember{mutableStateOf<NativeBillingScope?>(null)}
 var reload by remember{mutableStateOf(0)}
 var chosen by remember{mutableStateOf<AuthorizedSite?>(null)}
 var status by remember{mutableStateOf("Vérification de la session…")}
 LaunchedEffect(gateway,reload){
  sites=emptyList();supportSites=emptyList();supportSite=null;billingOrgs=emptyList();chosen=null;billing=null;status="Vérification de la session…"
  try{
   val c=gateway.context();val app=c.getString("app_id");val actor=c.getString("actor");val rows=c.getJSONArray("sites")
   val values=(0 until rows.length()).map{i->val x=rows.getJSONObject(i);require(x.get("read") is Boolean&&x.get("write") is Boolean);AuthorizedSite(TreasuryScope(x.getString("org_id"),app,x.getString("site_id"),actor),x.getString("name"),x.getBoolean("read"),x.getBoolean("write"))}
   sites=NativeSitePolicy.authorized(app,actor,values);supportSites=try{gateway.supportAgentSites(app,actor)}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){emptyList()};val orgs=c.optJSONArray("billing_orgs");billingOrgs=if(orgs==null)emptyList() else (0 until orgs.length()).map{i->val x=orgs.getJSONObject(i);val s=NativeBillingScope(x.getString("org_id"),app,actor);val name=x.getString("name");require(NativeBillingPolicy.validScope(s)&&name.isNotBlank());s to name}.also{require(it.map{p->p.first.orgId}.distinct().size==it.size)};status=if(sites.isEmpty())"Aucun établissement autorisé. Consultez My NAXA." else "Sélectionnez votre établissement."
  }catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){sites=emptyList();supportSites=emptyList();supportSite=null;billingOrgs=emptyList();billing=null;chosen=null;status="Session indisponible ou accès refusé."}
 }
 var business by remember{mutableStateOf(false)}
 val current=chosen;val selectedBilling=billing;val support=supportSite
 if(support!=null) NativeSupportAgentScreen(support.scope,gateway,onBack={supportSite=null})
 else if(selectedBilling!=null) NativeBillingScreen(selectedBilling,gateway,onBack={billing=null},onRefreshAccess={business=false;reload++})
 else if(current!=null) { if(business) ConnectedBusinessReadScreen(current.scope,gateway,current.canWrite){business=false} else ConnectedTreasuryScreen(current.scope,gateway,current.canWrite,onBusiness={business=true},onBilling={billing=NativeBillingScope(current.scope.orgId,current.scope.appId,current.scope.userId)}) }
 else Column(Modifier.fillMaxSize().padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
  Text("KIOSKO",style=MaterialTheme.typography.headlineMedium);Text(status)
  sites.forEach{s->Button(onClick={chosen=s;business=false},modifier=Modifier.fillMaxWidth()){Text(s.name)}}
  supportSites.forEach{s->OutlinedButton(onClick={supportSite=s},modifier=Modifier.fillMaxWidth()){Text("Assistance — "+s.name)}}
  billingOrgs.forEach{(s,name)->OutlinedButton(onClick={billing=s},modifier=Modifier.fillMaxWidth()){Text("Abonnement — "+name)}}
  OutlinedButton(onClick={reload++}){Text("Revérifier la session")}
 }
}
