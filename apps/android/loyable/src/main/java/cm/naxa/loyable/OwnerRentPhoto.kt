package cm.naxa.loyable
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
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
 val month=YearMonth.now(ZoneId.of("Africa/Douala")).toString()
 val amount=runCatching{
  val d=requireNotNull(data)
  fun rows(k:String):List<JSONObject>{val a=d.getJSONArray(k);return (0 until a.length()).map{a.getJSONObject(it)}}
  val ids=rows("units").map{it.getString("id")}.toSet()
  val ls=rows("leases").filter{it.getString("unit_id") in ids}.map{it.getString("id")}.toSet()
  val ds=rows("dues").filter{it.getString("lease_id") in ls}.map{it.getString("id")}.toSet()
  allocatedOwnerRent(rows("payments"),ds,month)
 }.getOrNull()
 val label=when(locale){"en"->"Collected rent";"ar"->"الإيجارات المحصلة";"ff-CM"->"Njoɓdi keɓaaɗi";else->"Loyers encaissés"}
 val scope=when(locale){"en"->"All sites";"ar"->"جميع المواقع";"ff-CM"->"Nokkuuji fuu";else->"Tous les sites"}
 val status=when(locale){"en"->if(busy)"Loading…" else "Information unavailable";"ar"->if(busy)"جار التحميل…" else "المعلومات غير متاحة";"ff-CM"->if(busy)"Nana loowa…" else "Heɓotaako";else->if(busy)"Chargement…" else "Informations indisponibles"}
 Box(Modifier.fillMaxWidth().heightIn(min=190.dp).clip(RoundedCornerShape(16.dp)).background(Color(0xFF102966))){
  Image(painterResource(R.drawable.loyable_owner_facade),contentDescription=null,modifier=Modifier.matchParentSize(),contentScale=ContentScale.Crop)
  Box(Modifier.matchParentSize().background(Color(0xFF102966).copy(alpha=.60f)))
  Column(Modifier.fillMaxWidth().align(Alignment.BottomStart).padding(22.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text("$month · $scope",color=Color.White,style=MaterialTheme.typography.labelMedium)
   Text(label,color=Color.White,style=MaterialTheme.typography.titleMedium)
   val text=amount?.let{java.text.NumberFormat.getIntegerInstance(java.util.Locale.forLanguageTag(if(locale=="ff-CM")"fr-CM" else locale)).format(it)+" FCFA"}?:"—"
   Text(text,color=Color.White,style=MaterialTheme.typography.headlineLarge)
   if(amount==null)Text(status,color=Color.White,style=MaterialTheme.typography.bodySmall)
  }
 }
}
