package cm.naxa.zipple

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Xml
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.*
import org.json.JSONObject
import org.xmlpull.v1.XmlPullParser
import java.io.*
import java.security.MessageDigest
import java.time.LocalDate
import java.util.zip.ZipInputStream

internal const val dsfPortal="https://teledeclaration-dgi.cm/?d=DSF"
private const val xlsx="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
internal fun ByteArray.dsfDigest()=MessageDigest.getInstance("SHA-256").digest(this).joinToString(""){"%02x".format(it)}
internal fun dsfOriginal(ctx:Context,regime:String):ByteArray{
    val sha=when(regime){
        "Normal"->"62ab79a85e4e8fc0681c0be3a3b20dbb31304e8eeb28dd2b6e2eae43a26e220a"
        "SMT"->"ae9715e11e629ba3212f3a9215a8875d51d64488f4457bd7e06a44e085ba8204"
        else->error("regime")
    }
    return ctx.assets.open("dsf/DSF_${regime}_VEROUILLE-09-03-2021.xlsx").use{it.readBytes()}.also{require(it.dsfDigest()==sha)}
}
private fun InputStream.bounded(limit:Int):ByteArray{
    val sink=ByteArrayOutputStream()
    val buf=ByteArray(16384)
    while(true){
        val n=read(buf)
        if(n<0)return sink.toByteArray()
        require(n<=limit-sink.size())
        sink.write(buf,0,n)
    }
}
internal data class SheetIndex(val names:List<String>,val cells:Int,val errors:Int)
internal fun inspectWorkbook(bytes:ByteArray):SheetIndex{
    val names=mutableListOf<String>()
    val files=mutableSetOf<String>()
    var budget=64*1024*1024
    var cells=0
    var errors=0
    var sheets=0
    val sheet=Regex("xl/worksheets/sheet[0-9]+[.]xml")
    ZipInputStream(bytes.inputStream()).use{zip->
        while(true){
            val name=zip.nextEntry?.name?:break
            require(files.add(name)&&files.size<=1024&&(!name.endsWith(".bin",true)||name.startsWith("xl/printerSettings/"))&&!name.startsWith("xl/externalLinks/"))
            val raw=zip.bounded(budget)
            budget-=raw.size
            val isSheet=sheet.matches(name)
            if(!isSheet&&name!="xl/workbook.xml")continue
            if(isSheet)sheets++
            val parser=Xml.newPullParser()
            parser.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL,false)
            parser.setInput(raw.inputStream(),null)
            var formula=false
            while(parser.nextToken()!=XmlPullParser.END_DOCUMENT){
                require(parser.eventType!=XmlPullParser.DOCDECL)
                if(parser.eventType!=XmlPullParser.START_TAG)continue
                when(parser.name){
                    "sheet"->if(!isSheet)names.add(requireNotNull(parser.getAttributeValue(null,"name")))
                    "c"->{formula=false;if(parser.getAttributeValue(null,"t")=="e")errors++}
                    "f"->formula=true
                    "v","is"->if(isSheet&&!formula)cells++
                }
            }
        }
    }
    require(sheets==names.size&&sheets>0&&"xl/styles.xml" in files)
    return SheetIndex(names,cells,errors)
}
internal fun dsfReview(original:ByteArray,filled:ByteArray):String{
    require(!original.contentEquals(filled))
    val base=inspectWorkbook(original)
    val draft=inspectWorkbook(filled)
    require(base.names==draft.names&&draft.cells>base.cells&&draft.errors==0)
    return filled.dsfDigest()
}
internal fun canPrepareDsf(session:Session,site:String)=session.role=="promoteur"&&session.permits(site)
internal fun financeKey(session:Session,site:String,kind:String)=listOf(session.organization,session.member,site,kind).joinToString("|"){it.length.toString()+":"+it}.toByteArray().dsfDigest()

@Composable internal fun DsfPanel(session:Session,site:String,en:Boolean,call:suspend(String,JSONObject)->Any?){
    if(!canPrepareDsf(session,site))return
    fun t(fr:String,eng:String)=if(en)eng else fr
    val ctx=LocalContext.current
    val scope=rememberCoroutineScope()
    val vault=remember{SessionVault(ctx)}
    var year by remember{mutableStateOf((LocalDate.now().year-1).toString())}
    var regime by remember{mutableStateOf("Normal")}
    var busy by remember{mutableStateOf(false)}
    val valid=year.matches(Regex("[1-9][0-9]{3}"))
    Text(t("Déclaration statistique et fiscale","Statistical and tax return"),style=MaterialTheme.typography.headlineSmall)
    Text(session.sites.first{it.id==site}.name)
    OutlinedTextField(year,{year=it.filter(Char::isDigit).take(4)},enabled=!busy,label={Text(t("Exercice","Year"))},singleLine=true)
    DiningFilterRail(listOf("Normal" to "Normal","SMT" to "SMT"),regime,!busy){regime=it}
    if(!valid)return
    val id=financeKey(session,site,"dsf/$year/$regime")
    key(id){
        var record by remember{mutableStateOf(JSONObject())}
        var ready by remember{mutableStateOf(false)}
        var annex by remember{mutableStateOf("")}
        var receipt by remember{mutableStateOf("")}
        var checked by remember{mutableStateOf(false)}
        var notice by remember{mutableStateOf("")}
        LaunchedEffect(id){
            try{
                val saved=withContext(Dispatchers.IO){vault.readFinance(id)}
                if(saved!=null)record=JSONObject(saved)
                annex=record.optString("annex")
                receipt=record.optString("receipt")
                ready=true
            }catch(e:CancellationException){throw e}catch(_:Exception){notice=t("Dossier local illisible.","Cannot read local file.")}
        }
        fun task(ok:String,block:suspend()->Unit){
            if(busy||!ready)return
            busy=true
            notice=""
            scope.launch{
                try{check(canPrepareDsf(session,site));block();notice=ok}
                catch(e:CancellationException){throw e}
                catch(_:Exception){notice=t("Opération non terminée. Vérifiez le fichier, le régime et vos accès.","Could not complete. Check file, regime and access.")}
                finally{busy=false}
            }
        }
        suspend fun save(next:JSONObject){
            check(canPrepareDsf(session,site))
            withContext(Dispatchers.IO){vault.saveFinance(id,next.toString())}
            record=next
        }
        val export=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument(xlsx)){uri->
            if(uri!=null)task(t("Modèle vierge enregistré.","Blank template saved.")){
                withContext(Dispatchers.IO){
                    val bytes=dsfOriginal(ctx,regime)
                    checkNotNull(ctx.contentResolver.openOutputStream(uri,"wt")).use{it.write(bytes)}
                }
            }
        }
        val review=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->
            if(uri!=null)task(t("Structure contrôlée. Vérifiez les montants et annexes.","Structure checked. Review figures and annexes.")){
                val hash=withContext(Dispatchers.IO){
                    val bytes=checkNotNull(ctx.contentResolver.openInputStream(uri)).use{it.bounded(6*1024*1024)}
                    dsfReview(dsfOriginal(ctx,regime),bytes)
                }
                save(JSONObject(record.toString()).put("hash",hash).put("annex",annex))
                checked=false
            }
        }
        val enabled=ready&&!busy
        val frozen=record.has("receipt")
        Text(t("1 · Préparer les annexes","1 · Prepare schedules"),style=MaterialTheme.typography.titleMedium)
        val values=record.optJSONObject("ledger")
        OutlinedButton(enabled=enabled&&!frozen,onClick={task(t("État de gestion chargé.","Management statement loaded.")){
            val source=call("ledger_statement",JSONObject().put("from","$year-01-01").put("to","$year-12-31")) as JSONObject
            val summary=JSONObject()
            for(field in listOf("assets_xaf","liabilities_xaf","equity_xaf","revenue_xaf","expenses_xaf","result_xaf","pending_sources","unclassified","closed_through")){
                if(!source.isNull(field))summary.put(field,source.get(field))
            }
            require(summary.has("result_xaf"))
            save(JSONObject().put("ledger",summary).put("annex",annex))
            checked=false
        }}){Text(t("Charger la comptabilité de janvier à décembre","Load January–December accounts"))}
        if(values!=null){
            for((field,label) in listOf("assets_xaf" to t("Actifs","Assets"),"liabilities_xaf" to t("Dettes","Liabilities"),"equity_xaf" to t("Capitaux propres","Equity"),"revenue_xaf" to t("Produits","Revenue"),"expenses_xaf" to t("Charges","Expenses"),"result_xaf" to t("Résultat","Result"))){
                Text(label+" · "+(values.optString(field).toLongOrNull()?.let{"$it FCFA"}?:"—"))
            }
            if(values.optString("closed_through")<"$year-12-31"||values.optInt("pending_sources",-1)!=0||values.optInt("unclassified",-1)!=0)
                Text(t("Données provisoires ou incomplètes.","Provisional or incomplete data."),color=MaterialTheme.colorScheme.error)
        }
        OutlinedTextField(annex,{annex=it.take(4000);checked=false},enabled=enabled&&!frozen,label={Text(t("Annexes et corrections","Schedules and adjustments"))},modifier=Modifier.fillMaxWidth())
        OutlinedButton(enabled=enabled&&!frozen&&annex!=record.optString("annex"),onClick={task(t("Brouillon enregistré sur cet appareil.","Draft saved on this device.")){
            save(JSONObject(record.toString()).apply{put("annex",annex);remove("hash")})
        }}){Text(t("Enregistrer le brouillon","Save draft"))}
        Text(t("2 · Compléter le classeur","2 · Complete workbook"),style=MaterialTheme.typography.titleMedium)
        Text(t("Modèle du 09/03/2021. Vérifiez la version de l’exercice sur le portail. Reportez les montants dans Excel.","Template dated 9 March 2021. Check the year on the portal. Enter the figures in Excel."))
        OutlinedButton(enabled=enabled,onClick={export.launch("DSF_${regime}_${year}_vierge.xlsx")}){Text(t("Enregistrer le modèle vierge","Save blank template"))}
        OutlinedButton(enabled=enabled&&!frozen,onClick={review.launch(arrayOf(xlsx))}){Text(t("Contrôler le classeur rempli","Check completed workbook"))}
        Text(t("3 · Dépôt manuel et accusé","3 · Manual filing and receipt"),style=MaterialTheme.typography.titleMedium)
        Button(enabled=enabled,onClick={runCatching{ctx.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(dsfPortal)))}.onFailure{notice=t("Navigateur indisponible.","Browser unavailable.")}}){Text(t("Consulter mes déclarations DGI","View my DGI returns"))}
        Text(t("Le dépôt se fait sur le portail. ZIPPLE ne transmet aucun fichier.","File on the portal. ZIPPLE sends no file."))
        if(record.has("hash")){
            Text(t("Classeur contrôlé","Checked file")+" · "+record.getString("hash").take(12))
            if(frozen)Text(t("Accusé saisi sur cet appareil","Receipt entered on this device")+" · "+record.getString("receipt"))
            else{
                Row{Checkbox(checked,{checked=it},enabled=enabled);Text(t("J’ai vérifié l’établissement, l’exercice et l’accusé sur le portail.","I checked the venue, year and receipt on the portal."))}
                OutlinedTextField(receipt,{receipt=it.take(120)},enabled=enabled,label={Text(t("Référence de l’accusé DGI","DGI receipt reference"))})
                Button(enabled=enabled&&checked&&receipt.isNotBlank()&&annex==record.optString("annex"),onClick={task(t("Référence enregistrée localement.","Reference saved locally.")){
                    save(JSONObject(record.toString()).put("receipt",receipt.trim()))
                }}){Text(t("Conserver la référence","Save reference"))}
            }
        }
        if(busy)LinearProgressIndicator(Modifier.fillMaxWidth())
        if(notice.isNotEmpty())Text(notice)
    }
}
