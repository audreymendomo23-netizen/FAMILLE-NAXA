package cm.naxa.zipple

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.*
import org.json.JSONArray
import org.json.JSONObject
import java.text.Normalizer
import java.util.UUID

internal data class Tender(val method:String,val value:String,val reference:String="")
internal val zippleMethods=listOf("cash","mtn_momo","orange_money","bank","card")
internal fun tenderBody(cash:String,order:String,total:Long,rows:List<Tender>,request:String):JSONObject{
    require(cash.isNotBlank()&&order.isNotBlank()&&request.isNotBlank()&&total in 1L..2147483647L&&rows.size in 1..5)
    var remaining=total
    val methods=mutableSetOf<String>()
    val entries=JSONArray()
    rows.forEach{row->
        require(row.method in zippleMethods&&methods.add(row.method))
        val amount=row.value.toLong()
        require(amount in 1..remaining)
        remaining-=amount
        val ref=row.reference.trim()
        require(row.method=="cash"||ref.length in 4..160)
        entries.put(JSONObject().put("amount_xaf",amount).put("method",row.method)
            .put("reference",if(row.method=="cash")JSONObject.NULL else ref))
    }
    require(remaining==0L)
    val data=if(rows.size==1)entries.getJSONObject(0) else JSONObject().put("tenders",entries)
    return data.put("cash_id",cash).put("order_id",order).put("request_id",request)
}

// User-selected receipt only. Never a payment decision or a sender authentication.
internal fun receiptReference(raw:String,method:String,amount:Long):String?{
    if(raw.length !in 12..2048||amount<=0)return null
    val text=Normalizer.normalize(raw,Normalizer.Form.NFD).replace(Regex("\\p{M}+"),"").lowercase().trim().replace(Regex("\\s+")," ")
    if(Regex("\\b(pin|otp|password|secret)\\b").containsMatchIn(text))return null
    val ref:String
    val value:String
    when(method){
        "mtn_momo"->{
            val match=Regex("""^(?:vous avez recu|you have received) ([0-9][0-9 .,]*)\s*(?:xaf|fcfa) (?:de|from) .+?\([0-9]{9,15}\) (?:sur votre compte mobile money|to your mobile money account) (?:a|at) \d{4}-\d\d-\d\d \d\d:\d\d:\d\d""").find(text)?:return null
            value=match.groupValues[1]
            ref=Regex("""(?:financial transaction id|identifiant de transaction financiere)\s*:\s*([a-z0-9-]+)""").findAll(text).singleOrNull()?.groupValues?.get(1)?:return null
        }
        "orange_money"->{
            val match=Regex("""^payment de [0-9]{9,15} .+? par [0-9]{9,15} .+? reussi[.]? informations detaillees: id transaction:\s*([a-z0-9.]+),\s*montant transaction:\s*([0-9][0-9 .,]*)\s*fcfa\b""").find(text)?:return null
            if(text.indexOf("id transaction:")!=text.lastIndexOf("id transaction:"))return null
            ref=match.groupValues[1]
            value=match.groupValues[2]
        }
        else->return null
    }
    if(!Regex("""(?:\d+|[1-9]\d{0,2}([ .,])\d{3}(?:\1\d{3})*)""").matches(value.trim()))return null
    if(value.filter(Char::isDigit).toLongOrNull()!=amount)return null
    return ref.uppercase().filter(Char::isLetterOrDigit).takeIf{it.length in 5..120}
}

@Composable internal fun ReceiptInput(method:String,amount:Long?,en:Boolean,accept:(String)->Unit){
    var open by remember{mutableStateOf(false)}
    var sms by remember{mutableStateOf("")}
    var consent by remember{mutableStateOf(false)}
    var failed by remember{mutableStateOf(false)}
    fun t(fr:String,eng:String)=if(en)eng else fr
    TextButton(onClick={open=!open;sms="";consent=false;failed=false}){Text(if(open)t("Fermer","Close") else t("Lire un SMS marchand","Read a merchant SMS"))}
    if(!open)return
    Text(t("Collez uniquement le reçu marchand, sans code secret. Vérifiez le compte et le crédit reçu.","Paste only the merchant receipt, without a PIN. Verify the account and credit."))
    OutlinedTextField(sms,{sms=it;failed=false;consent=false},maxLines=4,label={Text(t("SMS marchand","Merchant SMS"))})
    Row{Checkbox(consent,{consent=it});Text(t("J’autorise la lecture locale de ce SMS.","I consent to processing this message on this device."))}
    OutlinedButton(enabled=consent&&amount!=null&&sms.isNotBlank(),onClick={
        val ref=receiptReference(sms,method,amount?:0L)
        sms="";consent=false;failed=ref==null
        if(ref!=null){accept(ref);open=false}
    }){Text(t("Comparer et reprendre la référence","Match and copy reference"))}
    if(failed)Text(t("Reçu ou montant différent. Vérifiez le paiement.","Receipt or amount mismatch. Check payment."),color=MaterialTheme.colorScheme.error)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable internal fun SalePayment(session:Session,site:String,cash:String,order:String,number:String,total:Long,en:Boolean,
    enabled:Boolean,close:()->Unit,submit:(suspend ()->Unit)->Unit,record:suspend(String,JSONObject)->Unit){
    val context=LocalContext.current
    val vault=remember{SessionVault(context)}
    val id=financeKey(session,site,"sale/$order")
    var pending by remember{mutableStateOf<JSONObject?>(null)}
    var ready by remember{mutableStateOf(false)}
    var error by remember{mutableStateOf(false)}
    var confirmed by remember{mutableStateOf(false)}
    var rows by remember{mutableStateOf(listOf(Tender("cash",total.toString())))}
    var request by remember{mutableStateOf(UUID.randomUUID().toString())}
    val frozen=pending!=null
    fun t(fr:String,eng:String)=if(en)eng else fr
    val labels=listOf(t("Espèces","Cash"),"MTN MoMo","Orange Money",t("Banque","Bank"),t("Carte","Card"))
    LaunchedEffect(id){
        try{
            val encoded=withContext(Dispatchers.IO){vault.readFinance(id)}
            if(encoded!=null){
                val body=JSONObject(encoded)
                check(body.getString("order_id")==order&&body.getString("cash_id")==cash)
                request=body.getString("request_id")
                val arr=body.optJSONArray("tenders")?:JSONArray().put(body)
                rows=List(arr.length()){val line=arr.getJSONObject(it);Tender(line.getString("method"),line.getString("amount_xaf"),if(line.isNull("reference"))"" else line.getString("reference"))}
                tenderBody(cash,order,total,rows,request)
                pending=body
            }
            ready=true
        }catch(e:CancellationException){throw e}catch(_:Exception){error=true}
    }
    ModalBottomSheet(onDismissRequest=close,sheetState=rememberModalBottomSheetState(skipPartiallyExpanded=true)){
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal=20.dp).imePadding(),verticalArrangement=Arrangement.spacedBy(10.dp)){
            DiningAmount(t("Commande","Order")+" #"+number,total)
            if(error)Text(t("Reprise impossible. Vérifiez le journal de caisse avant de continuer.","Cannot resume. Check the cash ledger first."))
            else if(!ready)LinearProgressIndicator()
            else{
                if(frozen)Text(t("Envoi précédent à vérifier. La reprise conserve la même référence.","Previous submission unresolved. Retry uses the same reference."))
                val edit=enabled&&!frozen
                fun change(i:Int,v:Tender){confirmed=false;rows=rows.toMutableList().also{it[i]=v}}
                rows.forEachIndexed{i,r->key(i,r.method){
                    val methods=zippleMethods.zip(labels).filter{it.first==r.method||rows.none{line->line.method==it.first}}
                    DiningFilterRail(methods,r.method,edit){change(i,r.copy(method=it,reference=""))}
                    if(rows.size>1)OutlinedTextField(r.value,{v->if(v.all(Char::isDigit)&&v.length<=10)change(i,r.copy(value=v,reference=""))},
                        label={Text(labels[zippleMethods.indexOf(r.method)]+" · FCFA")},enabled=edit,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number))
                    if(r.method!="cash"){
                        OutlinedTextField(r.reference,{change(i,r.copy(reference=it.take(160)))},enabled=edit,singleLine=true,label={Text(t("Référence","Reference"))})
                        if(edit&&r.method in listOf("mtn_momo","orange_money"))ReceiptInput(r.method,r.value.toLongOrNull(),en){change(i,r.copy(reference=it))}
                    }
                    if(edit&&rows.size>1)TextButton(onClick={
                        val kept=rows.filterIndexed{index,_->index!=i}
                        rows=if(kept.size==1)listOf(kept.first().copy(value=total.toString(),reference="")) else kept
                        confirmed=false
                    }){Text(t("Retirer ce moyen","Remove method"))}
                }}
                val remaining=total-rows.sumOf{it.value.toLongOrNull()?:0L}
                if(edit&&rows.size<5)OutlinedButton(onClick={
                    val next=zippleMethods.first{m->rows.none{it.method==m}}
                    rows=rows+Tender(next,if(remaining>0)remaining.toString() else "")
                    confirmed=false
                }){Text(t("Ajouter un moyen de paiement","Add payment method"))}
                if(rows.size>1)Text((if(remaining<0)t("En trop","Excess") else t("Reste à répartir","Unallocated"))+" · "+kotlin.math.abs(remaining)+" FCFA")
                val body=runCatching{tenderBody(cash,order,total,rows,request)}.getOrNull()
                Row{Checkbox(confirmed,{confirmed=it},enabled=enabled&&body!=null);Text(t("J’ai vérifié les règlements reçus pour cette commande.","I verified the payments received for this order."))}
                Button(modifier=Modifier.fillMaxWidth(),enabled=enabled&&body!=null&&confirmed,onClick={
                    val data=pending?:body?:return@Button
                    if(!confirmed)return@Button
                    confirmed=false
                    submit{
                        check(session.permits(site))
                        withContext(Dispatchers.IO){vault.saveFinance(id,data.toString())}
                        pending=data
                        try{
                            record(if(data.has("tenders"))"cash_record_mixed" else "cash_record",data)
                        }catch(rejected:ZippleHttpException){
                            // Only a definite payload rejection permits correction. Keep ambiguous retries frozen.
                            if(rejected.status==400){
                                withContext(NonCancellable+Dispatchers.IO){vault.clearFinance(id)}
                                request=UUID.randomUUID().toString()
                                pending=null
                            }
                            throw rejected
                        }
                        withContext(NonCancellable+Dispatchers.IO){vault.clearFinance(id)}
                        close()
                    }
                }){Text(if(frozen)t("Reprendre l’envoi","Retry submission") else t("Confirmer le règlement reçu","Confirm payment received"))}
            }
            Spacer(Modifier.height(20.dp))
        }
    }
}
