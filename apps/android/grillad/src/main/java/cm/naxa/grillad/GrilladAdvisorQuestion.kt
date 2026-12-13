package cm.naxa.grillad

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.json.JSONObject
import java.text.Normalizer
import java.util.Locale

// Read-only local questions; never receives a mutation callback.
internal fun advisorTopic(question:String,tr:(String)->String):String? {
 fun norm(s:String)=Normalizer.normalize(s.trim(),Normalizer.Form.NFC).lowercase(Locale.ROOT).trimEnd('?','？').trim()
 val q=norm(question)
 return listOf("CA net","Prévisions","Stocks","Préparations","Résultat indicatif").firstOrNull{q.isNotEmpty()&&(q==norm(it)||q==norm(tr(it)))}
}
@Composable internal fun GrilladAdvisorQuestion(prediction:JSONObject?,finance:JSONObject?,tr:(String)->String){
 var question by remember {mutableStateOf("")}
 var submitted by remember {mutableStateOf(false)}
 val topics=listOf("CA net","Prévisions","Stocks","Préparations","Résultat indicatif")
 OutlinedTextField(question,{question=it.take(160);submitted=false},label={Text(tr("Assistant de pilotage"))},modifier=Modifier.fillMaxWidth())
 Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(8.dp)){topics.forEach{k->FilterChip(selected=submitted&&advisorTopic(question,tr)==k,onClick={question=tr(k);submitted=true},label={Text(tr(k))})}}
 Button({submitted=true},modifier=Modifier.fillMaxWidth()){Text(tr("Envoyer le message"))}
 if(submitted){
  GrilladSectionTitle(tr("Assistant de pilotage"),compact=true)
  val topic=advisorTopic(question,tr)
  fun amount(o:JSONObject?,k:String):Long?=(o?.opt(k) as? Number)?.let{n->n.toLong().takeIf{it>=0&&it<=9007199254740991L&&n.toDouble()==it.toDouble()}}
  if(topic==null){Text(tr("Conseils indicatifs pour votre activité. Vous gardez la décision."));Text("Aucune vente, dépense ou modification automatique.")}
  else {
   Text(tr(topic))
   val result=when(topic){
    "CA net"->amount(finance,"ca")
    "Prévisions"->amount(prediction,"ca_estimate")
    "Résultat indicatif"->{val ca=amount(finance,"ca");val cost=amount(finance,"cost");val charges=amount(finance,"charges");if(ca!=null&&cost!=null&&charges!=null)ca-cost-charges else null}
    else->null
   }
   if(topic=="Stocks"||topic=="Préparations"){
    val items=prediction?.optJSONArray("items")
    val data=if(items==null)emptyList() else (0 until items.length()).map{items.optJSONObject(it)}
    val valid=data.isNotEmpty()&&data.all{x->val r=amount(x,"remaining");if(topic=="Stocks")r!=null else {val q=amount(x,"quantity");val a=amount(x,"additional_preparation");val days=amount(x,"observed_days");r!=null&&q!=null&&a!=null&&days!=null&&days>=3&&x?.optString("quality") in listOf("indicative","limited_stock")&&a==(q-r).coerceAtLeast(0)}}
    if(!valid)Text(tr("Non calculable")) else data.forEach{x->val n=amount(x,if(topic=="Stocks")"remaining" else "additional_preparation");if(topic=="Stocks"||(n?:0)>0)Text(x?.optString("name").orEmpty()+" : "+n)}
   }else GrilladOperationAmount(tr(topic),if(result==null)tr("Non calculable") else "$result FCFA")
  }
 }
}
