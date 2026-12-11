package cm.naxa.campus237
import androidx.compose.material3.*
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import org.json.JSONObject

internal data class BookItemCondition(val condition:String="good",val annotated:Boolean=false,val missingPages:Boolean=false){
    init {require(condition in BookNativePolicy.conditions);require(!missingPages||condition=="damaged")}
    fun json(ref:String):JSONObject {require(BookNativePolicy.reference(ref));return bookArgs("catalogueId" to ref,"condition" to condition,"annotated" to annotated,"missingPages" to missingPages)}
    companion object {fun from(v:JSONObject)=BookItemCondition(v.getString("condition"),v.getBoolean("annotated"),v.getBoolean("missingPages"))}
}
internal fun bookConditionLabel(v:String,fr:Boolean)=when(v){"new"->if(fr)"Neuf" else "New";"very_good"->if(fr)"Très bon" else "Very good";"good"->if(fr)"Bon" else "Good";"acceptable"->if(fr)"Acceptable" else "Acceptable";"damaged"->if(fr)"Abîmé" else "Damaged";else->v}
@Composable
internal fun BookNativeChoice(label:String,value:String,choices:List<Pair<String,String>>,enabled:Boolean,tag:String=label,onSelect:(String)->Unit){
    var open by remember{mutableStateOf(false)}
    Column{
        Text(label)
        OutlinedButton(modifier=Modifier.testTag(tag),enabled=enabled&&choices.isNotEmpty(),onClick={open=true}){Text(choices.firstOrNull{it.first==value}?.second?:label)}
        DropdownMenu(expanded=open,onDismissRequest={open=false}){for((key,title) in choices)DropdownMenuItem(text={Text(title)},onClick={open=false;onSelect(key)})}
    }
}
