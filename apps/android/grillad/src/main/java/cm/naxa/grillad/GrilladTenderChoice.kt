package cm.naxa.grillad
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.foundation.layout.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
@Composable internal fun GrilladTenderChoice(value:String,onChange:(String)->Unit)=GrilladTenderChoice(value,true,onChange=onChange)
@Composable internal fun GrilladTenderChoice(value:String,enabled:Boolean,tr:(String)->String={it},onChange:(String)->Unit){
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(6.dp)){
  Text(tr("Moyen de règlement déclaré"),style=MaterialTheme.typography.titleMedium)
  listOf("cash" to "Espèces","mtn_momo" to "MTN Mobile Money","orange_money" to "Orange Money").forEach{(k,label)->
   GrilladChoice(tr(label),value==k,enabled,{onChange(k)},Modifier.fillMaxWidth())
  }
 }
}
