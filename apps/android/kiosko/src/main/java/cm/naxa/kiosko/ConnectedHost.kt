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
 var sites by remember{mutableStateOf<List<AuthorizedSite>>(emptyList())}
 var chosen by remember{mutableStateOf<AuthorizedSite?>(null)}
 var status by remember{mutableStateOf("Vérification de la session…")}
 LaunchedEffect(gateway){
  try{
   val c=gateway.context();val app=c.getString("app_id");val actor=c.getString("actor");val rows=c.getJSONArray("sites")
   val values=(0 until rows.length()).map{i->val x=rows.getJSONObject(i);require(x.get("read") is Boolean&&x.get("write") is Boolean);AuthorizedSite(TreasuryScope(x.getString("org_id"),app,x.getString("site_id"),actor),x.getString("name"),x.getBoolean("read"),x.getBoolean("write"))}
   sites=NativeSitePolicy.authorized(app,actor,values);status=if(sites.isEmpty())"Aucun établissement autorisé. Consultez My NAXA." else "Sélectionnez votre établissement."
  }catch(e:Exception){sites=emptyList();chosen=null;status="Session indisponible ou accès refusé."}
 }
 var business by remember{mutableStateOf(false)}
 val current=chosen
 if(current!=null) { if(business) ConnectedBusinessReadScreen(current.scope,gateway){business=false} else Column(Modifier.fillMaxSize()){Button(onClick={business=true}){Text("Gestion métier")};ConnectedTreasuryScreen(current.scope,gateway,current.canWrite)} }
 else Column(Modifier.fillMaxSize().padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
  Text("KIOSKO",style=MaterialTheme.typography.headlineMedium);Text(status)
  sites.forEach{s->Button(onClick={chosen=s},modifier=Modifier.fillMaxWidth()){Text(s.name)}}
 }
}
