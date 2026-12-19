package cm.naxa.zipple
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.selectable
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.style.TextAlign
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.CancellationException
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
                    Canvas(Modifier.fillMaxWidth().height(10.dp)){
                        drawRoundRect(color,size=androidx.compose.ui.geometry.Size(size.width*ratio.coerceIn(0f,1f),size.height),
                            cornerRadius=androidx.compose.ui.geometry.CornerRadius(size.height/2))
                    }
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
    val shimmer by transition.animateFloat(initialValue=0f,targetValue=1f,
        animationSpec=androidx.compose.animation.core.infiniteRepeatable(tween(1500,easing=androidx.compose.animation.core.LinearEasing)),label="shine")
    val surface=MaterialTheme.colorScheme.surfaceVariant
    val highlight=MaterialTheme.colorScheme.surface
    val label=if(en)"Loading" else "Chargement"
    Canvas(Modifier.fillMaxWidth().height(132.dp).semantics{contentDescription=label}){
        val shift=(shimmer*1.55f-.55f)*size.width
        val brush=androidx.compose.ui.graphics.Brush.linearGradient(listOf(surface,highlight,surface),
            androidx.compose.ui.geometry.Offset(shift,0f),androidx.compose.ui.geometry.Offset(shift+size.width*.55f,size.height))
        repeat(3){i->
            drawRoundRect(brush,androidx.compose.ui.geometry.Offset(0f,i*44.dp.toPx()),
                androidx.compose.ui.geometry.Size(size.width*(1f-i*.16f),32.dp.toPx()),androidx.compose.ui.geometry.CornerRadius(10.dp.toPx()))
        }
    }
}

@Composable internal fun ServiceSwitch(page:String,count:Int,en:Boolean,change:(String)->Unit){
    val haptics=LocalHapticFeedback.current
    val options=listOf("menu" to if(en)"Menu" else "Carte",
        "cart" to (if(en)"Basket" else "Panier")+if(count>0)" · $count" else "",
        "tickets" to "Tickets")
    val index=options.indexOfFirst{it.first==page}.coerceAtLeast(0)
    val position by androidx.compose.animation.core.animateFloatAsState(index.toFloat(),tween(190),label="service")
    val track=MaterialTheme.colorScheme.surfaceVariant
    val pill=MaterialTheme.colorScheme.surface
    val large=LocalDensity.current.fontScale>=1.35f
    val interaction=remember{List(3){androidx.compose.foundation.interaction.MutableInteractionSource()}}
    // Only the drawing layer reads the animation. No subcomposition or text layout during travel.
    Row(Modifier.fillMaxWidth().selectableGroup().drawBehind{
        val corner=CornerRadius(26.dp.toPx())
        drawRoundRect(track,cornerRadius=corner)
        val inset=4.dp.toPx()
        val cell=(size.width-2*inset)/3f
        val at=if(layoutDirection==LayoutDirection.Rtl)2f-position else position
        val stretch=cell*.075f*kotlin.math.sin(Math.PI*(at%1f)).toFloat()
        val x=(inset+at*cell-stretch).coerceAtLeast(inset)
        val right=(inset+(at+1)*cell+stretch).coerceAtMost(size.width-inset)
        drawRoundRect(pill,Offset(x,inset),Size(right-x,size.height-2*inset),CornerRadius(22.dp.toPx()))
    }.padding(4.dp),verticalAlignment=Alignment.CenterVertically){
        options.forEachIndexed{i,(id,label)->
            val active=id==page
            Box(Modifier.weight(1f).heightIn(min=48.dp)
                .selectable(selected=active,role=Role.Tab,interactionSource=interaction[i],indication=null){
                    if(!active){haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove);change(id)}
                }.padding(horizontal=2.dp,vertical=6.dp),contentAlignment=Alignment.Center){
                Text(label,style=if(large)MaterialTheme.typography.labelMedium else MaterialTheme.typography.labelLarge,
                    textAlign=TextAlign.Center,color=if(active)MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable internal fun ServicePulse(label:String,part:Int,total:Int,detail:String){
    if(total<=0||part !in 0..total)return
    val fraction by androidx.compose.animation.core.animateFloatAsState(part.toFloat()/total,tween(280),label="activity")
    Surface(Modifier.fillMaxWidth().semantics(mergeDescendants=true){},shape=RoundedCornerShape(26.dp),color=DiningInk.night,contentColor=Color.White){
        Row(Modifier.padding(18.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(18.dp)){
            Box(Modifier.size(82.dp),contentAlignment=Alignment.Center){
                Canvas(Modifier.fillMaxSize().padding(6.dp)){
                    val ring=androidx.compose.ui.graphics.drawscope.Stroke(width=8.dp.toPx(),cap=androidx.compose.ui.graphics.StrokeCap.Round)
                    drawCircle(DiningInk.ice.copy(alpha=.2f),style=ring)
                    drawArc(DiningInk.sale,-90f,360f*fraction,false,style=ring)
                }
                Text("$part",style=MaterialTheme.typography.headlineSmall)
            }
            Column(Modifier.weight(1f)){
                Text(label,style=MaterialTheme.typography.titleMedium)
                Text(detail,style=MaterialTheme.typography.bodyMedium,color=DiningInk.ice)
            }
        }
    }
}

@Composable internal fun LineProgress(name:String,state:String,en:Boolean){
    val index=when(state){"received"->0;"preparing"->1;"ready"->2;"served"->3;else->-1}
    val status=when(index){
        0->if(en)"Received" else "Reçu"
        1->if(en)"Preparing" else "En préparation"
        2->if(en)"Ready" else "Prêt"
        3->if(en)"Served" else "Servi"
        else->state
    }
    val tint=when(index){0->DiningInk.pending;1->DiningInk.info;2->DiningInk.confirmed;else->MaterialTheme.colorScheme.primary}
    val base=MaterialTheme.colorScheme.surfaceVariant
    Column(Modifier.fillMaxWidth().semantics(mergeDescendants=true){},verticalArrangement=Arrangement.spacedBy(6.dp)){
        Text(name,style=MaterialTheme.typography.titleMedium)
        Text(status,style=MaterialTheme.typography.labelLarge)
        if(index>=0){
            val progress by androidx.compose.animation.core.animateFloatAsState(index+1f,tween(180),label="line")
            Canvas(Modifier.fillMaxWidth().height(6.dp)){
                val gap=5.dp.toPx()
                val segment=(size.width-gap*3)/4
                if(segment<=0)return@Canvas
                val corner=CornerRadius(size.height/2)
                repeat(4){i->
                    val start=Offset(i*(gap+segment),0f)
                    val fill=(progress-i).coerceIn(0f,1f)
                    if(fill<1)drawRoundRect(base,start,Size(segment,size.height),corner)
                    if(fill>0)drawRoundRect(tint,start,Size(segment*fill,size.height),corner)
                }
            }
        }
    }
}

internal fun venuePhoto(encoded:String):ImageBitmap? {
    if(encoded.length !in 24..349528)return null
    val raw=try{android.util.Base64.decode(encoded,android.util.Base64.NO_WRAP)}catch(_:IllegalArgumentException){return null}
    if(raw.size !in 16..262144)return null
    val bounds=android.graphics.BitmapFactory.Options().apply{inJustDecodeBounds=true}
    android.graphics.BitmapFactory.decodeByteArray(raw,0,raw.size,bounds)
    if(bounds.outMimeType!="image/jpeg"||bounds.outWidth !in 1..768||bounds.outHeight !in 1..432)return null
    return android.graphics.BitmapFactory.decodeByteArray(raw,0,raw.size)?.asImageBitmap()
}

@Composable internal fun VenueCover(api:ZippleBusiness,session:Session,site:String,online:Boolean,title:String,en:Boolean){
    key(session.token,site,session.member,session.role){
        var image by remember{mutableStateOf<ImageBitmap?>(null)}
        val permitted=session.permits(site)
        LaunchedEffect(online,permitted){
            if(!permitted||!online){image=null;return@LaunchedEffect}
            image=try{
                val projection=api.call(session,site,"site_design_read") as? org.json.JSONObject
                val encoded=projection?.optString("cover").orEmpty()
                withContext(Dispatchers.Default){venuePhoto(encoded)}.takeIf{session.permits(site)}
            }catch(cancel:CancellationException){throw cancel}catch(_:Exception){null}
        }
        ServiceCover(title,en,image.takeIf{permitted&&online})
    }
}

@Composable internal fun ServiceCover(title:String,en:Boolean,photo:ImageBitmap?=null){
    val height=(androidx.compose.ui.platform.LocalConfiguration.current.screenHeightDp*.32f).dp.coerceIn(140.dp,350.dp)
    Box(Modifier.fillMaxWidth().heightIn(min=height).clip(RoundedCornerShape(26.dp)),contentAlignment=Alignment.BottomStart){
        if(photo!=null)Image(photo,null,Modifier.matchParentSize(),contentScale=androidx.compose.ui.layout.ContentScale.Crop)
        else Image(androidx.compose.ui.res.painterResource(zippleHeroPhoto()),null,Modifier.matchParentSize(),contentScale=androidx.compose.ui.layout.ContentScale.Crop)
        Box(Modifier.matchParentSize().background(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(Color.Transparent,DiningInk.night.copy(alpha=.96f)))))
        Column(Modifier.padding(18.dp)){
            Text(if(photo==null){if(en)"Illustrative photo" else "Photo d’ambiance"}else if(en)"Venue photo" else "Photo de l’établissement",style=MaterialTheme.typography.labelSmall,color=DiningInk.ice)
            Text(title,style=MaterialTheme.typography.headlineMedium,color=Color.White)
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable internal fun ServicePoints(points:List<org.json.JSONObject>,selectedId:String,en:Boolean,choose:(String)->Unit){
    FlowRow(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
        points.forEach{point->
            val open=point.optString("session_id").let{it.isNotBlank()&&it!="null"}
            val id=point.optString("id")
            val active=selectedId==id
            Surface(onClick={choose(id)},shape=RoundedCornerShape(20.dp),
                color=if(active)MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant,
                modifier=Modifier.widthIn(min=130.dp,max=190.dp).semantics{selected=active}){
                Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
                    Text(point.optString("label"),style=MaterialTheme.typography.titleMedium)
                    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(6.dp)){
                        Spacer(Modifier.size(9.dp).background(if(open)DiningInk.pending else DiningInk.slate,RoundedCornerShape(9.dp)))
                        Text(if(open){if(en)"Session open" else "Session ouverte"}else{if(en)"No session" else "Sans session"},style=MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }
    }
}
