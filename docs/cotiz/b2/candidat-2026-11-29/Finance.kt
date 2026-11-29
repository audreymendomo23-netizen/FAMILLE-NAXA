package cm.naxa.cotiz
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import org.json.JSONObject
import org.json.JSONArray
@Composable internal fun FinanceWorkspace(groups:JSONArray?,en:Boolean,call:(String,JSONObject,(Any)->Unit)->Unit){
 fun t(f:String,e:String)=if(en)e else f
 var gid by remember{mutableStateOf("")};var cid by remember{mutableStateOf("")};var snap by remember{mutableStateOf<JSONObject?>(null)};var act by remember{mutableStateOf("b2_declare")};val fields=remember{mutableStateMapOf<String,String>()}
 fun load(g:String){if(g.isNotBlank())call("b2_snapshot",JSONObject().put("group_id",g)){if(gid==g)snap=it as JSONObject}}
 val actions=linkedMapOf("b2_cycle_create" to listOf("label","mode","amount_xaf","due"),"b2_parts_set" to listOf("member_id","parts"),"b2_cycle_open" to emptyList(),"b2_declare" to listOf("obligation_id","amount_xaf","method","reference"),"b2_proof" to listOf("id","reason"),"b2_confirm" to listOf("id","reason"),"b2_contest" to listOf("id","reason"),"b2_reject" to listOf("id","reason"),"b2_reverse" to listOf("id","reason"),"b2_reconcile" to listOf("id","observed_xaf","reason"),"b2_turn_designate" to listOf("member_id","position","part_no"),"b2_turn_remit" to listOf("id","reason"),"b2_case_create" to listOf("kind","label","amount_xaf","due","reviewer"),"b2_case_submit" to listOf("id"),"b2_case_review" to listOf("id","state"),"b2_case_close" to listOf("id"),"b2_cycle_close" to emptyList())
 Text(t("Cotisations et cycles","Contributions and cycles"),style=MaterialTheme.typography.titleLarge);Text(t("Suivi documentaire, aucun fonds détenu par COTIZ.","Documentary tracking, no funds held by COTIZ."))
 (0 until (groups?.length()?:0)).mapNotNull{groups?.optJSONObject(it)}.filter{it.optString("state")=="active"}.forEach{g->Row{RadioButton(gid==g.optString("id"),{gid=g.optString("id");cid="";snap=null;load(gid)});Text(g.optJSONObject("dossier")?.optString("name")?:"")}}
 Button(enabled=gid.isNotBlank(),onClick={load(gid)}){Text(t("Actualiser","Refresh"))}
 val data=snap?:return
 val cycles=data.optJSONArray("cycles")?:JSONArray();for(i in 0 until cycles.length()){val c=cycles.getJSONObject(i);Row{RadioButton(cid==c.optString("id"),{cid=c.optString("id")});Text(c.optString("label")+" · "+c.optString("state"))}}
 val opts=actions.filterKeys{data.optBoolean("manager")||data.optBoolean("controller")||it in listOf("b2_declare","b2_proof","b2_contest","b2_case_create","b2_case_submit","b2_case_review","b2_case_close")}
 opts.keys.forEach{k->Row{RadioButton(act==k,{act=k;fields.clear()});Text(k.removePrefix("b2_"))}}
 actions[act].orEmpty().forEach{k->OutlinedTextField(fields[k]?:"",{fields[k]=it},label={Text(k)})}
 Button(enabled=act in opts&&(act=="b2_cycle_create"||cid.isNotBlank())&&actions[act].orEmpty().all{it=="reviewer"||!fields[it].isNullOrBlank()},onClick={val p=JSONObject().put("group_id",gid).put("cycle_id",cid);fields.forEach{(k,v)->p.put(k,v)};call(act,p){fields.clear();load(gid)}}){Text(t("Enregistrer","Save"))}
 listOf("obligations","declarations","ledger","reconciliation","turns","cases").forEach{k->Text(k,style=MaterialTheme.typography.titleMedium);val rows=data.optJSONArray(k)?:JSONArray();for(i in 0 until rows.length()){val x=rows.getJSONObject(i);Text(x.optString("label",x.optString("id"))+" · "+x.optString("state")+" · "+x.optString("amount_xaf")+" FCFA")}}
}
