package cm.naxa.zipple
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject

internal data class ZippleDashboardContext(val space:String,val roles:List<String>,val siteCount:Int)
internal fun zippleSpecialistHeading(role:String,en:Boolean):Pair<String,String> {
 val labels=when(role){
  "stock"->listOf("Gestion des stocks","Stock management","Réceptions, inventaires et seuils de stock.","Receipts, stock counts and thresholds.")
  "plonge"->listOf("Espace plonge","Dishwashing workspace","Retrouvez vos tâches de nettoyage et de plonge.","Find your cleaning and dishwashing tasks.")
  "security"->listOf("Espace sécurité","Security workspace","Retrouvez vos consignes et incidents de sécurité.","Find safety instructions and incidents.")
  "accountant"->listOf("Espace comptable","Accounting workspace","Consultez les lectures financières autorisées.","View authorized financial information.")
  "sales"->listOf("Espace commercial","Sales workspace","Retrouvez vos objectifs et votre suivi commercial.","Find your targets and sales activity.")
  else->listOf("Mes métiers","My assignments","Retrouvez vos affectations et vos tâches.","Find your assignments and tasks.")
 }
 return labels[if(en)1 else 0] to labels[if(en)3 else 2]
}
@Composable internal fun ZippleSpecialistWorkspace(api:ZippleBusiness,session:Session,site:String,en:Boolean,online:Boolean,onContext:(ZippleDashboardContext?)->Unit={}){
 val t:(String,String)->String={a,b->if(en)b else a}
 val roleLabels=mapOf("stock" to t("Gestionnaire de stock","Stock manager"),"plonge" to t("Plonge","Dishwashing"),"security" to t("Sécurité","Security"),"accountant" to t("Comptable","Accountant"),"sales" to t("Commercial","Salesperson"))
 val scope=rememberCoroutineScope()
 var data by remember(session.member,site,session.token){mutableStateOf<JSONObject?>(null)}
 var error by remember{mutableStateOf(false)}
 var busy by remember{mutableStateOf(false)}
 var member by remember{mutableStateOf("")}
 var role by remember{mutableStateOf("stock")}
 var refresh by remember{mutableIntStateOf(0)}
 LaunchedEffect(session.member,site,session.token,online,refresh){
  data=null;error=false
  if(!online)return@LaunchedEffect
  while(true){
   try{data=api.call(session,site,"specialist_workspace") as? JSONObject?:error("UNCONFIRMED");error=false}
   catch(c:CancellationException){throw c}catch(_:Exception){data=null;error=true}
   delay(15000)
  }
 }
 val d=data
 LaunchedEffect(d,online,session.member,site,session.token){
  val valid=d?.optString("space") in setOf("restaurant","snack_bar")
  if(!online||d==null||!valid){onContext(null)}else{
   val grants=d.optJSONArray("roles")
   val assigned=if(session.role=="staff")roleLabels.keys.filter{r->(0 until (grants?.length()?:0)).any{grants?.optString(it)==r}&&(r !in listOf("plonge","sales")||d.optString("space")=="restaurant")}else emptyList()
   val sites=if(session.role=="promoteur")d.rows("sites").map{it.optString("id")}.filter{it.isNotBlank()}.distinct().size else 0
   onContext(ZippleDashboardContext(d.optString("space"),assigned,sites))
  }
 }
 DisposableEffect(session.member,site,session.token){onDispose{onContext(null)}}
 if(!online)return
 if(d==null){if(error){Text(t("Affectations spécialisées non confirmées.","Specialist assignments unconfirmed."));TextButton(onClick={refresh++}){Text(t("Actualiser","Refresh"))}};return}
 fun allowed(r:String)=r !in listOf("plonge","sales")||d.optString("space")=="restaurant"
 fun grant(id:String,r:String,enable:Boolean){
  if(busy||session.role!="promoteur"||!online||enable&&(!d.optBoolean("can_grant")||!allowed(r)))return
  busy=true;scope.launch{try{
   val result=api.call(session,site,"specialist_grant",JSONObject().put("member_id",id).put("role",r).put("enabled",enable))
   require(result==true);refresh++
  }catch(c:CancellationException){throw c}catch(_:Exception){data=null;error=true}finally{busy=false}}
 }
 if(session.role=="manager"){ZippleSpecialistCounts(api,session,site,en,true);ZippleSpecialistReceipts(api,session,site,en,true);if(d.optString("space")=="restaurant")key(session.member,session.token,site){ZippleSalesRead(api,session,site,en,true)};return}
 if(session.role=="promoteur"){
  OutlinedCard(Modifier.fillMaxWidth()){
   Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
    Text(t("Affectations métier","Business assignments"),style=MaterialTheme.typography.titleLarge)
    Text(t("Aucun droit d’encaissement. Le comptable dispose de lectures financières dédiées.","No collection rights. Accountants have dedicated financial read access."))
    if(d.optBoolean("can_grant")){
     d.rows("members").forEach{m->val id=m.optString("id");OutlinedButton(enabled=!busy,onClick={member=id}){Text((if(member==id)"✓ " else "")+m.optString("label"))}}
     roleLabels.filterKeys{allowed(it)}.forEach{(r,label)->OutlinedButton(enabled=!busy,onClick={role=r}){Text((if(role==r)"✓ " else "")+label)}}
     Button(enabled=!busy&&d.rows("members").any{it.optString("id")==member}&&allowed(role),onClick={grant(member,role,true)}){Text(t("Attribuer","Assign"))}
    }
    d.rows("grants").forEach{g->val id=g.optString("member_id");val r=g.optString("role");if(r in roleLabels&&(r!="sales"||d.optString("space")=="restaurant")){Text((d.rows("members").firstOrNull{it.optString("id")==id}?.optString("label")?:id)+" · "+roleLabels[r]);OutlinedButton(enabled=!busy,onClick={grant(id,r,false)}){Text(t("Retirer cette affectation","Revoke assignment"))}
     if(r=="accountant"&&session.role=="promoteur")key(site,session.token,id){DsfAccess(id,en){body->api.call(session,site,"dsf_access",body)}}
    }}
    ZippleSpecialistCounts(api,session,site,en,true);ZippleSpecialistReceipts(api,session,site,en,true)
    if(d.optString("space")=="restaurant")key(session.member,session.token,site){ZippleSalesRead(api,session,site,en,true)}
    ZippleFinanceRead(api,session,site,en,true)
    Text(t("Mes établissements autorisés","My authorized sites"),style=MaterialTheme.typography.titleMedium)
    d.rows("sites").forEach{s->Text(s.optString("name")+" · "+when(s.optString("space")){"restaurant"->"Restaurant-Bar";"snack_bar"->"Snack-Bar";else->t("À configurer","Not configured")})}
   }
  }
 }else{
  val granted=d.optJSONArray("roles")
  val assigned=roleLabels.keys.filter{r->(0 until (granted?.length()?:0)).any{granted?.optString(it)==r}&&allowed(r)}
  if(assigned.isNotEmpty())Text(t("Mes espaces métier","My specialist workspaces"),style=MaterialTheme.typography.headlineSmall)
  assigned.forEach{r->
   OutlinedCard(Modifier.fillMaxWidth()){
    Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
     Text(t("Mon activité","My assignment"),style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.primary)
     Text(roleLabels.getValue(r),style=MaterialTheme.typography.titleLarge)
     Text(zippleSpecialistHeading(r,en).second,style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
     HorizontalDivider()
     if(r=="accountant")key(session.token,site,r){
      var fiscal by remember{mutableStateOf(false)}
      DiningFilterRail(listOf("balance" to t("Journaux","Journals"),"dsf" to "DSF"),if(fiscal)"dsf" else "balance"){fiscal=it=="dsf"}
      if(fiscal)DsfPanel(session,site,en,accountant=true){action,body->api.call(session,site,action,body)}
      else ZippleFinanceRead(api,session,site,en)
     }else if(r=="sales"){key(session.member,session.token,site){ZippleSalesRead(api,session,site,en,false)}}else if(r=="stock"){
      Text(d.rows("stock").size.toString()+" "+t("articles dans votre périmètre","items in your scope"),style=MaterialTheme.typography.titleMedium,color=MaterialTheme.colorScheme.primary)
      if(d.rows("stock").isEmpty())Text(t("Aucun article enregistré.","No stock items recorded."))
      d.rows("stock").forEach{x->Text(x.optString("name"),style=MaterialTheme.typography.titleMedium);Text((x.optLong("available_milli")/1000.0).toString()+" "+x.optString("unit")+" · "+if(x.optLong("available_milli")<=x.optLong("reorder_milli"))t("Au seuil","At threshold")else t("Disponible","Available"))}
      ZippleSpecialistCounts(api,session,site,en,false);ZippleSpecialistReceipts(api,session,site,en,false)
     }else{
      d.rows("tasks").filter{x->if(r=="security")x.optString("category")=="safety" else x.optString("category") in listOf("cleaning","plonge")}.forEach{x->key(x.optString("id"),x.optString("state")){ZippleSpecialistTask(api,session,site,x,r,en){refresh++}}}
      Text(t("Consultez vos tâches et consignes dans les espaces personnels.","See your personal workspaces for assignments and instructions."))
     }
     TextButton(onClick={refresh++}){Text(t("Actualiser","Refresh"))}
    }
   }
  }
 }
}
