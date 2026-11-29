package cm.naxa.loyable

import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

@Composable internal fun PropertyAdvanced(api:LoyableAuth,s:NativeSession,locale:String){
 val owner=s.role=="owner"
 val t=when(locale){
 "en"->listOf("Advanced rental management","Refresh operations","Private contracts","Rent declarations","Rent allocation","Overdue reminders","Expense rebilling","Cash journal","Lease","Due","Amount FCFA","Channel","Reference","Confirm actual receipt","Upload contract","Download contract","Revoke contract","Declare rent","Confirm declaration","Reject declaration","Decision note","Confirm allocation","Reminder level","Prepare reminder","Approve reminder","Dismiss reminder","Actual expense","Rebilling authorization verified","Record rebilling","Accounting month","Load journal","Export CSV","Operation saved","Request refused or unavailable","No automatic sending","Add allocation","Remove")
 "ff-CM"->listOf("Toppitagol cuuɗi","Hesɗitin golle","Konnguɗi cuuɗiiɗi","Hollirde njoɓdi","Seerndugol njoɓdi","Tintinol njoɓdi ɓooyɗi","Ceede ruttoɗe","Deftere ceede","Konngol","Ñalngu","Ceede FCFA","Feere","Innol","Tabbitin keɓgol ceede","Naatnu konngol","Aawto konngol","Ittu konngol","Hollu njoɓdi","Tabbitin","Sala","Hujja","Tabbitin seerndugol","Tolno tintinol","Heblu tintinol","Jaɓ tintinol","Sala tintinol","Ceede jaltuɗe","Yamiroore tabbitinaama","Danndu","Lewru ceede","Janngu deftere","Aawto CSV","Danndaama","Heɓotaako","Neldataako e hoore mum","Ɓeydu seerndugol","Ittu")
 else->listOf("Gestion locative avancée","Actualiser les opérations","Contrats privés","Déclarations locatives","Ventilation des loyers","Relances des impayés","Refacturation","Journal de trésorerie","Bail","Échéance","Montant FCFA","Canal","Référence","Confirmer l’encaissement réel","Déposer le contrat","Télécharger le contrat","Révoquer le contrat","Déclarer le loyer","Confirmer la déclaration","Rejeter la déclaration","Motif de décision","Confirmer la ventilation","Niveau de relance","Préparer la relance","Approuver la relance","Écarter la relance","Dépense réelle","Autorisation de refacturer vérifiée","Enregistrer la refacturation","Mois comptable","Charger le journal","Exporter CSV","Opération enregistrée","Demande refusée ou indisponible","Aucun envoi automatique","Ajouter une affectation","Retirer")
 }
 val extra=when(locale){"en"->listOf("Publish to tenant workspace","Mark reminder as read","Published","Read","Settle charge","Charge to settle","Charge balance","Confirm charge settlement");"ff-CM"->listOf("Bayyin e nokkuure hodɗo","Maanto tintinol janngaama","Bayyinaama","Janngaama","Yoɓu ceede","Ceede yoɓeteeɗe","Ko heddii","Tabbitin njoɓdi");else->listOf("Publier dans l’espace locataire","Marquer la relance comme lue","Publiée","Lue","Régler une charge","Charge à régler","Solde de charge","Confirmer le règlement de charge")}
 var rebillId by remember{mutableStateOf("")};var settleAmount by remember{mutableStateOf("")};var settleRef by remember{mutableStateOf("")};var settleConfirmed by remember{mutableStateOf(false)}
 val scope=rememberCoroutineScope();val ctx=LocalContext.current
 var data by remember{mutableStateOf<JSONObject?>(null)};var journal by remember{mutableStateOf<JSONObject?>(null)};var tab by remember{mutableIntStateOf(0)};var busy by remember{mutableStateOf(false)};var msg by remember{mutableStateOf("")}
 var lease by remember{mutableStateOf("")};var due by remember{mutableStateOf("")};var expense by remember{mutableStateOf("")};var amount by remember{mutableStateOf("")};var reference by remember{mutableStateOf("")};var note by remember{mutableStateOf("")};var channel by remember{mutableStateOf("cash")};var confirmed by remember{mutableStateOf(false)};var level by remember{mutableIntStateOf(1)};var month by remember{mutableStateOf(java.time.YearMonth.now(java.time.ZoneId.of("Africa/Douala")).toString())}
 var allocations by remember{mutableStateOf(listOf("" to "","" to ""))}
 var retry by remember{mutableStateOf<Pair<String,String>?>(null)}
 var pendingDocument by remember{mutableStateOf<JSONObject?>(null)}
 fun rows(key:String):List<JSONObject>{val arr=data?.optJSONArray(key)?:return emptyList();return (0 until arr.length()).map{arr.getJSONObject(it)}}
 fun money(v:String)=v.toLongOrNull()?.let{it in 1L..1000000000L}==true
 fun json(vararg pairs:Pair<String,Any>)=JSONObject().apply{pairs.forEach{put(it.first,it.second)}}
 fun run(op:String,input:JSONObject=JSONObject(),mutate:Boolean=true){if(busy)return;busy=true;msg="";scope.launch(Dispatchers.Main.immediate){try{
 if(op=="bulk_list")data=withContext(Dispatchers.IO){api.property(s,op,input)}
 else if(op=="accounting_journal")journal=withContext(Dispatchers.IO){api.property(s,op,input)}
 else if(op=="contract_get")pendingDocument=withContext(Dispatchers.IO){api.property(s,op,input)}
 else{
 val key=op+input.toString();val id=retry?.takeIf{it.first==key}?.second?:UUID.randomUUID().toString();retry=key to id
 val payload=JSONObject(input.toString()).put(if(op=="contract_put")"contract_id" else "event_id",id)
 withContext(Dispatchers.IO){api.property(s,op,payload)}
 retry=null;data=withContext(Dispatchers.IO){api.property(s,"bulk_list")};confirmed=false;settleConfirmed=false;msg=t[32]
 }
 }catch(e:CancellationException){throw e}catch(_:Exception){msg=t[33]}finally{busy=false}}}
 val upload=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->if(uri!=null&&owner&&lease.isNotEmpty()&&!busy){busy=true;scope.launch(Dispatchers.Main.immediate){try{
 val selectedLease=lease;val pair=withContext(Dispatchers.IO){val mime=ctx.contentResolver.getType(uri)?:error("mime");require(mime in setOf("application/pdf","image/png","image/jpeg"));val bytes=requireNotNull(ctx.contentResolver.openInputStream(uri)).use{stream->val out=java.io.ByteArrayOutputStream();val buffer=ByteArray(8192);while(true){val n=stream.read(buffer);if(n<0)break;require(out.size()+n<=2097152);out.write(buffer,0,n)};out.toByteArray()};require(bytes.isNotEmpty());mime to Base64.encodeToString(bytes,Base64.NO_WRAP)}
 busy=false;run("contract_put",json("lease_id" to selectedLease,"mime" to pair.first,"content" to pair.second))
 }catch(e:CancellationException){busy=false;throw e}catch(_:Exception){busy=false;msg=t[33]}}}}
 fun csv(v:Any?):String{val text=v?.toString()?:"";val safe=if(v !is Number&&text.firstOrNull() in listOf('=','+','@','-'))"'"+text else text;return "\""+safe.replace("\"","\"\"")+"\""}
 var exportBytes by remember{mutableStateOf<ByteArray?>(null)}
 val save=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")){uri->val bytes=exportBytes;exportBytes=null;if(uri!=null&&bytes!=null&&!busy){busy=true;scope.launch(Dispatchers.Main.immediate){try{withContext(Dispatchers.IO){requireNotNull(ctx.contentResolver.openOutputStream(uri)).use{it.write(bytes)}};msg=t[32]}catch(e:CancellationException){throw e}catch(_:Exception){msg=t[33]}finally{busy=false}}}}
 @Composable fun choices(label:String,items:List<JSONObject>,selected:String,set:(String)->Unit,display:(JSONObject)->String,tag:String=label){Text(label);items.forEach{r->val id=r.getString("id");Row{RadioButton(selected==id,{set(id)},enabled=!busy,modifier=Modifier.testTag("advanced-choice-"+tag+"-"+id));Text(display(r))}}}
 @Composable fun field(label:String,tag:String,v:String,set:(String)->Unit){OutlinedTextField(v,set,label={Text(label)},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag(tag))}
 @Composable fun check(label:String){Row{Checkbox(confirmed,{confirmed=it},enabled=!busy,modifier=Modifier.testTag("advanced-confirm"));Text(label)}}
 @Composable fun channels(){Text(t[11]);listOf("cash","mtn_momo","orange_money").forEach{x->Row{RadioButton(channel==x,{channel=x},enabled=!busy);Text(x)}}}
 val leases=rows("leases");val dues=rows("dues").filter{it.getLong("balance")>0}
 fun leaseName(r:JSONObject)=r.getString("unit")+" — "+r.getString("starts_on")
 fun dueName(r:JSONObject)=r.getString("due_on")+" — "+r.getLong("balance")+" FCFA"
 Text(t[0],style=MaterialTheme.typography.titleLarge);Button(enabled=!busy,onClick={run("bulk_list")}){Text(t[1])}
 if(data!=null){
 (if(owner)(0..5).toList() else listOf(0,1,3,4)).forEach{i->OutlinedButton(enabled=!busy,onClick={tab=i;lease="";due="";expense="";amount="";reference="";note="";confirmed=false;msg="";pendingDocument=null}){Text(t[2+i])}}
 when(tab){
 0->{if(owner){choices(t[8],leases,lease,{lease=it},::leaseName);Button(enabled=!busy&&lease.isNotEmpty(),onClick={upload.launch(arrayOf("application/pdf","image/png","image/jpeg"))}){Text(t[14])}}
 rows("contracts").forEach{r->Text(r.getString("created_at")+" — "+r.getString("mime")+" — "+r.getInt("byte_count")+" B");if(!r.optBoolean("revoked")){Button(enabled=!busy,onClick={run("contract_get",json("contract_id" to r.getString("id")),false)}){Text(t[15])};if(owner)OutlinedButton(enabled=!busy,onClick={run("contract_revoke",json("contract_id" to r.getString("id")))}){Text(t[16])}}}
 pendingDocument?.let{r->Button(enabled=!busy,onClick={exportBytes=Base64.decode(r.getString("content"),Base64.DEFAULT);val ext=when(r.getString("mime")){"application/pdf"->"pdf";"image/png"->"png";else->"jpg"};save.launch("LOYABLE_Contrat_"+r.getString("id")+"."+ext);pendingDocument=null}){Text(t[15]+" — "+r.getString("mime"))}}
 }
 1->{if(!owner){choices(t[9],dues,due,{due=it},::dueName);field(t[10],"advanced-amount",amount){amount=it};channels();field(t[12],"advanced-ref",reference){reference=it};Button(enabled=!busy&&due.isNotEmpty()&&money(amount)&&reference.isNotBlank(),onClick={run("declare_rent",json("due_id" to due,"amount" to amount.toLong(),"channel" to channel,"reference" to reference.trim()))}){Text(t[17])}}else{field(t[20],"advanced-note",note){note=it};check(t[13])}
 rows("declarations").forEach{r->Text(r.getString("reference")+" — "+r.getLong("amount")+" FCFA — "+r.getString("state"));if(owner&&r.getString("state")=="pending"){Button(enabled=!busy&&confirmed&&note.trim().length>=10,onClick={run("decide_declaration",json("declaration_id" to r.getString("id"),"decision" to "confirmed","confirmed" to true,"note" to note.trim()))}){Text(t[18])};OutlinedButton(enabled=!busy&&note.trim().length>=10,onClick={run("decide_declaration",json("declaration_id" to r.getString("id"),"decision" to "rejected","note" to note.trim()))}){Text(t[19])}}}
 }
 2->{choices(t[8],leases,lease,{lease=it;allocations=listOf("" to "","" to "")},::leaseName);channels();field(t[12],"advanced-ref",reference){reference=it};val eligible=dues.filter{it.getString("lease_id")==lease}
 allocations.forEachIndexed{i,p->choices(t[9]+" "+(i+1),eligible,p.first,{id->allocations=allocations.mapIndexed{j,x->if(j==i)id to x.second else x}},::dueName);field(t[10]+" "+(i+1),"advanced-allocation-"+i,p.second){v->allocations=allocations.mapIndexed{j,x->if(j==i)x.first to v else x}};if(allocations.size>2)OutlinedButton(enabled=!busy,onClick={allocations=allocations.filterIndexed{j,_->j!=i}}){Text(t[36])}}
 OutlinedButton(enabled=!busy&&allocations.size<24,onClick={allocations=allocations+("" to "")}){Text(t[35])};check(t[13]);val valid=allocations.all{p->p.first.isNotEmpty()&&money(p.second)&&(p.second.toLongOrNull()?:Long.MAX_VALUE)<=(eligible.find{it.getString("id")==p.first}?.getLong("balance")?:0L)}&&allocations.map{it.first}.distinct().size==allocations.size
 Button(enabled=!busy&&lease.isNotEmpty()&&reference.isNotBlank()&&confirmed&&valid,onClick={run("confirm_batch",json("lease_id" to lease,"channel" to channel,"reference" to reference.trim(),"confirmed" to true,"amount" to allocations.sumOf{it.second.toLong()},"allocations" to JSONArray(allocations.map{json("due_id" to it.first,"amount" to it.second.toLong())})))}){Text(t[21])}
 rows("batches").forEach{Text(it.getString("reference")+" — "+it.getLong("amount")+" FCFA")}
 }
 3->{if(owner){Text(t[34]);choices(t[9],dues,due,{due=it},::dueName);Text(t[22]);(1..3).forEach{i->Row{RadioButton(level==i,{level=i},enabled=!busy);Text(i.toString())}};Button(enabled=!busy&&due.isNotEmpty(),onClick={run("draft_reminder",json("due_id" to due,"level" to level))}){Text(t[23])}};rows("reminders").forEach{r->Text(t[22]+" "+r.getInt("level")+" — "+r.getLong("balance")+" FCFA — "+r.getString("state"));if(owner&&r.getString("state")=="draft"){Button(enabled=!busy,onClick={run("decide_reminder",json("reminder_id" to r.getString("id"),"decision" to "approved"))}){Text(t[24])};OutlinedButton(enabled=!busy,onClick={run("decide_reminder",json("reminder_id" to r.getString("id"),"decision" to "dismissed"))}){Text(t[25])}};if(owner&&r.getString("state")=="approved"&&r.isNull("published_at"))Button(enabled=!busy,onClick={run("publish_rent_reminder",json("reminder_id" to r.getString("id")))}){Text(extra[0])};if(!r.isNull("published_at"))Text(extra[2]+if(!r.isNull("read_at"))" — "+extra[3] else "");if(!owner&&!r.isNull("published_at")&&r.isNull("read_at"))Button(enabled=!busy,onClick={run("read_rent_reminder",json("reminder_id" to r.getString("id")))}){Text(extra[1])}}}
 4->{if(owner){choices(t[26],rows("expenses"),expense,{expense=it},{it.getString("reference")+" — "+it.getLong("amount")+" FCFA"},"expense");choices(t[8],leases,lease,{lease=it},::leaseName);field(t[10],"advanced-amount",amount){amount=it};field(t[20],"advanced-note",note){note=it};check(t[27]);Button(enabled=!busy&&expense.isNotEmpty()&&lease.isNotEmpty()&&money(amount)&&note.trim().length>=10&&confirmed,onClick={run("record_rebill",json("expense_id" to expense,"lease_id" to lease,"amount" to amount.toLong(),"note" to note.trim(),"authorized" to true))}){Text(t[28])}};rows("rebills").forEach{Text(it.getLong("amount").toString()+" FCFA — "+it.getString("note"));Text(extra[6]+" : "+it.getLong("balance")+" FCFA")};if(owner){Text(extra[4]);choices(extra[5],rows("rebills").filter{it.getLong("balance")>0},rebillId,{rebillId=it},{it.getString("note")+" — "+it.getLong("balance")+" FCFA"},"rebill");field(t[10],"advanced-settle-amount",settleAmount){settleAmount=it};channels();field(t[12],"advanced-settle-ref",settleRef){settleRef=it};Row{Checkbox(settleConfirmed,{settleConfirmed=it},enabled=!busy,modifier=Modifier.testTag("advanced-settle-confirm"));Text(extra[7])};Button(enabled=!busy&&rebillId.isNotEmpty()&&money(settleAmount)&&(settleAmount.toLongOrNull()?:Long.MAX_VALUE)<=(rows("rebills").find{it.getString("id")==rebillId}?.getLong("balance")?:0L)&&settleRef.isNotBlank()&&settleConfirmed,modifier=Modifier.testTag("advanced-settle-submit"),onClick={run("settle_rebill",json("rebill_id" to rebillId,"amount" to settleAmount.toLong(),"channel" to channel,"reference" to settleRef.trim(),"confirmed" to true))}){Text(extra[7])}}}
 5->{field(t[29],"advanced-month",month){month=it;journal=null};Button(enabled=!busy&&month.matches(Regex("[0-9]{4}-(0[1-9]|1[0-2])")),onClick={run("accounting_journal",json("month" to month),false)}){Text(t[30])};journal?.let{j->val arr=j.getJSONArray("rows");val entries=(0 until arr.length()).map{arr.getJSONObject(it)};Button(enabled=!busy,onClick={exportBytes=("date;site;source;category;reference;cash_delta;deposit_delta;mapping_version;debit_account;credit_account;entry_amount\n"+entries.joinToString("\n"){r->listOf("journal_date","site_id","source_id","category","reference","cash_delta","deposit_delta","mapping_version","debit_account","credit_account","entry_amount").joinToString(";"){csv(r.opt(it))}}).toByteArray(Charsets.UTF_8);save.launch("LOYABLE_Journal_"+j.getString("month")+".csv")}){Text(t[31])};entries.forEach{r->Text(r.getString("journal_date")+" — "+r.getString("reference")+" — "+r.getString("category")+" — "+r.getLong("cash_delta")+" FCFA — "+r.getString("debit_account")+" / "+r.getString("credit_account")+" — "+r.getLong("entry_amount")+" FCFA")}}}
 }
 }
 if(msg.isNotEmpty())Text(msg)
}
