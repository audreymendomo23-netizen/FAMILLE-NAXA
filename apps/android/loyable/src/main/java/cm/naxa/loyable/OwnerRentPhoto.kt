package cm.naxa.loyable
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.animation.animateContentSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import org.json.JSONObject
import java.time.YearMonth
import java.time.ZoneId
import java.time.OffsetDateTime

internal fun allocatedOwnerRent(payments:List<JSONObject>,dueIds:Set<String>,month:String):Long =
 payments.filter{it.getString("due_id") in dueIds && runCatching{YearMonth.from(OffsetDateTime.parse(it.getString("confirmed_at")).atZoneSameInstant(ZoneId.of("Africa/Douala"))).toString()==month}.getOrDefault(false)}.sumOf{it.getLong("amount")}

@Composable internal fun OwnerRentPhoto(data:JSONObject?,locale:String,busy:Boolean){
 val palette=MaterialTheme.colorScheme
 val heroColor=palette.primaryContainer
 val heroText=palette.onPrimaryContainer
 val month=YearMonth.now(ZoneId.of("Africa/Douala")).toString()
 val amount=runCatching{
  val d=requireNotNull(data)
  fun rows(k:String):List<JSONObject>{val a=d.getJSONArray(k);return (0 until a.length()).map{a.getJSONObject(it)}}
  val ids=rows("units").map{it.getString("id")}.toSet()
  val ls=rows("leases").filter{it.getString("unit_id") in ids}.map{it.getString("id")}.toSet()
  val ds=rows("dues").filter{it.getString("lease_id") in ls}.map{it.getString("id")}.toSet()
  allocatedOwnerRent(rows("payments"),ds,month)
 }.getOrNull()
 val progress=runCatching{
  val d=requireNotNull(data)
  fun rows(k:String):List<JSONObject>{val a=d.getJSONArray(k);return (0 until a.length()).map{a.getJSONObject(it)}}
  val unitIds=rows("units").map{it.getString("id")}.toSet()
  val leaseIds=rows("leases").filter{it.getString("unit_id") in unitIds}.map{it.getString("id")}.toSet()
  val monthly=rows("dues").filter{it.getString("lease_id") in leaseIds&&it.getString("kind")=="rent"&&it.getString("due_on").take(7)==month}
  val expected=monthly.sumOf{it.getLong("amount")}
  val outstanding=monthly.sumOf{it.getLong("balance").coerceAtLeast(0L)}
  if(expected>0)((expected-outstanding).toDouble()/expected).toFloat().coerceIn(0f,1f) else null
 }.getOrNull()
 val label=when(locale){"en"->"Collected rent";"ar"->"الإيجارات المحصلة";"ff-CM"->"Njoɓdi keɓaaɗi";else->"Loyers encaissés"}
 val scope=when(locale){"en"->"All sites";"ar"->"جميع المواقع";"ff-CM"->"Nokkuuji fuu";else->"Tous les sites"}
 val status=when(locale){"en"->if(busy)"Loading…" else "Information unavailable";"ar"->if(busy)"جار التحميل…" else "المعلومات غير متاحة";"ff-CM"->if(busy)"Nana loowa…" else "Heɓotaako";else->if(busy)"Chargement…" else "Informations indisponibles"}
 if(busy&&data==null){LivingDashboardSkeleton();return}
 Column(Modifier.fillMaxWidth().animateContentSize(),verticalArrangement=Arrangement.spacedBy(10.dp)){
 Box(Modifier.fillMaxWidth().heightIn(min=190.dp).clip(RoundedCornerShape(24.dp)).background(heroColor)){
  Image(painterResource(R.drawable.loyable_owner_facade),contentDescription=null,modifier=Modifier.matchParentSize(),contentScale=ContentScale.Crop)
  Box(Modifier.matchParentSize().background(heroColor.copy(alpha=.94f)))
  Column(Modifier.fillMaxWidth().align(Alignment.BottomStart).padding(22.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text("$month · $scope",color=heroText,style=MaterialTheme.typography.labelMedium)
   Text(label,color=heroText,style=MaterialTheme.typography.titleMedium)
   val text=amount?.let{java.text.NumberFormat.getIntegerInstance(java.util.Locale.forLanguageTag(if(locale=="ff-CM")"fr-CM" else locale)).format(it)+" FCFA"}?:"—"
   Text(text,color=heroText,style=MaterialTheme.typography.headlineLarge)
   if(amount==null)Text(status,color=heroText,style=MaterialTheme.typography.bodySmall)
   if(progress!=null){
    LinearProgressIndicator(progress={progress},modifier=Modifier.fillMaxWidth(),color=palette.primary,trackColor=heroText.copy(alpha=.20f))
    Text(when(locale){"en"->"Monthly rent settled: ";"ar"->"الإيجار الشهري المسدد: ";"ff-CM"->"Njoɓdi lewru: ";else->"Échéances du mois soldées : "}+kotlin.math.round(progress*100).toInt()+" %",color=heroText,style=MaterialTheme.typography.labelMedium)
   }
  }
 }
 val labels=when(locale){
 "en"->listOf("Properties","Recorded leases")
 "ar"->listOf("العقارات","عقود الإيجار المسجلة")
 "ff-CM"->listOf("Cuudi","Konnguɗi")
 else->listOf("Logements","Baux enregistrés")
 }
 val values=listOf("units","leases").map{k->data?.optJSONArray(k)?.length()?.toString()?:"—"}
 Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(10.dp)){
  values.forEachIndexed{i,v->
   Surface(Modifier.weight(1f),shape=MaterialTheme.shapes.medium,color=MaterialTheme.colorScheme.secondaryContainer){
    Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
     Text(labels[i],style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.onSecondaryContainer)
     Text(v,style=MaterialTheme.typography.headlineMedium,color=MaterialTheme.colorScheme.onSecondaryContainer)
    }
   }
  }
 }
 }
}
