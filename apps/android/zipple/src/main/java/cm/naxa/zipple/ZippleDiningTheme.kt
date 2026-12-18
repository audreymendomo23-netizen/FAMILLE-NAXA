package cm.naxa.zipple
import androidx.compose.animation.core.animateFloat

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.unit.*

internal object DiningInk {
    val white = Color.White
    val night = Color(0xFF0E224D)
    val sale = Color(0xFFF56202)
    val ice = Color(0xFFE8EFFA)
    val info = Color(0xFF3478D4)
    val confirmed = Color(0xFF21854D)
    val pending = Color(0xFFEFB43D)
    val alert = Color(0xFFD94343)
    val slate = Color(0xFF64748B)
    val ink = Color(0xFF101828)

    fun scheme(dark:Boolean) = if (dark) darkColorScheme(
        primary=Color(0xFFBDD2FF), onPrimary=night,
        primaryContainer=Color(0xFF20385B), onPrimaryContainer=ice,
        secondary=Color(0xFFFFB68D), onSecondary=ink,
        secondaryContainer=Color(0xFF633017), onSecondaryContainer=Color(0xFFFFDBC7),
        tertiary=Color(0xFF91DFAE), onTertiary=ink,
        background=Color(0xFF081326), surface=Color(0xFF0D1B33),
        onBackground=white,onSurface=white, surfaceVariant=Color(0xFF20334D),
        onSurfaceVariant=Color(0xFFD2DFEF),error=Color(0xFFFFB4AC)
    ) else lightColorScheme(
        primary=night,onPrimary=white,primaryContainer=ice,onPrimaryContainer=night,
        secondary=sale,onSecondary=ink,secondaryContainer=Color(0xFFFFE3D2),onSecondaryContainer=ink,
        tertiary=Color(0xFF176B3D),onTertiary=white,
        background=white,onBackground=ink,surface=white,onSurface=ink,
        surfaceVariant=ice,onSurfaceVariant=Color(0xFF40516B),
        surfaceContainer=white,surfaceContainerLow=Color(0xFFF5F8FD),
        surfaceContainerHigh=ice,surfaceContainerHighest=ice,
        outline=slate,outlineVariant=Color(0xFFCFD9E9),error=Color(0xFFB5262B)
    )
}

private val family = FontFamily(Font(R.font.manrope_regular),Font(R.font.manrope_bold,FontWeight.Bold))
internal val diningType = Typography().run {
    copy(
        displayLarge=displayLarge.copy(fontFamily=family),
        displayMedium=displayMedium.copy(fontFamily=family),
        displaySmall=displaySmall.copy(fontFamily=family),
        headlineLarge=headlineLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold),
        headlineMedium=headlineMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold),
        headlineSmall=headlineSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold),
        titleLarge=titleLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold),
        titleMedium=titleMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold),
        titleSmall=titleSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold),
        bodyLarge=bodyLarge.copy(fontFamily=family),bodyMedium=bodyMedium.copy(fontFamily=family),
        bodySmall=bodySmall.copy(fontFamily=family),labelLarge=labelLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold),
        labelMedium=labelMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold),labelSmall=labelSmall.copy(fontFamily=family)
    )
}

@Composable internal fun DiningAmount(label:String,value:Long?,modifier:Modifier=Modifier) {
    Surface(modifier.fillMaxWidth(),shape=RoundedCornerShape(22.dp),color=DiningInk.night,contentColor=Color.White){
        Column(Modifier.padding(18.dp).semantics(mergeDescendants=true){}){
            Text(label,style=MaterialTheme.typography.labelLarge,color=DiningInk.ice)
            Text(value?.let{"$it FCFA"}?:"—",style=MaterialTheme.typography.headlineMedium)
        }
    }
}

@Composable internal fun DiningFilterRail(options:List<Pair<String,String>>,selected:String,enabled:Boolean=true,choose:(String)->Unit){
    val haptic=LocalHapticFeedback.current
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(8.dp)){
        options.forEach{(id,label)->
            val active=id==selected
            val tint by animateColorAsState(if(active)MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant,tween(180),label="filter")
            Surface(onClick={if(!active){haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove);choose(id)}},
                enabled=enabled,shape=RoundedCornerShape(28.dp),color=tint,
                contentColor=if(active)MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                modifier=Modifier.heightIn(min=48.dp).semantics{this.selected=active}){
                Box(Modifier.padding(horizontal=16.dp,vertical=12.dp),contentAlignment=Alignment.Center){
                    Text((if(active)"✓ " else "")+label,style=MaterialTheme.typography.labelLarge)
                }
            }
        }
    }
}

@Composable internal fun DiningQuantity(name:String,price:Long?,count:Int,limit:Int,enabled:Boolean,en:Boolean,change:(Int)->Unit){
    val feedback=LocalHapticFeedback.current
    val minus=if(en)"Remove one" else "Retirer une portion"
    val plus=if(en)"Add one" else "Ajouter une portion"
    @Composable fun step(delta:Int,label:String){
        FilledTonalIconButton(enabled=enabled&&(if(delta<0)count>0 else count<limit),onClick={
            feedback.performHapticFeedback(HapticFeedbackType.TextHandleMove)
            change(count+delta)
        },modifier=Modifier.size(48.dp).semantics{contentDescription="$label · $name"}){
            Text(if(delta<0)"−" else "+",style=MaterialTheme.typography.titleLarge)
        }
    }
    Column(Modifier.fillMaxWidth()){
        Text(name,style=MaterialTheme.typography.titleMedium)
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
            Text(price?.let{"$it FCFA"}?:"—",Modifier.weight(1f),style=MaterialTheme.typography.bodyLarge)
            step(-1,minus)
            Text(count.toString(),Modifier.padding(horizontal=10.dp).semantics{liveRegion=LiveRegionMode.Polite},style=MaterialTheme.typography.titleMedium)
            step(1,plus)
        }
        HorizontalDivider()
    }
}

@Composable internal fun DiningStationCounts(lines:List<org.json.JSONObject>,en:Boolean,select:(String)->Unit){
    val counts=listOf(Triple("received",if(en)"Received" else "Reçues",DiningInk.pending),
        Triple("preparing",if(en)"Preparing" else "En préparation",DiningInk.info),
        Triple("ready",if(en)"Ready" else "Prêtes",DiningInk.confirmed))
    val sizes=counts.map{entry->lines.count{it.optString("state")==entry.first}}
    val peak=sizes.maxOrNull()?.coerceAtLeast(1)?:1
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(6.dp)){
        counts.forEachIndexed{i,(id,label,color)->
            val ratio by androidx.compose.animation.core.animateFloatAsState(sizes[i].toFloat()/peak,tween(220),label="post-count")
            Row(Modifier.fillMaxWidth().clickable{select(id)}.heightIn(min=52.dp).padding(vertical=6.dp),
                verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)){
                Text(label,Modifier.weight(1.2f),style=MaterialTheme.typography.labelLarge)
                Box(Modifier.weight(1f)){
                    Box(Modifier.fillMaxWidth(ratio.coerceIn(0f,1f)).height(10.dp).background(color,RoundedCornerShape(6.dp)))
                }
                Text(sizes[i].toString(),style=MaterialTheme.typography.titleLarge)
            }
        }
    }
}

@Composable internal fun DiningRating(row:org.json.JSONObject,en:Boolean) {
    val label=row.optString("post_label",row.optString("post"))
    val count=row.optString("review_count").toIntOrNull()
    val pct=row.optString("satisfaction_pct").toFloatOrNull()?.takeIf{it in 0f..100f}
    val average=row.optString("average_rating").toDoubleOrNull()?.takeIf{it in 0.0..5.0}
    Column(Modifier.fillMaxWidth().padding(vertical=8.dp).semantics(mergeDescendants=true){},verticalArrangement=Arrangement.spacedBy(6.dp)){
        Text(label,style=MaterialTheme.typography.titleMedium)
        Text(listOfNotNull(average?.let{"$it / 5"},count?.let{if(en)"$it reviews" else "$it avis"}).joinToString(" · ").ifBlank{"—"})
        if(count==null||count<10||!row.optBoolean("sufficient_sample")){
            Text(if(en)"Insufficient sample" else "Échantillon insuffisant")
        }else if(pct!=null){
            val ratio by androidx.compose.animation.core.animateFloatAsState(pct/100f,tween(280),label="rating")
            Text(if(en)"Satisfaction · $pct%" else "Satisfaction · $pct %",style=MaterialTheme.typography.titleLarge)
            LinearProgressIndicator(progress={ratio},modifier=Modifier.fillMaxWidth().clearAndSetSemantics{},color=MaterialTheme.colorScheme.primary)
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable internal fun DiningTables(tables:List<org.json.JSONObject>,en:Boolean,chosen:String,enabled:Boolean,select:(org.json.JSONObject)->Unit){
    if(tables.isEmpty()){
        Text(if(en)"No tables in this room" else "Aucune table dans cette salle")
        return
    }
    FlowRow(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(10.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
        tables.forEach{table->
            val active=table.optString("id")==chosen
            val seats=table.optString("seats").toIntOrNull()
            Surface(onClick={select(table)},enabled=enabled,shape=RoundedCornerShape(18.dp),
                color=if(active)MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant,
                modifier=Modifier.widthIn(min=100.dp,max=200.dp).heightIn(min=80.dp).semantics{selected=active}){
                Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
                    Text((if(active)"✓ " else "")+table.optString("label"),style=MaterialTheme.typography.titleMedium)
                    if(seats!=null)Text(if(en)"$seats seats" else "$seats places",style=MaterialTheme.typography.bodyMedium)
                }
            }
        }
    }
}

@Composable internal fun DiningLoading(en:Boolean){
    val transition=androidx.compose.animation.core.rememberInfiniteTransition(label="loading")
    val shimmer by transition.animateFloat(initialValue=-1f,targetValue=1f,
        animationSpec=androidx.compose.animation.core.infiniteRepeatable(tween(1500,easing=androidx.compose.animation.core.LinearEasing)),label="shine")
    val surface=MaterialTheme.colorScheme.surfaceVariant
    val highlight=MaterialTheme.colorScheme.surface
    val label=if(en)"Loading" else "Chargement"
    Canvas(Modifier.fillMaxWidth().height(132.dp).semantics{contentDescription=label}){
        val shift=shimmer*size.width
        val brush=androidx.compose.ui.graphics.Brush.linearGradient(listOf(surface,highlight,surface),
            androidx.compose.ui.geometry.Offset(shift,0f),androidx.compose.ui.geometry.Offset(shift+size.width*.55f,size.height))
        repeat(3){i->
            drawRoundRect(brush,androidx.compose.ui.geometry.Offset(0f,i*44.dp.toPx()),
                androidx.compose.ui.geometry.Size(size.width*(1f-i*.16f),32.dp.toPx()),androidx.compose.ui.geometry.CornerRadius(10.dp.toPx()))
        }
    }
}
