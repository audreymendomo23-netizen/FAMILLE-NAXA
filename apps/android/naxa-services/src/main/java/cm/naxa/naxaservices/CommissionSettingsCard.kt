package cm.naxa.naxaservices

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.findViewTreeLifecycleOwner
import cm.naxa.naxaservices.auth.AuthSession
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONTokener
import java.time.LocalDate
import java.math.BigDecimal
import java.util.UUID

internal data class NsCommissionDraft(
 val code:String="",val version:String="1",val method:String="percent_bps",val amount:String="",
 val site:String="",val member:String="",val service:String="",val activity:Boolean=false,
 val from:String="",val until:String="",val reference:String="",val approved:Boolean=false
)
private fun nsPolicyUuid(v:String):String=UUID.fromString(v).toString().also{require(it==v)}
private fun nsPolicyDate(v:String):LocalDate {
 require(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}").matches(v))
 return LocalDate.parse(v).also{require(it.toString()==v&&it.year>=1)}
}
internal fun nsCommissionPolicyPayload(d:NsCommissionDraft,org:String,activity:String?,id:String):JSONObject{
 require(d.approved&&d.code.trim().length in 2..80&&d.reference.trim().length in 8..500)
 require(Regex("[0-9]+").matches(d.version))
 val version=d.version.toInt();require(version>0)
 val from=nsPolicyDate(d.from);if(d.until.isNotEmpty())require(!nsPolicyDate(d.until).isBefore(from))
 val profiles=setOf("pressing","coiffure","couture","beaute","parfumerie","reparation","menuiserie","garage","nettoyage","domicile","impression","photo_evenementiel","autre")
 if(d.activity)require(activity in profiles)
 var rate:Int?=null;var fixed:Long?=null
 when(d.method){
  "percent_bps"->{require(Regex("[0-9]{1,3}([.,][0-9]{1,2})?").matches(d.amount));rate=BigDecimal(d.amount.replace(',','.')).movePointRight(2).intValueExact();require(rate in 0..10000)}
  "fixed_xaf"->{require(Regex("[0-9]+").matches(d.amount));fixed=d.amount.toLong();require(fixed in 1L..9007199254740991L)}
  else->error("INVALID_COMMISSION_METHOD")
 }
 fun scope(v:String):Any=if(v.isEmpty())JSONObject.NULL else nsPolicyUuid(v)
 return JSONObject().put("p_id",nsPolicyUuid(id)).put("p_org",nsPolicyUuid(org)).put("p_site",scope(d.site))
  .put("p_member",scope(d.member)).put("p_service",scope(d.service)).put("p_activity",if(d.activity)activity else JSONObject.NULL)
  .put("p_code",d.code.trim()).put("p_version",version).put("p_method",d.method)
  .put("p_rate",rate?:JSONObject.NULL).put("p_fixed",fixed?:JSONObject.NULL).put("p_from",d.from)
  .put("p_until",if(d.until.isEmpty())JSONObject.NULL else d.until).put("p_reference",d.reference.trim())
}
private data class NsCommissionChoice(val id:String,val name:String,val site:String?=null)
private data class NsCommissionPolicy(val id:String,val code:String,val version:Int,val status:String,val method:String,val value:String,val from:String,val until:String?,val site:String?,val member:String?,val service:String?,val activity:String?,val reference:String)
private data class NsCommissionCatalog(val enabled:Boolean,val revision:Long,val sites:List<NsCommissionChoice>,val members:List<NsCommissionChoice>,val services:List<NsCommissionChoice>,val policies:List<NsCommissionPolicy>)
private fun JSONObject.nsNullable(k:String):String?=if(isNull(k))null else getString(k)
private fun nsCommissionCatalog(raw:String):NsCommissionCatalog{
 val root=JSONObject(raw);val settings=root.getJSONObject("settings")
 val enabled=settings.get("enabled") as Boolean;val revision=settings.getLong("revision");require(revision>=0)
 fun choices(name:String):List<NsCommissionChoice>{
  val list=root.getJSONArray(name)
  return (0 until list.length()).map{val v=list.getJSONObject(it);NsCommissionChoice(nsPolicyUuid(v.getString("id")),v.getString("name"),v.nsNullable("site_id")?.let(::nsPolicyUuid))}.also{require(it.map{p->p.id}.distinct().size==it.size)}
 }
 val arr=root.getJSONArray("policies")
 val policies=(0 until arr.length()).map{i->
  val p=arr.getJSONObject(i);val method=p.getString("method")
  val value=when(method){
   "percent_bps"->{val v=p.getInt("rate_bps");require(v in 0..10000&&p.isNull("fixed_amount_xaf"));BigDecimal(v).movePointLeft(2).toPlainString()+" %"}
   "fixed_xaf"->{val v=p.getLong("fixed_amount_xaf");require(v in 1L..9007199254740991L&&p.isNull("rate_bps"));"$v FCFA"}
   else->error("INVALID_POLICY")
  }
  val from=p.getString("effective_from");val until=p.nsNullable("effective_until")
  val date=nsPolicyDate(from);if(until!=null)require(!nsPolicyDate(until).isBefore(date))
  val status=p.getString("status");require(status in setOf("approved","retired"))
  val version=p.getInt("version");require(version>0)
  NsCommissionPolicy(nsPolicyUuid(p.getString("id")),p.getString("code"),version,status,method,value,from,until,
    p.nsNullable("site_id")?.let(::nsPolicyUuid),p.nsNullable("member_id")?.let(::nsPolicyUuid),p.nsNullable("service_id")?.let(::nsPolicyUuid),p.nsNullable("activity_profile"),p.getString("reference"))
 }.also{require(it.map{p->p.id}.distinct().size==it.size)}
 return NsCommissionCatalog(enabled,revision,choices("sites"),choices("members"),choices("services"),policies)
}
internal fun nsCommissionDraftScopesAvailable(d:NsCommissionDraft,sites:Set<String>,members:Set<String>,services:Set<String>):Boolean =
 (d.site.isEmpty()||d.site in sites)&&(d.member.isEmpty()||d.member in members)&&(d.service.isEmpty()||d.service in services)
private fun nsCommissionDraftScopesAvailable(d:NsCommissionDraft,c:NsCommissionCatalog):Boolean =
 nsCommissionDraftScopesAvailable(d,c.sites.map{it.id}.toSet(),c.members.map{it.id}.toSet(),c.services.filter{it.site==null||it.site==d.site}.map{it.id}.toSet())

internal fun nsCommissionScopeLabel(value:String?,name:String?,all:String,unavailable:String):String =
 if(value.isNullOrEmpty()) all else name?.takeIf{it.isNotBlank()} ?: unavailable

@Composable
private fun NsCommissionPicker(label:String,value:String,all:String,choices:List<NsCommissionChoice>,enabled:Boolean,tag:String,change:(String)->Unit){
 var expanded by remember{mutableStateOf(false)}
 Box{
  OutlinedButton(onClick={expanded=true},enabled=enabled,modifier=Modifier.fillMaxWidth().testTag(tag)){Text(label+" : "+nsCommissionScopeLabel(value,choices.firstOrNull{it.id==value}?.name,all,"—"))}
  DropdownMenu(expanded=expanded&&enabled,onDismissRequest={expanded=false}){
   DropdownMenuItem(text={Text(all)},onClick={change("");expanded=false})
   choices.forEach{c->DropdownMenuItem(text={Text(c.name)},onClick={change(c.id);expanded=false},modifier=Modifier.testTag(tag+"-"+c.id))}
  }
 }
}
@Composable
internal fun CommissionSettingsCard(session:AuthSession, rpcTransport:suspend (AuthSession,String,JSONObject)->String = { actor,name,body -> StaffRosterApi.call(actor,"rpc/"+name,body) }){
 if(!BuildConfig.COMMISSION_RECONCILIATION_ENABLED||session.account.roleCode!="promoter"||session.requirePasswordChange||session.accessToken.isBlank())return
 key(session.account.organizationId,session.account.memberId,session.deviceId,session.account.activityProfile){
  val current by rememberUpdatedState(session)
  val owner=LocalView.current.findViewTreeLifecycleOwner()
  val scope=rememberCoroutineScope()
  var foreground by remember(owner){mutableStateOf(owner?.lifecycle?.currentState?.isAtLeast(Lifecycle.State.RESUMED)==true)}
  var running by remember{mutableStateOf<Job?>(null)}
  var generation by remember{mutableIntStateOf(0)}
  var busy by remember{mutableStateOf(false)}
  var error by remember{mutableStateOf(false)}
  var catalog by remember{mutableStateOf<NsCommissionCatalog?>(null)}
  var draft by remember{mutableStateOf(NsCommissionDraft())}
  var pending by remember{mutableStateOf<Pair<String,String>?>(null)}
  var confirmRetire by remember{mutableStateOf<String?>(null)}
  fun tr(fr:String,en:String,ff:String)=when(session.account.defaultLocale){"en"->en;"ff-CM"->ff;else->fr}
  fun clear(){generation++;running?.cancel();running=null;busy=false;catalog=null;draft=NsCommissionDraft();error=false;confirmRetire=null}
  DisposableEffect(owner){
   val observer=LifecycleEventObserver{_,e->when(e){Lifecycle.Event.ON_RESUME->foreground=true;Lifecycle.Event.ON_PAUSE,Lifecycle.Event.ON_STOP->{foreground=false;clear()};else->Unit}}
   owner?.lifecycle?.addObserver(observer)
   onDispose{owner?.lifecycle?.removeObserver(observer);running?.cancel()}
  }
  fun execute(action:String="load",retireId:String=""){
   if(!foreground||busy)return
   val snapshot=catalog;val submitted=draft;val actor=current;val g=++generation
   busy=true;error=false
   running=scope.launch{
    try{
     suspend fun rpc(name:String,body:JSONObject)=rpcTransport(actor,name,body)
     val org=actor.account.organizationId
     when(action){
      "toggle"->{val c=requireNotNull(snapshot);val expected=!c.enabled;val v=JSONObject(rpc("ns_set_automatic_commission_settings",JSONObject().put("p_org",org).put("p_enabled",expected).put("p_expected_revision",c.revision)));require(v.get("enabled")==expected&&v.getLong("revision")>c.revision)}
      "publish"->{
       require(snapshot!=null&&nsCommissionDraftScopesAvailable(submitted,snapshot))
       val fingerprint=submitted.toString()
       if(pending?.first!=fingerprint)pending=fingerprint to UUID.randomUUID().toString()
       val id=pending!!.second
       val body=nsCommissionPolicyPayload(submitted,org,actor.account.activityProfile,id)
       require(JSONTokener(rpc("ns_publish_automatic_commission_policy",body)).nextValue()==id)
       if(foreground&&generation==g){pending=null;draft=NsCommissionDraft()}
      }
      "retire"->{require(JSONTokener(rpc("ns_retire_automatic_commission_policy",JSONObject().put("p_org",org).put("p_id",nsPolicyUuid(retireId)))).nextValue()==true)}
      "load"->Unit
      else->throw IllegalStateException("INVALID_ACTION")
     }
     val next=nsCommissionCatalog(rpc("ns_automatic_commission_catalog",JSONObject().put("p_org",org)))
     if(foreground&&generation==g&&current.account.memberId==actor.account.memberId&&current.deviceId==actor.deviceId)catalog=next
    }catch(c:CancellationException){throw c}catch(_:Exception){if(foreground&&generation==g){catalog=null;error=true}}finally{if(generation==g)busy=false}
   }
  }
  Card(Modifier.fillMaxWidth()){Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
   Text(tr("Paramètres des commissions","Commission settings","Teelte komiisiyoŋ"),style=MaterialTheme.typography.titleMedium)
   Text(tr("Facultatif. Sans règle applicable, aucune commission. Aucun versement automatique.","Optional. No applicable rule means no commission. No automatic payout.","Suɓaare. So alaa laawol, alaa komiisiyoŋ. Alaa njoɓdi otomatik."))
   OutlinedButton(onClick={execute()},enabled=foreground&&!busy,modifier=Modifier.testTag("commission-load")){Text(tr("Charger les paramètres","Load settings","Loow teelte"))}
   if(error)Text(tr("Modification non confirmée. Rechargez les paramètres.","Change unconfirmed. Reload settings.","Waylugol tabbitinaaka. Loow teelte."),color=MaterialTheme.colorScheme.error)
   catalog?.let{c->
    Text(if(c.enabled)tr("Activé","Enabled","Huɓɓiima") else tr("Désactivé","Disabled","Ñiftiima"))
    OutlinedButton(onClick={execute("toggle")},enabled=!busy,modifier=Modifier.testTag("commission-toggle")){Text(if(c.enabled)tr("Désactiver","Disable","Ñiftin") else tr("Activer","Enable","Huɓɓin"))}
    Text(tr("Nouvelle règle","New rule","Laawol kesol"),style=MaterialTheme.typography.titleSmall)
    OutlinedTextField(draft.code,{draft=draft.copy(code=it.take(80),approved=false)},Modifier.fillMaxWidth().testTag("commission-code"),enabled=!busy,label={Text(tr("Code de règle","Rule code","Kod laawol"))})
    OutlinedTextField(draft.version,{draft=draft.copy(version=it,approved=false)},Modifier.fillMaxWidth().testTag("commission-version"),enabled=!busy,label={Text("Version")})
    val all=tr("Tous","All","Fof")
    NsCommissionPicker(tr("Établissement","Site","Nokku"),draft.site,all,c.sites,!busy,"commission-site"){draft=draft.copy(site=it,service="",approved=false)}
    NsCommissionPicker(tr("Collaborateur","Staff member","Gollotooɗo"),draft.member,all,c.members,!busy,"commission-member"){draft=draft.copy(member=it,approved=false)}
    NsCommissionPicker(tr("Prestation","Service","Gollal"),draft.service,all,c.services.filter{it.site==null||it.site==draft.site},!busy,"commission-service"){draft=draft.copy(service=it,approved=false)}
    Row{Checkbox(draft.activity,{draft=draft.copy(activity=it,approved=false)},enabled=!busy&&!session.account.activityProfile.isNullOrBlank(),modifier=Modifier.testTag("commission-activity"));Text(tr("Limiter à mon activité","Limit to my activity","Heftin e golle am"))}
    NsCommissionPicker(tr("Méthode","Method","Feere"),draft.method,"—",listOf(NsCommissionChoice("percent_bps",tr("Pourcentage","Percentage","Teemedere")),NsCommissionChoice("fixed_xaf",tr("Montant fixe FCFA","Fixed XAF","Ceede tabbitiiɗe"))),!busy,"commission-method"){if(it.isNotEmpty())draft=draft.copy(method=it,amount="",approved=false)}
    OutlinedTextField(draft.amount,{draft=draft.copy(amount=it,approved=false)},Modifier.fillMaxWidth().testTag("commission-amount"),enabled=!busy,label={Text(if(draft.method=="percent_bps")tr("Taux (%)","Rate (%)","Teemedere (%)")else tr("Montant FCFA","XAF amount","Ceede FCFA"))})
    OutlinedTextField(draft.from,{draft=draft.copy(from=it,approved=false)},Modifier.fillMaxWidth().testTag("commission-from"),enabled=!busy,label={Text(tr("Début AAAA-MM-JJ","Start YYYY-MM-DD","Fuɗɗorde YYYY-MM-DD"))})
    OutlinedTextField(draft.until,{draft=draft.copy(until=it,approved=false)},Modifier.fillMaxWidth().testTag("commission-until"),enabled=!busy,label={Text(tr("Fin facultative AAAA-MM-JJ","Optional end YYYY-MM-DD","Timmorde YYYY-MM-DD"))})
    OutlinedTextField(draft.reference,{draft=draft.copy(reference=it.take(500),approved=false)},Modifier.fillMaxWidth().testTag("commission-reference"),enabled=!busy,label={Text(tr("Référence de décision","Decision reference","Winndannde kuugal"))})
    Row{Checkbox(draft.approved,{draft=draft.copy(approved=it)},enabled=!busy,modifier=Modifier.testTag("commission-approve"));Text(tr("J’approuve cette règle","I approve this rule","Mi jaɓii laawol ngol"))}
    Button(onClick={execute("publish")},enabled=!busy&&draft.approved&&nsCommissionDraftScopesAvailable(draft,c),modifier=Modifier.testTag("commission-publish")){Text(tr("Publier la règle","Publish rule","Winndin laawol"))}
    c.policies.forEach{p->
     HorizontalDivider()
     Text(p.code+" · v"+p.version+" · "+p.value)
     Text(p.from+" — "+(p.until?:"…")+" · "+if(p.status=="approved")tr("Approuvée","Approved","Jaɓaama")else tr("Retirée","Retired","Ittaama"))
     Text(listOfNotNull(
      p.site?.let{nsCommissionScopeLabel(it,c.sites.firstOrNull{choice->choice.id==it}?.name,all,tr("Établissement indisponible","Unavailable site","Nokku heɓotaako"))},
      p.member?.let{nsCommissionScopeLabel(it,c.members.firstOrNull{choice->choice.id==it}?.name,all,tr("Collaborateur indisponible","Unavailable staff member","Gollotooɗo heɓotaako"))},
      p.service?.let{nsCommissionScopeLabel(it,c.services.firstOrNull{choice->choice.id==it}?.name,all,tr("Prestation indisponible","Unavailable service","Gollal heɓotaako"))},p.activity).joinToString(" · ").ifEmpty{all})
     Text(p.reference)
     if(p.status=="approved")TextButton(onClick={confirmRetire=p.id},enabled=!busy,modifier=Modifier.testTag("commission-retire-"+p.id)){Text(tr("Retirer la règle","Retire rule","Ittu laawol"))}
    }
   }
   confirmRetire?.let{id->AlertDialog(onDismissRequest={confirmRetire=null},title={Text(tr("Retirer cette règle ?","Retire this rule?","Ittu laawol?"))},text={Text(tr("L’historique est conservé.","History is retained.","Aslol ena hisa."))},confirmButton={TextButton(onClick={confirmRetire=null;execute("retire",id)},modifier=Modifier.testTag("commission-retire-confirm")){Text(tr("Confirmer","Confirm","Tabbitin"))}},dismissButton={TextButton(onClick={confirmRetire=null}){Text(tr("Annuler","Cancel","Haaytu"))}})}
  }}
 }
}
