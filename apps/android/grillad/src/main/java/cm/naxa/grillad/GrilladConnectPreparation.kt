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

internal data class GrilladPreparationAllocation(val item:String,val qty:Long)
internal data class GrilladPreparationGroup(val primary:String,val qty:Long,val revision:Int,val sides:List<GrilladPreparationAllocation>)
internal fun grilladPreparationGroups(lines:List<GrilladPreparationAllocation>,groups:List<GrilladPreparationGroup>):List<GrilladPreparationGroup>?{
 if(groups.isEmpty()||groups.size>10||lines.isEmpty()||lines.size>20||lines.map{it.item}.distinct().size!=lines.size||lines.any{it.item.isBlank()||it.qty !in 1L..1000L})return null
 val primaryIds=groups.map{it.primary}.toSet()
 val totals=mutableMapOf<String,Long>();var refs=0
 for(g in groups){
  refs+=1+g.sides.size
  if(refs>20||g.primary.isBlank()||g.qty !in 1L..1000L||g.revision<1||g.sides.size>19||g.sides.map{it.item}.distinct().size!=g.sides.size||g.sides.any{it.item.isBlank()||it.item in primaryIds||it.qty !in 1L..1000L})return null
  totals[g.primary]=(totals[g.primary]?:0L)+g.qty
  g.sides.forEach{a->totals[a.item]=(totals[a.item]?:0L)+a.qty}
 }
 if(groups.groupBy{it.primary}.values.any{it.map{g->g.revision}.distinct().size!=1})return null
 return groups.takeIf{totals==lines.associate{l->l.item to l.qty}}
}

@Composable internal fun GrilladConnectPreparation(order:JSONObject,tr:(String)->String){
 val lines=rows(order.optJSONArray("lines"))
 val configs=rows(order.optJSONArray("compositions"))
 val raw=configs.singleOrNull()
 val sides=raw?.optJSONArray("sides")
 val group=if(raw!=null&&sides!=null)grilladPreparationComposition(lines.map{it.optString("item")},raw.optString("primary_item"),(0 until sides.length()).map{sides.optString(it)},raw.optInt("revision",-1)) else null
 val byId=lines.associateBy{it.optString("item")}
 val hasAllocations=configs.any{it.has("allocations")||it.has("quantity")}
 val allocated=if(hasAllocations&&configs.all{it.optJSONArray("allocations")!=null})grilladPreparationGroups(
  lines.map{GrilladPreparationAllocation(it.optString("item"),it.optString("qty").toLongOrNull()?:0L)},
  configs.map{c->GrilladPreparationGroup(c.optString("primary_item"),c.optString("quantity").toLongOrNull()?:0L,c.optInt("revision",-1),rows(c.optJSONArray("allocations")).map{GrilladPreparationAllocation(it.optString("item"),it.optString("qty").toLongOrNull()?:0L)})}
 ) else null
 if(allocated!=null){
  Column(Modifier.fillMaxWidth().testTag("grillad.connect.composition"),verticalArrangement=Arrangement.spacedBy(6.dp)){
   allocated.forEachIndexed{index,g->
    if(index>0)HorizontalDivider()
    Text(tr("Composition client")+" "+(index+1),style=MaterialTheme.typography.titleMedium)
    Text(tr("Grillade principale"),style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
    byId[g.primary]?.let{GrilladConnectPreparationLine(it,tr,g.qty.toString())}
    if(g.sides.isNotEmpty()){
     Text(tr("Garnitures associées"),style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
     g.sides.forEach{a->byId[a.item]?.let{GrilladConnectPreparationLine(it,tr,a.qty.toString())}}
    }
    Text(tr("Version de composition")+" : "+g.revision,style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant)
   }
  }
 }else if(group!=null&&!hasAllocations){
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

@Composable private fun GrilladConnectPreparationLine(line:JSONObject,tr:(String)->String,allocatedQty:String?=null){
 Text(line.optString("name")+" × "+(allocatedQty?:line.optString("qty")),style=MaterialTheme.typography.bodyLarge)
 val attrs=line.optJSONObject("attributes")
 grilladVariantFields.forEach{(k,label)->attrs?.optString(k)?.takeIf{it.isNotBlank()}?.let{Text(tr(label)+" : "+it,style=MaterialTheme.typography.bodySmall)}}
}
