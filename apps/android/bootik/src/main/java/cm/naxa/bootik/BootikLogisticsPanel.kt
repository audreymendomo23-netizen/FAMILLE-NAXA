package cm.naxa.bootik

import android.content.ContentResolver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import kotlin.math.roundToInt
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

private val labels=mapOf("bc" to "Bon de commande", "ba" to "Autorisation interne d’achat", "bl" to "Bon de livraison", "br" to "Bon de réception")
private val headerLabels=linkedMapOf("display_name" to "Nom de l’entreprise", "legal_form" to "Forme juridique (SARL, SA…)", "address" to "Siège social / adresse", "phone" to "Téléphone", "email" to "E-mail", "niu" to "NIU", "rccm" to "RCCM")
private fun jsonText(row:JSONObject,key:String)=if(row.isNull(key))"" else row.optString(key).trim()
private fun rows(data:JSONObject,key:String):List<JSONObject>{
 if(!data.has(key))return emptyList()
 val a=data.getJSONArray(key)
 return (0 until a.length()).map{a.getJSONObject(it)}
}
private fun uuid(value:String)=runCatching{UUID.fromString(value).toString()==value}.getOrDefault(false)
internal fun bootikLogisticsDocuments(order:String,response:JSONObject):List<JSONObject>{
 require(response.getString("order_id")==order)
 val docs=rows(response,"logistics_documents")
 docs.forEach{doc->
  require(doc.opt("fiscal")==false&&doc.getString("order_id")==order)
  require(doc.getString("document_type") in labels)
  require(jsonText(doc,"document_no").isNotBlank()&&jsonText(doc,"issued_at").isNotBlank())
  require(jsonText(doc,"item").isNotBlank()&&jsonText(doc,"unit").isNotBlank())
  require(doc.getString("quantity").toBigDecimalOrNull()?.signum()==1)
  doc.getJSONObject("issuer_header")
 }
 require(docs.map{it.getString("document_type") to it.getString("document_no")}.distinct().size==docs.size)
 return docs
}
private data class IssueChoice(val kind:String,val event:String?=null,val detail:String="")
private fun choices(loaded:JSONObject,docs:List<JSONObject>,canBuy:Boolean,orderState:String?):List<IssueChoice>{
 val out=mutableListOf<IssueChoice>()
 val kinds=docs.map{it.getString("document_type")}.toSet()
 if(loaded.has("logistics_documents")&&canBuy&&orderState in setOf("confirmed","partially_shipped","shipped","partially_delivered","delivered")){
  if("bc" !in kinds)out.add(IssueChoice("bc"))
  if("ba" !in kinds)out.add(IssueChoice("ba"))
 }
 val seen=docs.map{it.getString("document_type") to jsonText(it,"event_id")}.toSet()
 rows(loaded,"logistics_events").forEach{e->
  val kind=e.getString("document_type")
  val id=e.getString("event_id")
  require(kind in setOf("bl","br")&&uuid(id))
  if((kind to id) !in seen)out.add(IssueChoice(kind,id,jsonText(e,"quantity")+" · "+jsonText(e,"created_at").take(10)))
 }
 return out.distinctBy{it.kind to it.event}
}

private const val maxLogoBytes=12*1024
private fun prepareBootikLogo(resolver:ContentResolver,uri:Uri):String{
 val raw=requireNotNull(resolver.openInputStream(uri)).use{stream->
  val out=ByteArrayOutputStream()
  val buf=ByteArray(8192)
  while(true){val n=stream.read(buf);if(n<0)break;require(out.size()+n<=2*1024*1024);out.write(buf,0,n)}
  out.toByteArray()
 }
 val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
 BitmapFactory.decodeByteArray(raw,0,raw.size,bounds)
 require(bounds.outWidth in 1..8192&&bounds.outHeight in 1..8192)
 require(bounds.outMimeType in setOf("image/png","image/jpeg","image/webp"))
 var sample=1
 while(maxOf(bounds.outWidth,bounds.outHeight)/sample>768)sample*=2
 val opts=BitmapFactory.Options().apply{inSampleSize=sample}
 val image=requireNotNull(BitmapFactory.decodeByteArray(raw,0,raw.size,opts))
 try{
  var side=minOf(384,maxOf(image.width,image.height))
  while(side>0){
   val ratio=side.toFloat()/maxOf(image.width,image.height)
   val bitmap=Bitmap.createScaledBitmap(image,(image.width*ratio).roundToInt().coerceAtLeast(1),(image.height*ratio).roundToInt().coerceAtLeast(1),true)
   val out=ByteArrayOutputStream()
   try{check(bitmap.compress(Bitmap.CompressFormat.PNG,100,out))}
   finally{if(bitmap!==image)bitmap.recycle()}
   if(out.size()<=maxLogoBytes)return Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP)
   side=(side*0.65).toInt()
  }
 }finally{image.recycle()}
 error("Logo non compatible")
}
@Composable private fun BootikLogo(logo:String){
 val bitmap=remember(logo){
  if(logo.isEmpty()||logo.length>maxLogoBytes*4/3)null else runCatching{
   val bytes=Base64.decode(logo,Base64.DEFAULT);require(bytes.size<=maxLogoBytes)
   val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
   BitmapFactory.decodeByteArray(bytes,0,bytes.size,bounds)
   require(bounds.outMimeType=="image/png"&&bounds.outWidth in 1..384&&bounds.outHeight in 1..384)
   BitmapFactory.decodeByteArray(bytes,0,bytes.size)?.asImageBitmap()
  }.getOrNull()
 }
 bitmap?.let{Image(it,contentDescription="Logo de l’entreprise",modifier=Modifier.sizeIn(maxWidth=112.dp,maxHeight=64.dp))}
}

@Composable internal fun BootikLogisticsPanel(api:BootikApi,session:BootikSession,site:String,activity:String,order:String,supplier:Boolean,orderState:String?){
 val scope=rememberCoroutineScope()
 var loaded by remember{mutableStateOf<JSONObject?>(null)}
 var busy by remember{mutableStateOf(false)}
 var message by remember{mutableStateOf("")}
 var preview by remember{mutableStateOf<JSONObject?>(null)}
 var confirmation by remember{mutableStateOf<IssueChoice?>(null)}
 var retry by remember{mutableStateOf<Pair<IssueChoice,String>?>(null)}
 val export=rememberBootikBusinessPdfExport(onError={message="Impossible d’exporter ce bon."})
 suspend fun load(){
  val fresh=api.networkDeliveryDocument(session,site,activity,"order-documents",JSONObject().put("order_id",order))
  val docs=bootikLogisticsDocuments(order,fresh)
  choices(fresh,docs,!supplier&&session.role=="promoteur",orderState)
  deliveryDocuments(order,fresh)
  loaded=fresh
 }
 fun run(block:suspend ()->Unit){
  if(busy)return
  busy=true;message=""
  scope.launch{try{block()}catch(e:CancellationException){throw e}
   catch(_:Exception){message="Opération non confirmée. Vérifiez vos droits ou réessayez."}
   finally{busy=false}}
 }
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  OutlinedButton(enabled=!busy,onClick={run{load()}},modifier=Modifier.testTag("bootik-logistics-load")){
   Text(if(busy)"Chargement des pièces…" else "Consulter les pièces de livraison")
  }
  loaded?.let{data->
   val docs=bootikLogisticsDocuments(order,data)
   val old=deliveryDocuments(order,data)
   old.proofQuantity?.let{Text("Quantité réceptionnée attestée : $it")}
   old.documentNumber?.let{Text("Document interne non fiscal n° $it · "+old.amount+" FCFA")}
   if(docs.isEmpty()&&old.documentNumber==null)Text("Aucun bon disponible à consulter.")
   docs.forEach{doc->
    val kind=doc.getString("document_type")
    val title=if(kind=="bc"&&jsonText(doc.getJSONObject("issuer_header"),"purchase_order_label")=="bon_achat")"Bon d’achat (commande)" else labels.getValue(kind)
    OutlinedButton(enabled=!busy,onClick={preview=doc},modifier=Modifier.testTag("bootik-logistics-open-"+kind)){
     Text("$title · "+doc.getString("document_no"))
    }
   }
   choices(data,docs,!supplier&&session.role=="promoteur",orderState).forEach{choice->
    val title=labels.getValue(choice.kind)
    OutlinedButton(enabled=!busy,onClick={confirmation=choice},modifier=Modifier.testTag("bootik-logistics-issue-"+choice.kind)){
     Text(listOf("Émettre : $title",choice.detail).filter{it.isNotBlank()}.joinToString(" · "))
    }
   }
  }
  if(message.isNotBlank())Text(message,modifier=Modifier.testTag("bootik-logistics-message"))
 }
 confirmation?.let{choice->
  AlertDialog(onDismissRequest={confirmation=null},title={Text(labels.getValue(choice.kind))},
   text={Text(if(choice.kind=="ba")"Autorisation interne d’achat. N’exécute aucun paiement et ne remplace pas le bon de commande." else "Ce bon non fiscal conservera les données de cette opération.")},
   confirmButton={TextButton(enabled=!busy,onClick={
    confirmation=null
    run{
     val saved=retry?.takeIf{it.first==choice}?:Pair(choice,UUID.randomUUID().toString())
     retry=saved
     val fields=JSONObject().put("order_id",order).put("document_type",choice.kind).put("request_id",saved.second)
     choice.event?.let{fields.put("event_id",it)}
     val result=api.networkDeliveryDocument(session,site,activity,"logistics-issue",fields)
     val doc=bootikLogisticsDocuments(order,JSONObject().put("order_id",order).put("logistics_documents",org.json.JSONArray().put(result))).single()
     require(doc.getString("document_type")==choice.kind&&jsonText(doc,"event_id")==choice.event.orEmpty())
     retry=null;preview=doc;message="Bon émis."
     try{load()}catch(e:CancellationException){throw e}catch(_:Exception){message="Bon émis. Actualisez pour le retrouver dans la liste."}
    }
   }){Text("Confirmer l’émission")}},
   dismissButton={TextButton(onClick={confirmation=null}){Text("Annuler")}})
 }
 preview?.let{doc->
  val kind=doc.getString("document_type")
  val title=if(kind=="bc"&&jsonText(doc.getJSONObject("issuer_header"),"purchase_order_label")=="bon_achat")"Bon d’achat (commande)" else labels.getValue(kind)
  AlertDialog(onDismissRequest={preview=null},title={Text(title)},text={
   Column(Modifier.verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(4.dp)){
    Text("N° "+doc.getString("document_no")+" · "+doc.getString("issued_at").take(10))
    val header=doc.getJSONObject("issuer_header")
    BootikLogo(jsonText(header,"logo_base64"))
    headerLabels.forEach{(key,label)->jsonText(header,key).takeIf{it.isNotBlank()}?.let{value->Text("$label : $value")}}
    Text(doc.getString("item")+" · "+doc.getString("quantity")+" "+doc.getString("unit"))
    Text("Document non fiscal")
   }
  },confirmButton={TextButton(onClick={export(doc)},modifier=Modifier.testTag("bootik-logistics-export")){Text("Exporter en PDF")}},
   dismissButton={TextButton(onClick={preview=null}){Text("Fermer")}})
 }
}

@Composable internal fun BootikLogisticsHeader(api:BootikApi,session:BootikSession,site:String,activity:String){
 if(session.role!="promoteur")return
 val scope=rememberCoroutineScope()
 var profile by remember{mutableStateOf<JSONObject?>(null)}
 var fields by remember{mutableStateOf(emptyMap<String,String>())}
 var usePurchaseAlias by remember{mutableStateOf(false)}
 var logo by remember{mutableStateOf("")}
 val resolver=LocalContext.current.contentResolver
 var busy by remember{mutableStateOf(false)}
 var message by remember{mutableStateOf("")}
 fun apply(response:JSONObject){
  val header=response.getJSONObject("header")
  fields=headerLabels.keys.associateWith{jsonText(header,it)}
  usePurchaseAlias=jsonText(header,"purchase_order_label")=="bon_achat"
  logo=jsonText(header,"logo_base64")
  profile=header
 }
 fun run(block:suspend ()->Unit){
  if(busy)return
  busy=true;message=""
  scope.launch{try{block()}catch(e:CancellationException){throw e}
   catch(_:Exception){message="Configuration non confirmée. Réessayez."}
   finally{busy=false}}
 }
 val logoPicker=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->
  if(uri!=null)run{logo=withContext(Dispatchers.IO){prepareBootikLogo(resolver,uri)}}
 }
 Text("En-tête de l’entreprise",style=MaterialTheme.typography.titleMedium)
 Text("Ces renseignements sont facultatifs et ne bloquent pas vos opérations. Les bons déjà émis conservent leur en-tête.")
 OutlinedButton(enabled=!busy,onClick={run{apply(api.networkDeliveryDocument(session,site,activity,"document-profile-read"))}},
  modifier=Modifier.testTag("bootik-logistics-header-read")){Text(if(profile==null)"Configurer l’en-tête" else "Recharger l’en-tête")}
 if(profile!=null){
  BootikLogo(logo)
  OutlinedButton(enabled=!busy,onClick={logoPicker.launch(arrayOf("image/png","image/jpeg","image/webp"))},modifier=Modifier.testTag("bootik-logistics-logo-pick")){Text("Choisir un logo")}
  if(logo.isNotBlank())TextButton(enabled=!busy,onClick={logo=""}){Text("Retirer le logo")}
  headerLabels.forEach{(key,label)->
   OutlinedTextField(value=fields[key].orEmpty(),onValueChange={fields=fields+(key to it.take(if(key=="address")240 else 120))},enabled=!busy,
    label={Text(label)},modifier=Modifier.fillMaxWidth().testTag("bootik-logistics-header-"+key))
  }
  Text("Libellé du bon de commande")
  listOf(false to "Bon de commande",true to "Bon d’achat (même commande)").forEach{(alias,label)->
   FilterChip(selected=usePurchaseAlias==alias,onClick={usePurchaseAlias=alias},enabled=!busy,label={Text(label)})
  }
  Button(enabled=!busy,onClick={run{
   val header=JSONObject().put("purchase_order_label",if(usePurchaseAlias)"bon_achat" else "bon_commande")
   if(logo.isNotBlank())header.put("logo_base64",logo)
   fields.forEach{(key,value)->header.put(key,value.trim())}
   apply(api.networkDeliveryDocument(session,site,activity,"document-profile-save",JSONObject().put("header",header)))
   message="En-tête enregistré."
  }},modifier=Modifier.testTag("bootik-logistics-header-save")){Text("Enregistrer l’en-tête")}
 }
 if(message.isNotBlank())Text(message)
}
