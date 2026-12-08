package cm.naxa.bootik
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable internal fun BootikMultisiteSummary(api:BootikApi,session:BootikSession){
 var universe by remember{mutableStateOf("retailer")};var days by remember{mutableStateOf(7)}
 var rows by remember(session.token){mutableStateOf<List<Pair<BootikSite,JSONObject?>>?>(null)};var busy by remember{mutableStateOf(false)}
 val scope=rememberCoroutineScope()
 Text("Vue de votre réseau",style=MaterialTheme.typography.titleMedium)
 listOf("retailer" to "Détaillants","distributor" to "Distributeurs").forEach{(u,n)->Row{RadioButton(universe==u,{universe=u;rows=null},enabled=!busy);Text(n)}}
 Row{listOf(1,7,30).forEach{d->RadioButton(days==d,{days=d;rows=null},enabled=!busy);Text("$d j")}}
 Button(enabled=!busy,onClick={busy=true;rows=null;scope.launch{try{rows=session.sites.map{s->s to try{val r=api.operation(session,s.id,"site-summary",JSONObject().put("universe",universe).put("days",days));require(r.getString("universe")==universe&&r.getInt("days")==days&&r.getString("revenue_fcfa").matches(Regex("[0-9]+"))&&r.getString("sales_lines").matches(Regex("[0-9]+"))&&r.getInt("activity_count")>=0);r}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(_:Exception){null}}}finally{busy=false}}}){Text("Actualiser le réseau")}
 rows?.let{list->val complete=list.all{it.second!=null};val covered=list.count{(it.second?.optInt("activity_count")?:0)>0};Text((if(complete)"Relevé complet des sites de la session" else "Relevé partiel : aucun total consolidé affiché")+" · $covered site(s) avec activité")
 if(complete&&covered>0){val total=list.fold(java.math.BigInteger.ZERO){sum,x->sum+x.second!!.getString("revenue_fcfa").toBigInteger()};Card(Modifier.fillMaxWidth(),colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.primaryContainer)){Column(Modifier.padding(16.dp)){Text("Ventes enregistrées",style=MaterialTheme.typography.labelLarge);Text("$total FCFA",style=MaterialTheme.typography.headlineSmall);Text("$covered site(s) avec activité")}}}
 if(complete&&covered>0){val advanced=list.filter{(it.second?.optInt("activity_count")?:0)>0}.map{it.second?.optJSONObject("consolidation")};val counts=advanced.map{it?.optString("posted_entries")};if(counts.all{it!=null&&it.matches(Regex("[0-9]+"))}){Text("Écritures comptables enregistrées : "+counts.fold(java.math.BigInteger.ZERO){sum,v->sum+v!!.toBigInteger()});val stocks=advanced.map{it?.optJSONObject("inventory")};val transfers=stocks.map{it?.optString("outgoing_open_transfers")};if(transfers.all{it!=null&&it.matches(Regex("[0-9]+"))}){Text("Transferts internes en cours (départs) : "+transfers.fold(java.math.BigInteger.ZERO){sum,v->sum+v!!.toBigInteger()});listOf("physical_value_fcfa" to "Stock physique valorisé","transit_value_fcfa" to "Stock en transit valorisé").forEach{(key,label)->val values=stocks.map{if(it==null||it.isNull(key))null else it.optString(key).toBigDecimalOrNull()};Text(label+" : "+(if(values.any{it==null})"Coût incomplet" else values.fold(java.math.BigDecimal.ZERO){sum,v->sum+v!!}.stripTrailingZeros().toPlainString()+" FCFA"))}}}}
 list.forEach{(s,r)->Text(s.name+" — "+(if(r==null)"Non disponible" else if(r.getInt("activity_count")==0)"Aucune activité autorisée dans cet univers" else r.getString("revenue_fcfa")+" FCFA · "+r.getString("sales_lines")+" lignes · "+r.optString("as_of")))}
 }
 Text("Ventes enregistrées seulement. Écritures distinctes des résultats. Stock physique et transit interne séparés. Relevés par site, non instantanés.",style=MaterialTheme.typography.bodySmall)
}
