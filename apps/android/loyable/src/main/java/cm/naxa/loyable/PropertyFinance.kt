package cm.naxa.loyable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import org.json.JSONObject
@Composable internal fun PropertyFinance(api:LoyableAuth,s:NativeSession,data:JSONObject,locale:String,busy:Boolean,run:(String,JSONObject)->Unit){
 val t=when(locale){"en"->listOf("Property finance","Quotes and expenses","Deposits","Summary and calendar","Unit","Lease","Type","Description","Date","Amount","Reference","Linked quote (optional)","Justification","Save","Quote","Expense","Received","Returned","Retained","Month","Expected rent","Collected rent","Actual expenses","Net rental cash flow (excluding deposits)","Deposits held (total)");"ff-CM"->listOf("Ceede cuuɗi","Ƴeewtagol e ceede jaltuɗe","Caution","Ƴeewndo e ñalɗi","Suudu","Konngol","Fannu","Sifagol","Ñalngu","Ceede","Innol","Ƴeewtagol (suɓoraaɗo)","Hujja","Danndu","Ƴeewtagol","Ceede jaltuɗe","Keɓaaɗe","Ruttinaaɗe","Teeŋtinaaɗe","Lewru","Njoɓdi tijjinaaɗi","Njoɓdi keɓaaɗi","Ceede jaltuɗe","Ceede heddiiɗe","Caution heddiiɗe");else->listOf("Finances immobilières","Devis et dépenses","Cautions","Synthèse et calendrier","Logement","Bail","Type","Description","Date","Montant","Référence","Devis associé (facultatif)","Justification","Enregistrer","Devis","Dépense","Reçue","Restituée","Retenue","Mois","Loyers attendus","Loyers encaissés","Dépenses réelles","Trésorerie locative nette (hors cautions)","Cautions détenues (total)")}
 fun rows(k:String):List<JSONObject>{val a=data.optJSONArray(k)?:return emptyList();return (0 until a.length()).map{a.getJSONObject(it)}}
 var tab by remember{mutableIntStateOf(0)};var unit by remember{mutableStateOf("")};var lease by remember{mutableStateOf("")};var charge by remember{mutableStateOf("quote")};var deposit by remember{mutableStateOf("received")};var description by remember{mutableStateOf("")};var date by remember{mutableStateOf("")};var amount by remember{mutableStateOf("")};var ref by remember{mutableStateOf("")};var quote by remember{mutableStateOf("")};var note by remember{mutableStateOf("")};var month by remember{mutableStateOf(java.time.YearMonth.now(java.time.ZoneId.of("Africa/Douala")).toString())};var reportSite by remember{mutableStateOf("")}
 val charges=rows("charges");val deposits=rows("deposits");val valid=(amount.toLongOrNull()?:0L) in 1L..1000000000L&&date.isNotBlank()&&ref.trim().length>=3
 @Composable fun field(i:Int,v:String,set:(String)->Unit){OutlinedTextField(v,set,label={Text(t[i])},enabled=!busy,modifier=Modifier.fillMaxWidth().testTag("finance-field-"+i))}
 @Composable fun choice(title:String,items:List<Pair<String,String>>,selected:String,set:(String)->Unit){Text(title);items.forEach{(id,name)->Row{RadioButton(selected==id,{set(id)},enabled=!busy,modifier=Modifier.testTag("finance-choice-"+id));Text(name)}}}
 fun unitName(id:String)=rows("units").find{it.getString("id")==id}?.getString("label")?:"—"
 val depositRows=deposits.filter{it.getString("lease_id")==lease}
 val leaseHeld=depositRows.sumOf{it.getLong("amount")*(if(it.getString("kind")=="received")1 else -1)}
 val leaseBalanceLabel=when(locale){"en"->"Lease deposit balance";"ff-CM"->"Caution heddiiɗe konngol";else->"Solde de caution du bail"}
 val held=deposits.sumOf{it.getLong("amount")*(if(it.getString("kind")=="received")1 else -1)}
 Text(t[0],style=MaterialTheme.typography.titleLarge);(0..2).forEach{i->OutlinedButton(enabled=!busy,onClick={tab=i;amount="";ref="";date="";quote=""}){Text(t[i+1])}}
 when(tab){
 0->{choice(t[4],rows("units").map{it.getString("id") to it.getString("label")},unit,{unit=it;quote=""});choice(t[6],listOf("quote" to t[14],"expense" to t[15]),charge,{charge=it;quote=""});field(7,description){description=it};field(8,date){date=it};field(9,amount){amount=it};field(10,ref){ref=it};if(charge=="expense")choice(t[11],listOf("" to "—")+charges.filter{it.getString("kind")=="quote"&&it.getString("unit_id")==unit}.map{it.getString("id") to it.getString("reference")},quote,{quote=it})
 Button(enabled=!busy&&valid&&unit.isNotEmpty()&&description.trim().length>=3,onClick={run("record_charge",JSONObject().put("unit_id",unit).put("kind",charge).put("description",description.trim()).put("occurred_on",date).put("amount",amount.toLong()).put("reference",ref.trim()).put("quote_id",if(quote.isBlank())JSONObject.NULL else quote))}){Text(t[13])}
 charges.forEach{Text(it.getString("reference")+" — "+t[if(it.getString("kind")=="quote")14 else 15]+" — "+it.getString("description")+" — "+it.getLong("amount")+" FCFA")}}
 1->{choice(t[5],rows("leases").map{it.getString("id") to (it.getString("starts_on")+" — "+unitName(it.getString("unit_id")))},lease,{lease=it});choice(t[6],listOf("received" to t[16],"returned" to t[17],"retained" to t[18]),deposit,{deposit=it});if(lease.isNotBlank())Text(leaseBalanceLabel+" : "+leaseHeld+" FCFA");field(8,date){date=it};field(9,amount){amount=it};field(10,ref){ref=it};field(12,note){note=it}
 Button(enabled=!busy&&valid&&lease.isNotBlank()&&note.trim().length>=10&&(deposit=="received"||(amount.toLongOrNull()?:Long.MAX_VALUE)<=leaseHeld),onClick={run("record_deposit",JSONObject().put("lease_id",lease).put("kind",deposit).put("occurred_on",date).put("amount",amount.toLong()).put("reference",ref.trim()).put("justification",note.trim()))}){Text(t[13])}
 (if(lease.isBlank())deposits else depositRows).forEach{r->key(r.getString("id")){Text(r.getString("reference")+" — "+t[16+listOf("received","returned","retained").indexOf(r.getString("kind"))]+" — "+r.getLong("amount")+" FCFA");if(!r.isNull("lookup_id"))ReceiptArchive(api,s,locale,r.getString("lookup_id"),deposit=true)}};Text(t[24]+" : "+held+" FCFA")}
 2->{field(19,month){month=it}
 val labels=when(locale){"en"->listOf("Report site","All sites","Units in current portfolio","Units leased during month","Current balance of monthly rents","Current overdue balance in scope","Lease ends this month","Deposits held (site)","Invalid month");"ff-CM"->listOf("Nokku jaŋtol","Nokkuuji fuu","Cuuɗi jooni","Cuuɗi e konngol nder lewru","Njoɓdi lewru ko heddii jooni","Njoɓdi ɓooyɗi jooni","Konngol timmuɗol e lewru","Caution heddiiɗe nokku","Lewru moƴƴaani");else->listOf("Site du rapport","Tous les sites","Logements au patrimoine actuel","Logements sous bail pendant le mois","Solde actuel des loyers du mois","Arriérés actuels du périmètre","Fins de bail du mois","Cautions détenues (site)","Mois invalide")}
 choice(labels[0],listOf("all-report-sites" to labels[1])+rows("sites").map{it.getString("id") to it.getString("name")},reportSite.ifBlank{"all-report-sites"},{reportSite=if(it=="all-report-sites")"" else it})
 if(!month.matches(Regex("[0-9]{4}-(0[1-9]|1[0-2])"))||month.take(4)=="0000"){Text(labels[8])}
 else{
 val units=rows("units").filter{reportSite.isBlank()||it.getString("site_id")==reportSite};val ids=units.map{it.getString("id")}.toSet()
 val leases=rows("leases").filter{it.getString("unit_id") in ids};val leaseIds=leases.map{it.getString("id")}.toSet()
 val dues=rows("dues").filter{it.getString("lease_id") in leaseIds};val dueIds=dues.map{it.getString("id")}.toSet();val monthly=dues.filter{it.getString("due_on").take(7)==month}
 val expected=monthly.filter{it.getString("kind")=="rent"}.sumOf{it.getLong("amount")}
 val collected=rows("payments").filter{!it.optBoolean("from_advance")&&it.getString("due_id") in dueIds&&runCatching{java.time.YearMonth.from(java.time.OffsetDateTime.parse(it.getString("confirmed_at")).atZoneSameInstant(java.time.ZoneId.of("Africa/Douala"))).toString()==month}.getOrDefault(false)}.sumOf{it.getLong("amount")}+rows("advances").filter{it.getString("lease_id") in leaseIds&&runCatching{java.time.YearMonth.from(java.time.OffsetDateTime.parse(it.getString("confirmed_at")).atZoneSameInstant(java.time.ZoneId.of("Africa/Douala"))).toString()==month}.getOrDefault(false)}.sumOf{it.getLong("amount")}
 val expenses=charges.filter{it.getString("unit_id") in ids&&it.getString("kind")=="expense"&&it.getString("occurred_on").take(7)==month}.sumOf{it.getLong("amount")}
 val scopedHeld=deposits.filter{it.getString("lease_id") in leaseIds}.sumOf{it.getLong("amount")*(if(it.getString("kind")=="received")1 else -1)}
 val occupied=leases.filter{it.getString("starts_on").take(7)<=month&&it.getString("ends_on").take(7)>=month}.map{it.getString("unit_id")}.toSet().size
 val balance=monthly.filter{it.getString("kind")=="rent"}.sumOf{it.getLong("balance")}
 val overdue=rows("arrears").filter{it.getString("lease_id") in leaseIds}.sumOf{it.getLong("outstanding")}
 listOf(expected,collected,expenses,collected-expenses,scopedHeld).forEachIndexed{i,n->Text((if(i==4&&reportSite.isNotBlank())labels[7] else t[20+i])+" : "+n+" FCFA")}
 Text(labels[2]+" : "+units.size);Text(labels[3]+" : "+occupied);Text(labels[4]+" : "+balance+" FCFA");Text(labels[5]+" : "+overdue+" FCFA")
 monthly.forEach{Text(it.getString("due_on")+" — "+it.getLong("amount")+" FCFA — "+(if(locale=="en")"Balance" else if(locale=="ff-CM")"Ko heddii" else "Solde")+" : "+it.getLong("balance")+" FCFA")}
 Text(labels[6]);leases.filter{it.getString("ends_on").take(7)==month}.forEach{Text(it.getString("ends_on")+" — "+unitName(it.getString("unit_id")))}
 }} 
 }
}
