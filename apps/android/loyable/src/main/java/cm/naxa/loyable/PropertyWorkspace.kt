package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID

@Composable internal fun PropertyWorkspace(api:LoyableAuth,s:NativeSession,locale:String){
 val t=when(locale){"en"->listOf("Property management","Refresh property","Properties","Leases","Rent","Receipts","Site","Unit name","Add unit","Unit","Tenant","Lease start (YYYY-MM-DD)","Lease end (YYYY-MM-DD)","Monthly rent","Create lease","Lease","Due date (YYYY-MM-DD)","Create due","Due","Received amount","Payment reference","I confirm receipt of payment","Confirm receipt","Saved","Request unavailable","Balance");"ff-CM"->listOf("Toppitagol suudu","Hesɗitin","Cuɓi","Konngol","Njoɓdi","Jaɓɓugol","Nokku","Innde suudu","Ɓeydu suudu","Suudu","Hodɗo","Fuɗɗorde (YYYY-MM-DD)","Timmirde (YYYY-MM-DD)","Njoɓdi lewru","Sos konngol","Konngol","Ñalngu (YYYY-MM-DD)","Sos ñalngu","Njoɓdi","Ceede keɓaaɗe","Innol","Mi jaɓii ceede","Tabbitin","Danndaama","Heɓotaako","Ko heddii");else->listOf("Gestion immobilière","Actualiser le patrimoine","Patrimoine","Baux","Loyers","Encaissements","Site","Nom du logement","Ajouter le logement","Logement","Locataire","Début du bail (AAAA-MM-JJ)","Fin du bail (AAAA-MM-JJ)","Loyer mensuel","Créer le bail","Bail","Date d’échéance (AAAA-MM-JJ)","Créer l’échéance","Échéance","Montant reçu","Référence d’encaissement","Je confirme avoir reçu le paiement","Confirmer l’encaissement","Enregistré","Demande indisponible","Solde")}
 val scope=rememberCoroutineScope();var data by remember{mutableStateOf<JSONObject?>(null)};var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")};var tab by remember{mutableIntStateOf(0)}
 var site by remember{mutableStateOf("")};var label by remember{mutableStateOf("")};var unit by remember{mutableStateOf("")};var member by remember{mutableStateOf("")};var start by remember{mutableStateOf("")};var end by remember{mutableStateOf("")};var rent by remember{mutableStateOf("")};var lease by remember{mutableStateOf("")};var date by remember{mutableStateOf("")};var due by remember{mutableStateOf("")};var amount by remember{mutableStateOf("")};var channel by remember{mutableStateOf("cash")};var reference by remember{mutableStateOf("")};var confirm by remember{mutableStateOf(false)}
 var retry by remember{mutableStateOf<Pair<String,String>?>(null)}
 fun run(op:String,input:JSONObject=JSONObject()){
  if(busy)return;busy=true;message="";scope.launch{try{withContext(Dispatchers.IO){if(op!="list"){val k=op+input.toString();val id=retry?.takeIf{it.first==k}?.second?:UUID.randomUUID().toString();retry=k to id;api.property(s,op,input.put("event_id",id));retry=null}};data=withContext(Dispatchers.IO){api.property(s,"list")};if(op!="list"){message=t[23];if(op=="create_unit")label="";if(op=="confirm_payment"){confirm=false;reference="";amount=""}}}catch(e:CancellationException){throw e}catch(_:Exception){message=t[24]}finally{busy=false}}
 }
 fun rows(key:String):List<JSONObject>{val a=data?.optJSONArray(key)?:return emptyList();return (0 until a.length()).map{a.getJSONObject(it)}}
 fun money(v:String)=v.toLongOrNull()?.let{it in 1L..1000000000L}==true
 @Composable fun choice(title:String,items:List<JSONObject>,selected:String,set:(String)->Unit,name:(JSONObject)->String){Text(title);items.forEach{r->Row{RadioButton(selected==r.getString("id"),{set(r.getString("id"))},enabled=!busy,modifier=Modifier.testTag("property-choice-"+r.getString("id")));Text(name(r))}}}
 @Composable fun field(i:Int,v:String,set:(String)->Unit){OutlinedTextField(v,set,label={Text(t[i])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("property-field-"+i))}
 Text(t[0],style=MaterialTheme.typography.titleLarge);Button(enabled=!busy,onClick={run("list")}){Text(t[1])}
 if(data!=null){
  (0..3).forEach{i->OutlinedButton(enabled=!busy,onClick={tab=i;message=""}){Text(t[i+2])}}
  when(tab){
   0->{choice(t[6],rows("sites"),site,{site=it},{it.getString("name")});field(7,label){label=it};Button(enabled=!busy&&site.isNotEmpty()&&label.isNotBlank(),onClick={run("create_unit",JSONObject().put("site_id",site).put("label",label.trim()))}){Text(t[8])};rows("units").forEach{Text(it.getString("label"))}}
   1->{choice(t[9],rows("units"),unit,{unit=it;member=""},{it.getString("label")});val siteId=rows("units").find{it.getString("id")==unit}?.getString("site_id");choice(t[10],rows("memberships").filter{it.getString("site_id")==siteId},member,{member=it},{it.getString("name")});field(11,start){start=it};field(12,end){end=it};field(13,rent){rent=it};Button(enabled=!busy&&unit.isNotEmpty()&&member.isNotEmpty()&&start.isNotEmpty()&&end>=start&&money(rent),onClick={run("create_lease",JSONObject().put("unit_id",unit).put("membership_id",member).put("starts_on",start).put("ends_on",end).put("monthly_rent",rent.toLong()))}){Text(t[14])};rows("leases").forEach{Text(it.getString("starts_on")+" — "+it.getString("ends_on")+" — "+it.getLong("monthly_rent")+" FCFA")}}
   2->{choice(t[15],rows("leases"),lease,{lease=it},{it.getString("starts_on")+" — "+it.getLong("monthly_rent")+" FCFA"});field(16,date){date=it};Button(enabled=!busy&&lease.isNotEmpty()&&date.isNotEmpty(),onClick={run("create_due",JSONObject().put("lease_id",lease).put("due_on",date))}){Text(t[17])};rows("dues").forEach{Text(it.getString("due_on")+" — "+t[25]+" : "+it.getLong("balance")+" FCFA")}}
   3->{choice(t[18],rows("dues").filter{it.getLong("balance")>0},due,{due=it},{it.getString("due_on")+" — "+it.getLong("balance")+" FCFA"});field(19,amount){amount=it};listOf("cash" to "Espèces / Cash","mtn_momo" to "MTN MoMo","orange_money" to "Orange Money").forEach{(id,name)->Row{RadioButton(channel==id,{channel=id},enabled=!busy);Text(name)}};field(20,reference){reference=it};Row{Checkbox(confirm,{confirm=it},enabled=!busy,modifier=Modifier.testTag("property-confirm"));Text(t[21])};Button(enabled=!busy&&due.isNotEmpty()&&money(amount)&&reference.isNotBlank()&&confirm,onClick={run("confirm_payment",JSONObject().put("due_id",due).put("amount",amount.toLong()).put("channel",channel).put("reference",reference.trim()))}){Text(t[22])};rows("payments").forEach{Text(it.getString("reference")+" — "+it.getLong("amount")+" FCFA")}}
  }
 }
 if(message.isNotEmpty())Text(message);Spacer(Modifier.height(12.dp))
}
