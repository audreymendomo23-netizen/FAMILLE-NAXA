package cm.naxa.grillad
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import org.json.JSONObject

internal fun grilladIndicativeTotal(quantity:String,unit:Long?):Long? {
 val q=quantity.toLongOrNull()?:return null
 if(q<0||unit==null||unit<0)return null
 if(unit!=0L&&q>Long.MAX_VALUE/unit)return null
 return q*unit
}
@Composable internal fun GrilladOperationAmount(label:String,value:String){
 Surface(Modifier.fillMaxWidth(),shape=MaterialTheme.shapes.extraLarge,color=GrilladAtelier.burgundy,contentColor=Color.White){
  Column(Modifier.padding(18.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text(label,style=MaterialTheme.typography.labelLarge)
   Text(value,style=MaterialTheme.typography.headlineLarge)
  }
 }
}
internal fun grilladQuantityLabel(item:JSONObject,key:String):String =
 if(!item.has(key)||item.isNull(key))"—" else item.optString(key).ifBlank{"—"}
@Composable internal fun GrilladPreparationSnapshot(item:JSONObject,tr:(String)->String){
 val colors=MaterialTheme.colorScheme
 Surface(Modifier.fillMaxWidth(),shape=MaterialTheme.shapes.large,color=colors.surfaceContainerLow){
  Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
   Text(item.optString("name"),style=MaterialTheme.typography.titleLarge)
   GrilladComparableBars(tr("Quantités"),listOf(GrilladBarDatum(tr("Préparé"),grilladReadNonnegative(item,"prepared")),GrilladBarDatum(tr("Vendu"),grilladReadNonnegative(item,"sold")),GrilladBarDatum(tr("Restant"),grilladReadNonnegative(item,"remaining"))),tr=tr)
  }
 }
}
