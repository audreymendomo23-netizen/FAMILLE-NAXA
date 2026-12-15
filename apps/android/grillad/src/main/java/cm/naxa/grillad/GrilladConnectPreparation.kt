package cm.naxa.grillad

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import org.json.JSONObject

internal data class GrilladPreparationComposition(val primary:String,val sides:List<String>,val revision:Int)
internal fun grilladPreparationComposition(lineIds:List<String>,primary:String,sides:List<String>,revision:Int):GrilladPreparationComposition?{
 if(revision<1||primary.isBlank()||sides.any{it.isBlank()||it==primary}||sides.size>19||sides.distinct().size!=sides.size)return null
 if(lineIds.any{it.isBlank()}||lineIds.distinct().size!=lineIds.size||lineIds.toSet()!=(listOf(primary)+sides).toSet())return null
 return GrilladPreparationComposition(primary,sides,revision)
}

@Composable internal fun GrilladConnectPreparation(order:JSONObject,tr:(String)->String){
 val lines=rows(order.optJSONArray("lines"))
 val configs=rows(order.optJSONArray("compositions"))
 val raw=configs.singleOrNull()
 val sides=raw?.optJSONArray("sides")
 val group=if(raw!=null&&sides!=null)grilladPreparationComposition(lines.map{it.optString("item")},raw.optString("primary_item"),(0 until sides.length()).map{sides.optString(it)},raw.optInt("revision",-1)) else null
 val byId=lines.associateBy{it.optString("item")}
 if(group!=null){
  Column(Modifier.fillMaxWidth().testTag("grillad.connect.composition"),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text(tr("Composition client"),style=MaterialTheme.typography.titleMedium)
   Text(tr("Grillade principale"),style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
   byId[group.primary]?.let{GrilladConnectPreparationLine(it,tr)}
   if(group.sides.isNotEmpty()){
    HorizontalDivider()
    Text(tr("Garnitures associées"),style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
    group.sides.forEach{id->byId[id]?.let{GrilladConnectPreparationLine(it,tr)}}
   }
   Text(tr("Version de composition")+" : "+group.revision,style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
  }
 }else{
  if(configs.isNotEmpty())Text(tr("Association indisponible : vérifier les lignes de commande."),color=MaterialTheme.colorScheme.error,style=MaterialTheme.typography.bodySmall)
  lines.forEach{GrilladConnectPreparationLine(it,tr)}
 }
}

@Composable private fun GrilladConnectPreparationLine(line:JSONObject,tr:(String)->String){
 Text(line.optString("name")+" × "+line.optString("qty"),style=MaterialTheme.typography.bodyLarge)
 val attrs=line.optJSONObject("attributes")
 grilladVariantFields.forEach{(k,label)->attrs?.optString(k)?.takeIf{it.isNotBlank()}?.let{Text(tr(label)+" : "+it,style=MaterialTheme.typography.bodySmall)}}
}
