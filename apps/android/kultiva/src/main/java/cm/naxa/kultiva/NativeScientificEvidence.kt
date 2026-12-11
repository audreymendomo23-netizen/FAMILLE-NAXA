package cm.naxa.kultiva
import android.content.Context
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.text.Normalizer
import java.util.Locale

object NativeScientificEvidence {
 val consumers=listOf("Doctor IA","Coach IA","Academy","Laboratoire","Farm Twin","Experts","Bibliothèque")
 private val stop="le la les un une des du de et en pour dans sur au aux avec par est ce qui que quoi comment quel quelle the a an of and in to for on with is are how what which".split(" ").toSet()
 private fun terms(s:String)=Normalizer.normalize(s.lowercase(Locale.ROOT),Normalizer.Form.NFD).replace(Regex("\\p{M}+"),"").split(Regex("[^a-z0-9]+")).filter{it.length>=2&&it !in stop}
 data class Hit(val id:String,val title:String,val doi:String,val excerpt:String,val attribution:String,val score:Int)
 fun search(pack:JSONObject,q:String,consumer:String):List<Hit>{
  if(q.isBlank()||q.length>300||consumer !in consumers||pack.optInt("schema")!=1||pack.opt("scientificValidation")!=false||pack.opt("adviceAuthorized")!=false||pack.opt("generationEnabled")!=false)return emptyList()
  val words=terms(q).toSet();if(words.isEmpty())return emptyList()
  val phrase=" "+terms(q).joinToString(" ")+" ";val uris=mutableSetOf<String>();val labels=pack.getJSONArray("labels")
  for(i in 0 until labels.length()){val n=labels.getJSONObject(i);val ls=n.getJSONArray("labels");for(j in 0 until ls.length()){val k=terms(ls.getJSONObject(j).getString("label")).joinToString(" ");if(k.isNotEmpty()&&phrase.contains(" "+k+" "))uris.add(n.getString("uri"))}}
  val sources=pack.getJSONArray("sources");val fragments=pack.getJSONArray("fragments");val ranked=mutableListOf<Hit>()
  for(i in 0 until fragments.length()){val f=fragments.getJSONObject(i);val s=sources.getJSONObject(f.getInt("source"));val doi=s.getString("doi");if(!Regex("10\\.\\d{4,9}/\\S+").matches(doi))continue
   val t=f.getString("text");val title=s.getString("title");val ts=terms(title+" "+f.getString("section")+" "+t).toSet();val a=f.getJSONArray("agrovoc");val score=words.count{it in ts}+2*(0 until a.length()).count{a.getString(it) in uris}
   if(score>0){val authors=s.getJSONArray("authors");ranked.add(Hit(f.getString("id"),title,doi,t,(0 until authors.length()).joinToString(", "){authors.getString(it)}+" · "+s.getString("license"),score))}
  }
  val seen=mutableMapOf<String,Int>();return ranked.sortedWith(compareByDescending<Hit>{it.score}.thenBy{it.id}).filter{val n=seen[it.doi]?:0;if(n>=2)false else {seen[it.doi]=n+1;true}}.take(6)
 }
 private var cached:JSONObject?=null
 @Synchronized fun load(context:Context):JSONObject {cached?.let{return it};return context.assets.open("evidence.json").bufferedReader().use{JSONObject(it.readText())}.also{cached=it}}
}
@Composable fun ScientificEvidencePanel(fixedContext:String?=null){
 val context=LocalContext.current;var question by remember{mutableStateOf("")};var selected by remember{mutableStateOf(fixedContext?:"Bibliothèque")};var expanded by remember{mutableStateOf(false)}
 var submitted by remember{mutableStateOf<Pair<String,String>?>(null)};var hits by remember{mutableStateOf(emptyList<NativeScientificEvidence.Hit>())};var status by remember{mutableStateOf("")}
 LaunchedEffect(submitted){val request=submitted?:return@LaunchedEffect;status="Recherche…";hits=emptyList();try{hits=withContext(Dispatchers.IO){NativeScientificEvidence.search(NativeScientificEvidence.load(context),request.first,request.second)};status=if(hits.isEmpty())"Aucune preuve trouvée. Aucun conseil automatique." else ""}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){status="Corpus scientifique indisponible."}}
 Card{Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){Text((fixedContext?:"Bibliothèque")+" — preuves scientifiques",style=MaterialTheme.typography.titleLarge);Text("Extraits de recherche. Revue indépendante requise, aucun conseil ou diagnostic automatique.")
 if(fixedContext==null)Box{OutlinedButton(onClick={expanded=true}){Text(selected)};DropdownMenu(expanded=expanded,onDismissRequest={expanded=false}){NativeScientificEvidence.consumers.forEach{n->DropdownMenuItem(text={Text(n)},onClick={selected=n;expanded=false})}}}
 OutlinedTextField(question,{question=it.take(300)},label={Text("Question scientifique")});Button(enabled=question.isNotBlank(),onClick={submitted=question to selected}){Text("Rechercher les preuves")};if(status.isNotBlank())Text(status)
 hits.distinctBy{it.doi}.take(3).forEachIndexed{i,h->HorizontalDivider();Text("[${i+1}] "+h.title,style=MaterialTheme.typography.titleMedium);Text(h.excerpt);Text("https://doi.org/"+h.doi);Text(h.attribution);Text("Extrait original — revue indépendante requise")}
 }}
}
