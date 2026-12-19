package cm.naxa.zipple

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.clearAndSetSemantics
import java.text.Normalizer

internal enum class ServiceArea(val fr:String,val en:String){
    SERVICE("Service et commandes","Service and orders"),
    MONEY("Caisse et justificatifs","Checkout and receipts"),
    MANAGEMENT("Gestion et résultats","Management and reports"),
    PEOPLE("Équipe et présence","Team and attendance"),
    ACCOUNT("Compte et assistance","Account and help")
}
internal fun ZippleRoute.area()=when(this){
    ZippleRoute.ORDERS,ZippleRoute.TABLES,ZippleRoute.FLOOR,ZippleRoute.STATIONS,
    ZippleRoute.SUPPORT,ZippleRoute.MISSIONS,ZippleRoute.DELIVERY->ServiceArea.SERVICE
    ZippleRoute.CASH,ZippleRoute.SPLIT,ZippleRoute.TABLE_BILL,ZippleRoute.CREDIT,
    ZippleRoute.DOCUMENTS,ZippleRoute.OFFLINE_REVIEW->ServiceArea.MONEY
    ZippleRoute.STOCK,ZippleRoute.ERP_WRITE,ZippleRoute.BULK3,ZippleRoute.PILOTAGE,
    ZippleRoute.CRM,ZippleRoute.OBJECTIVES,ZippleRoute.LOYALTY,ZippleRoute.CONNECTIONS->ServiceArea.MANAGEMENT
    ZippleRoute.ATTENDANCE,ZippleRoute.TEAM,ZippleRoute.PLANNING,ZippleRoute.TRAINING,
    ZippleRoute.HR,ZippleRoute.INCIDENTS->ServiceArea.PEOPLE
    ZippleRoute.PROFILE,ZippleRoute.NOTIFICATIONS,ZippleRoute.TICKETS,ZippleRoute.INTELLIGENCE,
    ZippleRoute.BILLING,ZippleRoute.HOME->ServiceArea.ACCOUNT
}

private val marks=Regex("\\p{M}+")
internal fun foldNavigation(s:String)=Normalizer.normalize(s.trim(),Normalizer.Form.NFD)
    .replace(marks,"").lowercase()

internal fun serviceDirectory(links:List<Pair<ZippleRoute,String>>,query:String,en:Boolean):Map<ServiceArea,List<Pair<ZippleRoute,String>>>{
    val text=foldNavigation(query)
    return links.distinctBy{it.first}.filter{(key,label)->
        val group=key.area()
        text.isBlank()||foldNavigation(label).contains(text)||foldNavigation(if(en)group.en else group.fr).contains(text)
    }.groupBy{it.first.area()}.toSortedMap()
}

@Composable internal fun ServiceDirectory(
    links:List<Pair<ZippleRoute,String>>,current:ZippleRoute,en:Boolean,open:(ZippleRoute)->Unit,
    account:@Composable ()->Unit
){
    var query by remember{mutableStateOf("")}
    var expanded by remember{mutableStateOf<ServiceArea?>(if(current==ZippleRoute.HOME)null else current.area())}
    val groups=remember(links,query,en){serviceDirectory(links,query,en)}
    Column(Modifier.fillMaxSize().padding(horizontal=14.dp)){
        Text("ZIPPLE",style=MaterialTheme.typography.headlineSmall,modifier=Modifier.padding(12.dp))
        OutlinedTextField(query,{query=it.take(80)},singleLine=true,keyboardOptions=androidx.compose.foundation.text.KeyboardOptions(imeAction=androidx.compose.ui.text.input.ImeAction.Done),modifier=Modifier.fillMaxWidth().testTag("service-search"),
            shape=MaterialTheme.shapes.extraLarge,label={Text(if(en)"Find a workspace" else "Rechercher un espace")},
            trailingIcon={if(query.isNotEmpty())TextButton(onClick={query=""}){Text(if(en)"Clear" else "Effacer")}})
        key(query.trim()){
            LazyColumn(Modifier.fillMaxWidth().weight(1f).testTag("service-directory"),contentPadding=PaddingValues(vertical=12.dp)){
                if(query.isBlank())item("account"){account()}
                if(groups.isEmpty())item{Text(if(en)"No matches" else "Aucun résultat",Modifier.padding(16.dp))}
                groups.forEach{(area,entries)->
                    val active=query.isNotBlank()||expanded==area||groups.size==1
                    item(area.name){
                        val title=if(en)area.en else area.fr
                        if(query.isBlank()&&groups.size>1){
                            NavigationDrawerItem(
                                label={Text(title,style=MaterialTheme.typography.titleSmall)},
                                selected=active,
                                icon={ZippleDestinationIcon(entries.first().first.id,active)},
                                badge={Text(if(active)"−" else "+")},
                                onClick={expanded=if(active)null else area},
                                modifier=Modifier.testTag("area-"+area.name))
                        }else Text(title,style=MaterialTheme.typography.labelLarge,modifier=Modifier.padding(12.dp))
                    }
                    if(active)items(entries,key={it.first.id}){(key,label)->
                        NavigationDrawerItem(label={Text(label)},selected=key==current,
                            icon={ZippleDestinationIcon(key.id,key==current)},
                            modifier=Modifier.padding(start=10.dp).testTag("open-"+key.id),
                            onClick={open(key)})
                    }
                }
            }
        }
    }
}

@Composable internal fun ProfessionalBar(links:List<Pair<ZippleRoute,String>>,current:ZippleRoute,en:Boolean,open:(ZippleRoute)->Unit){
    if(links.isEmpty())return
    BoxWithConstraints(Modifier.fillMaxWidth()){
    val cellWidth=maxWidth/links.size.toFloat()
    NavigationBar(windowInsets=WindowInsets(0,0,0,0),containerColor=MaterialTheme.colorScheme.surface){
        links.forEach{(key,label)->
            val active=current==key
            val short=when(key){
                ZippleRoute.MISSIONS->if(en)"Delivery" else "Missions"
                ZippleRoute.TEAM->if(en)"Team" else "Équipe"
                ZippleRoute.ATTENDANCE->if(en)"Clock in" else "Pointage"
                ZippleRoute.PILOTAGE->if(en)"Reports" else "Pilotage"
                ZippleRoute.TABLE_BILL->if(en)"Bills" else "Additions"
                ZippleRoute.SUPPORT->if(en)"Help" else "Demandes"
                ZippleRoute.NOTIFICATIONS->if(en)"Alerts" else "Alertes"
                ZippleRoute.STATIONS->if(en)"Prep" else "Prépa."
                ZippleRoute.ORDERS->if(en)"Orders" else "Commandes"
                else->label
            }
            NavigationBarItem(selected=active,onClick={open(key)},
                icon={ZippleDestinationIcon(key.id,active)},
                label={
                    Text(short,maxLines=1,softWrap=false,
                        style=MaterialTheme.typography.labelMedium,
                        letterSpacing=0.sp,
                        fontSize=if(cellWidth<86.dp&&short.length>=9)11.sp else 12.sp,
                        overflow=androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                        modifier=Modifier.wrapContentWidth(unbounded=true).widthIn(max=(cellWidth-4.dp).coerceAtLeast(0.dp))
                            .clearAndSetSemantics{contentDescription=label})
                },
                colors=NavigationBarItemDefaults.colors(indicatorColor=MaterialTheme.colorScheme.primary,selectedIconColor=MaterialTheme.colorScheme.onPrimary),
                modifier=Modifier.testTag("primary-"+key.id))
        }
    }
}
}

internal data class MenuEntry(val item:org.json.JSONObject,val normalized:String)
internal fun menuIndex(items:List<org.json.JSONObject>)=items.map{item->
    MenuEntry(item,foldNavigation(listOf("name","category","post").joinToString(" "){item.optString(it).takeUnless{v->v=="null"}.orEmpty()}))
}
internal fun menuMatches(index:List<MenuEntry>,search:String,category:String):List<org.json.JSONObject>{
    val words=foldNavigation(search).split(' ').filter{it.isNotBlank()}
    return index.asSequence().filter{entry->
        (category.isBlank()||entry.item.optString("category")==category)&&words.all{it in entry.normalized}
    }.map{it.item}.toList()
}
