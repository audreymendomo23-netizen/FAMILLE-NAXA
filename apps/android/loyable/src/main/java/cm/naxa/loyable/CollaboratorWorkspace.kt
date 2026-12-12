package cm.naxa.loyable

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.dp

/** Navigation only: the existing panels still enforce their own authorizations. */
@Composable internal fun CollaboratorWorkspace(api:LoyableAuth,s:NativeSession,locale:String,legacyLocale:String=locale){
 val manager=s.role=="manager"
 if(!manager&&s.role!="associate")return
 val labels=when(locale){
  "en"->listOf("Workspace","Receipts","Services")
  "ar"->listOf("المساحة","الإيصالات","الخدمات")
  "ff-CM"->listOf("Gollal","Seedeeji","Ballal")
  else->listOf("Mon espace","Quittances","Services")
 }
 val panels=if(manager)listOf("work","receipts","services") else listOf("work","services")
 var selected by remember(s.org,s.member,s.device,s.role){mutableStateOf("work")}
 val current=panels.indexOf(selected).coerceAtLeast(0)
 val focus=LocalFocusManager.current
 Column(Modifier.fillMaxWidth().testTag("collaborator-workspace"),verticalArrangement=Arrangement.spacedBy(8.dp)){
  TabRow(selectedTabIndex=current,modifier=Modifier.testTag("collaborator-tabs")){
   panels.forEachIndexed{i,id->
    val label=labels[when(id){"work"->0;"receipts"->1;else->2}]
    Tab(selected=i==current,onClick={if(id!=selected){focus.clearFocus(force=true);selected=id}},
     modifier=Modifier.heightIn(min=48.dp).testTag("collaborator-nav-"+id),text={Text(label)})
   }
  }
  // Each panel keeps its own in-memory draft, but hidden panels are not placed, focused or exposed.
  Layout(content={
   panels.forEachIndexed{i,id->key(id){
    Column(Modifier.fillMaxWidth().then(if(i==current)Modifier.testTag("collaborator-panel-"+id) else Modifier.clearAndSetSemantics{}),
     verticalArrangement=Arrangement.spacedBy(8.dp)){
     when(id){
      "work"->if(manager)ManagerPanel(api,s,legacyLocale) else AssociatePanel(api,s,legacyLocale)
      "receipts"->{ReceiptArchive(api,s,legacyLocale);ReceiptHistory(api,s,legacyLocale,storyVisible=i==current)}
      "services"->{LoyableTransverse(api,s,locale);B5Pages(api,s,locale)}
     }
    }
   }}
  },modifier=Modifier.fillMaxWidth()){measurables,constraints->
   val panel=measurables[current].measure(constraints)
   layout(panel.width,panel.height){panel.placeRelative(0,0)}
  }
 }
}
