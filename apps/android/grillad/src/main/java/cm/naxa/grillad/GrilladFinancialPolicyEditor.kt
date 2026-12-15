package cm.naxa.grillad

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.KeyboardType
import java.time.LocalDate
import java.time.ZoneId
import java.math.BigDecimal
import org.json.JSONObject
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException

private fun policyBp(text:String):Int?=runCatching{BigDecimal(text.trim().replace(',','.')).movePointRight(2).intValueExact()}.getOrNull()?.takeIf{it in 0..10000}
private fun policyMoney(text:String):Long?=text.toLongOrNull()?.takeIf{it in 0L..1000000000L}
private fun policyDate(text:String):Boolean=runCatching{LocalDate.parse(text)>=LocalDate.now(ZoneId.of("Africa/Douala"))}.getOrDefault(false)

@Composable internal fun GrilladFinancialPolicyEditor(enabled:Boolean,tr:(String)->String,request:suspend(JSONObject)->JSONObject){
 val fields=listOf("personal_bp" to "Revenu du promoteur (%)","reinvest_bp" to "Réinvestissement (%)","reserve_bp" to "Réserve de sécurité (%)","tax_bp" to "Provision fiscale (%)","working_capital_min" to "Capital d’exploitation minimal (FCFA)","bills_reserve" to "Réserve pour factures (FCFA)")
 GrilladInfoCard(tr("Politique financière"),tr("Répartition virtuelle du résultat disponible. Aucun prélèvement ni transfert automatique."),Modifier.fillMaxWidth())
 GrilladPolicyForm("financial_policy",null,true,fields,emptyMap(),enabled,tr,request)
}

@Composable internal fun GrilladCompensationEditor(role:String,user:String,data:JSONObject,enabled:Boolean,tr:(String)->String,request:suspend(JSONObject)->JSONObject){
 val owner=role=="owner"
 val employees=if(owner)rows(data.optJSONObject("pilotage")?.optJSONArray("team")).filter{it.optString("role") in listOf("seller","manager")&&it.optString("id").isNotBlank()}.distinctBy{it.optString("id")}.map{it.optString("id") to (tr(if(it.optString("role")=="seller")"Vendeur" else "Responsable")+" "+it.optString("id").take(8))} else listOf(user to tr("Mes conditions de rémunération"))
 if(employees.isEmpty()){Text(tr("Aucun collaborateur disponible."));return}
 var employee by remember{mutableStateOf(employees.first().first)}
 if(employees.none{it.first==employee})return
 if(owner)Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
  employees.forEach{(id,label)->FilterChip(selected=id==employee,onClick={employee=id},label={Text(label)})}
 }
 key(employee){
  GrilladInfoCard(tr("Rémunérations et commissions"),tr("Conditions configurées uniquement. Les gains acquis et les versements nécessitent un journal qualifié."),Modifier.fillMaxWidth())
  GrilladPolicyForm("compensation_rule",employee,owner,listOf("fixed_amount" to "Fixe (FCFA)","commission_bp" to "Commission (%)","per_item_amount" to "Commission par unité (FCFA)","objective_bonus" to "Prime d’objectif (FCFA)"),mapOf("fixed_period" to listOf("day" to "Jour","week" to "Semaine","month" to "Mois"),"commission_basis" to listOf("confirmed_revenue" to "CA confirmé","known_margin" to "Marge connue","per_item" to "Par unité vendue")),enabled,tr,request)
 }
}

@Composable private fun GrilladPolicyForm(action:String,employee:String?,canWrite:Boolean,numeric:List<Pair<String,String>>,choices:Map<String,List<Pair<String,String>>>,enabled:Boolean,tr:(String)->String,request:suspend(JSONObject)->JSONObject){
 val scope=rememberCoroutineScope()
 val currentRequest by rememberUpdatedState(request)
 var revision by remember{mutableStateOf<Int?>(null)}
 var fields by remember{mutableStateOf<Map<String,String>>(emptyMap())}
 var effective by remember{mutableStateOf(LocalDate.now(ZoneId.of("Africa/Douala")).toString())}
 var reason by remember{mutableStateOf("")}
 var busy by remember{mutableStateOf(false)}
 var message by remember{mutableStateOf("")}
 var error by remember{mutableStateOf(false)}
 fun body():JSONObject=obj("action" to action).apply{if(employee!=null)put("employee",employee)}
 fun applyResult(result:JSONObject){
  val rev=result.optInt("revision",-1);check(rev>=0&&result.optBoolean("configuration_only"))
  revision=rev
  val rule=result.optJSONObject("rule")
  fields=(numeric.map{(k,_)->k to (rule?.optString(k)?.takeIf{it!="null"}?.let{v->if(k.endsWith("_bp"))runCatching{BigDecimal(v).movePointLeft(2).stripTrailingZeros().toPlainString()}.getOrNull().orEmpty() else v}.orEmpty())}+choices.map{(k,v)->k to (rule?.optString(k)?.takeIf{s->v.any{it.first==s}}?:v.first().first)}).toMap()
  effective=rule?.optString("effective_from")?.takeIf{it.isNotBlank()}?:LocalDate.now(ZoneId.of("Africa/Douala")).toString()
  reason="";message=tr(if(rev==0)"Aucune règle enregistrée." else "Configuration synchronisée.");error=false
 }
 fun load(){
  if(busy||!enabled)return
  busy=true;revision=null;message=""
  scope.launch{
   try{applyResult(currentRequest(body()))}
   catch(e:CancellationException){throw e}catch(_:Exception){message=tr("Pilotage non disponible ou accès refusé.");error=true}finally{busy=false}
  }
 }
 GrilladRecord{
  Button(::load,enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp)){Text(tr(if(busy)"Chargement" else "Actualiser"))}
  if(message.isNotBlank())GrilladStatusBanner(message,warning=error)
  val rev=revision
  if(rev!=null){
   Text(tr("Version")+" : "+rev)
   if(canWrite){
    OutlinedTextField(effective,{effective=it},label={Text(tr("Date d’effet"))},modifier=Modifier.fillMaxWidth(),enabled=enabled&&!busy)
    choices.forEach{(k,values)->
     Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){values.forEach{(id,label)->FilterChip(selected=fields[k]==id,onClick={fields=fields+(k to id)},enabled=enabled&&!busy,label={Text(tr(label))})}}
    }
    numeric.forEach{(k,label)->OutlinedTextField(fields[k].orEmpty(),{fields=fields+(k to it)},label={Text(tr(label))},modifier=Modifier.fillMaxWidth(),enabled=enabled&&!busy,keyboardOptions=KeyboardOptions(keyboardType=if(k.endsWith("_bp"))KeyboardType.Decimal else KeyboardType.Number))}
    if(action=="financial_policy")Text(tr("Total des pourcentages")+" : "+(numeric.filter{it.first.endsWith("_bp")}.sumOf{policyBp(fields[it.first].orEmpty())?:0}/100.0)+" %")
    OutlinedTextField(reason,{reason=it},label={Text(tr("Motif"))},modifier=Modifier.fillMaxWidth(),enabled=enabled&&!busy)
    val validNumbers=numeric.all{(k,_)->if(k.endsWith("_bp"))policyBp(fields[k].orEmpty())!=null else policyMoney(fields[k].orEmpty())!=null}
    val validRates=if(action=="financial_policy")numeric.filter{it.first.endsWith("_bp")}.sumOf{policyBp(fields[it.first].orEmpty())?:0}<=10000 else if(fields["commission_basis"]=="per_item")policyBp(fields["commission_bp"].orEmpty())==0 else policyMoney(fields["per_item_amount"].orEmpty())==0L
    Button({
     val rule=obj("effective_from" to effective,"reason" to reason.trim())
     numeric.forEach{(k,_)->if(k.endsWith("_bp"))rule.put(k,policyBp(fields[k].orEmpty())!!) else rule.put(k,policyMoney(fields[k].orEmpty())!!)}
     choices.keys.forEach{k->rule.put(k,fields.getValue(k))}
     busy=true;message="";error=false
     scope.launch{
      try{applyResult(currentRequest(body().put("revision",rev).put("rule",rule)))}
      catch(e:CancellationException){throw e}catch(_:Exception){revision=null;message=tr("Modification non confirmée. Actualisez avant de réessayer.");error=true}finally{busy=false}
     }
    },enabled=enabled&&!busy&&validNumbers&&validRates&&policyDate(effective)&&reason.trim().length in 1..300,modifier=Modifier.fillMaxWidth().heightIn(min=52.dp)){Text(tr("Enregistrer la configuration"))}
   }else if(rev>0){
    Text(tr("Date d’effet")+" : "+effective)
    GrilladAdaptiveMetrics(numeric.map{(k,label)->tr(label) to (fields[k].orEmpty().ifBlank{"—"})})
    choices.forEach{(k,values)->values.firstOrNull{it.first==fields[k]}?.let{Text(tr(it.second))}}
   }
  }
 }
}
