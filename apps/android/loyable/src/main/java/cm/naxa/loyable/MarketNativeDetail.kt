package cm.naxa.loyable

import android.content.Intent
import android.net.Uri
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.foundation.Image
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.background
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.text.style.TextOverflow
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.UUID

private fun decodeMarketPhoto(p:JSONObject,maxSide:Int):Bitmap?{
 if(p.optString("mime") !in setOf("image/jpeg","image/png"))return null
 val bytes=Base64.decode(p.getString("content"),Base64.DEFAULT)
 val size=BitmapFactory.Options().apply{inJustDecodeBounds=true}
 BitmapFactory.decodeByteArray(bytes,0,bytes.size,size)
 if(size.outWidth<=0||size.outHeight<=0)return null
 var sample=1
 while(maxOf(size.outWidth,size.outHeight)/sample>maxSide)sample*=2
 return BitmapFactory.decodeByteArray(bytes,0,bytes.size,BitmapFactory.Options().apply{inSampleSize=sample})
}
internal suspend fun readMarketCover(api:LoyableAuth,id:String):Bitmap?=withContext(Dispatchers.IO){
 try{
  val rows=api.marketPublicPhoto(id).getJSONArray("rows")
  if(rows.length()==0)null else decodeMarketPhoto(api.marketPublicPhoto(id,rows.getJSONObject(0).getString("id")),480)
 }catch(e:CancellationException){throw e}catch(_:Exception){null}
}

@Composable internal fun MarketNativeDetail(api:LoyableAuth,d:JSONObject,locale:String,onClose:()->Unit){
 MarketNativeDetail(api,d,locale,null,onClose=onClose)
}

@Composable internal fun MarketNativeDetail(api:LoyableAuth,d:JSONObject,locale:String,preview:Bitmap?,externalLauncher:((Intent)->Unit)?=null,onClose:()->Unit){
 val context=LocalContext.current
 val scope=rememberCoroutineScope()
 fun t(fr:String,en:String,ar:String)=when(locale){"en"->en;"ar"->ar;else->fr}
 var photos by remember{mutableStateOf<List<Bitmap>>(emptyList())}
 var photosFinished by remember{mutableStateOf(false)}
 var photoLoadFailed by remember{mutableStateOf(false)}
 var photoAttempt by remember{mutableIntStateOf(0)}
 var message by remember{mutableStateOf("")}
 var opened by remember{mutableStateOf(false)}
 var busy by remember{mutableStateOf(false)}
 var consent by remember{mutableStateOf(false)}
 var hours by remember{mutableStateOf(48)}
 var fields by remember{mutableStateOf(mapOf("rent" to d.optString("rent"),"advance_months" to d.optString("advance_months","1")))}
 var pending by remember{mutableStateOf<Pair<String,String>?>(null)}
 val id=d.getString("id")
 fun valOf(k:String)=if(d.isNull(k))"" else d.optString(k)
 fun launchIntent(intent:Intent){try{if(externalLauncher!=null)externalLauncher(intent) else context.startActivity(intent)}catch(_:Exception){message=t("Application indisponible.","Application unavailable.","التطبيق غير متاح")}}
 fun wa(number:String,body:String)=Uri.parse("https://wa.me/"+number.filter{it in '0'..'9'}+"?text="+Uri.encode(body))
 LaunchedEffect(id,photoAttempt){
  photosFinished=false
  photoLoadFailed=false
  val (loaded,failed)=withContext(Dispatchers.IO){try{
   val rows=api.marketPublicPhoto(id).getJSONArray("rows")
   val loadedPhotos=(0 until minOf(rows.length(),6)).mapNotNull{i->
    try{decodeMarketPhoto(api.marketPublicPhoto(id,rows.getJSONObject(i).getString("id")),1600)}
    catch(e:CancellationException){throw e}catch(_:Exception){null}
   }
   loadedPhotos to (rows.length()>0&&loadedPhotos.isEmpty())
  }catch(e:CancellationException){throw e}catch(_:Exception){emptyList<Bitmap>() to true}}
  photos=loaded
  photoLoadFailed=failed
  photosFinished=true
 }
 val cover=if(photosFinished)photos.firstOrNull() else preview
 val scroll=rememberScrollState()
 val configuration=LocalConfiguration.current
 val density=LocalDensity.current
 // Keep the primary price visible on compact phones without sacrificing the edge-to-edge photo or touch targets.
 val heroHeight=livingHeroHeightDp(configuration.screenHeightDp).dp
 val motion=livingMotionEnabled()
 val statusPx=WindowInsets.statusBars.getTop(density)
 val onPhoto=cover!=null&&scroll.value<(with(density){heroHeight.roundToPx()}-statusPx).coerceAtLeast(0)
 val window=(LocalView.current.parent as? DialogWindowProvider)?.window
 val background=MaterialTheme.colorScheme.background
 val lightBars=background.luminance()>.5f
 SideEffect{
  window?.let{w->
   @Suppress("DEPRECATION")
   w.statusBarColor=android.graphics.Color.TRANSPARENT
   if(android.os.Build.VERSION.SDK_INT>=29)w.isStatusBarContrastEnforced=false
   val bars=WindowCompat.getInsetsController(w,w.decorView)
   bars.isAppearanceLightStatusBars=lightBars&&!onPhoto
   bars.isAppearanceLightNavigationBars=lightBars
  }
 }
 var optionsOpen by remember(id){mutableStateOf(false)}
 val link=marketCanonicalLink(id)
 val shareLabel=t("Partager sur WhatsApp","Share on WhatsApp","مشاركة عبر واتساب")
 val share:(String)->Unit={url->launchIntent(Intent(Intent.ACTION_VIEW,wa("",d.optString("title")+" · "+d.optString("rent")+" FCFA · "+d.optString("city")+" "+d.optString("neighborhood")+"\n"+url)))}
 val backLabel=t("Retour aux annonces","Back to listings","العودة إلى الإعلانات")
 val optionsLabel=t("Actions de l’annonce","Listing actions","إجراءات الإعلان")
 val infoLabel=t("Voir les informations","View listing details","عرض معلومات الإعلان")
 @Composable fun controls(overImage:Boolean){
  Row(Modifier.fillMaxWidth().statusBarsPadding().windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal)).padding(horizontal=10.dp,vertical=4.dp),
   horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically){
   val tone=if(overImage)Color.White.copy(alpha=.92f) else MaterialTheme.colorScheme.surface
   val iconInk=if(overImage)Color(0xFF13294D) else MaterialTheme.colorScheme.onSurface
   Surface(shape=MaterialTheme.shapes.medium,color=tone,contentColor=iconInk){
    IconButton(onClick=onClose,modifier=Modifier.size(48.dp).testTag("living-market-hero-back").semantics{contentDescription=backLabel}){Text("‹",style=MaterialTheme.typography.headlineSmall)}
   }
   Box{
    Surface(shape=MaterialTheme.shapes.medium,color=tone,contentColor=iconInk){
     IconButton(onClick={optionsOpen=true},modifier=Modifier.size(48.dp).testTag("living-market-hero-options").semantics{contentDescription=optionsLabel}){Text("⋮",style=MaterialTheme.typography.titleLarge)}
    }
    DropdownMenu(expanded=optionsOpen,onDismissRequest={optionsOpen=false}){
     if(link!=null)DropdownMenuItem(text={Text(shareLabel)},onClick={optionsOpen=false;share(link)})
     DropdownMenuItem(text={Text(infoLabel)},onClick={
      optionsOpen=false
      scope.launch{
       val position=if(cover!=null)with(density){(heroHeight-32.dp).roundToPx()} else 0
       if(motion)scroll.animateScrollTo(position) else scroll.scrollTo(position)
      }
     })
    }
   }
  }
 }
 @Composable fun summary(onImage:Boolean,modifier:Modifier=Modifier){
  Surface(modifier=modifier.fillMaxWidth(),shape=if(onImage)RoundedCornerShape(topStart=24.dp,topEnd=24.dp) else RoundedCornerShape(0.dp),color=MaterialTheme.colorScheme.surface,contentColor=MaterialTheme.colorScheme.onSurface){
   Column(Modifier.windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal)).padding(horizontal=14.dp,vertical=8.dp),verticalArrangement=Arrangement.spacedBy(2.dp)){
    Text(d.optString("title"),style=MaterialTheme.typography.headlineSmall,maxLines=2,overflow=TextOverflow.Ellipsis,modifier=Modifier.testTag("living-market-title-"+id))
    listOf(valOf("city"),valOf("neighborhood")).filter{it.isNotBlank()}.joinToString(" · ").takeIf{it.isNotEmpty()}?.let{
     Text(it,style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
    }
    val rent=d.optLong("rent",-1L)
    Text(if(rent>=0)rent.toString()+" FCFA / "+t("mois","month","شهر") else t("Loyer indisponible","Rent unavailable","الإيجار غير متاح"),style=MaterialTheme.typography.headlineSmall,color=MaterialTheme.colorScheme.primary,modifier=Modifier.testTag("living-market-rent"))
    if(valOf("caution").isNotEmpty())Text(t("Caution","Deposit","التأمين")+" : "+valOf("caution")+" FCFA",style=MaterialTheme.typography.bodyMedium)
   }
  }
 }
 val phone=valOf("public_phone").takeIf{it.matches(Regex("\\+?[0-9]{7,15}"))}
 val whatsapp=valOf("public_whatsapp").takeIf{it.matches(Regex("\\+?[0-9]{7,15}"))}
 Column(Modifier.fillMaxSize().navigationBarsPadding().imePadding()){
 Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(scroll).testTag("living-market-detail-window"),verticalArrangement=Arrangement.spacedBy(8.dp)){
  if(cover!=null){
   Box(Modifier.fillMaxWidth().height(heroHeight).clipToBounds().testTag("living-market-hero-edge")){
    Image(cover.asImageBitmap(),contentDescription=t("Photo du logement","Property photo","صورة المسكن"),
     modifier=Modifier.matchParentSize().graphicsLayer { if(motion){ translationY=(scroll.value*.16f).coerceAtMost(size.height*.12f); scaleY=1.19f; scaleX=1.19f } }.testTag("living-market-cover"),contentScale=ContentScale.Crop)
    Box(Modifier.matchParentSize().background(Brush.verticalGradient(0f to Color.Black.copy(alpha=.66f),.55f to Color.Transparent,1f to Color.Transparent)))
    controls(true)

   }
   Box(Modifier.offset(y=(-24).dp)){summary(true)}
  }else{
   controls(false)
   summary(false)
   if(!photosFinished)LivingSkeletonBlock(Modifier.fillMaxWidth().height(140.dp))
  }
  Column(Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal)).padding(horizontal=14.dp,vertical=4.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){

   if(photosFinished&&cover==null){
    Text(t("Photos indisponibles","Photos unavailable","الصور غير متاحة"),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
    if(photoLoadFailed)TextButton(onClick={photoAttempt++},modifier=Modifier.heightIn(min=48.dp).testTag("living-market-photo-retry")){
     Text(t("Réessayer les photos","Retry photos","إعادة تحميل الصور"))
    }
   }
  val secondary=photos
  var galleryOpen by remember(id){mutableStateOf(false)}
  val pager=rememberPagerState(pageCount={secondary.size.coerceAtLeast(1)})
  if(secondary.size>1){
   OutlinedButton(onClick={galleryOpen=!galleryOpen},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-market-gallery")){
    Text(if(galleryOpen)t("Réduire la galerie","Hide gallery","طي المعرض") else t("Voir les photos","View photos","عرض الصور")+" ("+secondary.size+")")
   }
   if(galleryOpen){
    fun goTo(page:Int){
     if(page in secondary.indices)scope.launch{if(motion)pager.animateScrollToPage(page) else pager.scrollToPage(page)}
    }
    HorizontalPager(state=pager,modifier=Modifier.fillMaxWidth().heightIn(max=300.dp).aspectRatio(4f/3f).clip(MaterialTheme.shapes.large).testTag("living-market-photo-pager")){page->
     Image(secondary[page].asImageBitmap(),contentDescription=t("Photo du logement","Property photo","صورة المسكن")+" "+(page+1),modifier=Modifier.fillMaxSize(),contentScale=ContentScale.Fit)
    }
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.SpaceBetween){
     TextButton(onClick={goTo(pager.currentPage-1)},enabled=pager.currentPage>0,modifier=Modifier.heightIn(min=48.dp).weight(1f)){Text(t("Précédente","Previous","السابقة"))}
     Text((pager.currentPage+1).toString()+" / "+secondary.size,style=MaterialTheme.typography.labelMedium)
     TextButton(onClick={goTo(pager.currentPage+1)},enabled=pager.currentPage<secondary.lastIndex,modifier=Modifier.heightIn(min=48.dp).weight(1f)){Text(t("Suivante","Next","التالية"))}
    }
   }
  }

  if(valOf("advance_months").isNotEmpty())Text(t("Mois d’avance","Advance months","أشهر الدفع المسبق")+" : "+valOf("advance_months"))
  Text(d.optString("description"))
  val lat=valOf("latitude").toDoubleOrNull();val lon=valOf("longitude").toDoubleOrNull()
  if(lat!=null&&lon!=null&&lat in -90.0..90.0&&lon in -180.0..180.0){
   TextButton(onClick={try{context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("geo:$lat,$lon?q=$lat,$lon")))}catch(_:Exception){launchIntent(Intent(Intent.ACTION_VIEW,Uri.parse("https://www.google.com/maps/search/?api=1&query="+Uri.encode("$lat,$lon"))))}}){Text(t("Ouvrir la carte","Open map","فتح الخريطة"))}
  }
  if(phone==null&&whatsapp==null)Text(t("Coordonnées non publiées","Contact details not published","بيانات الاتصال غير منشورة"),style=MaterialTheme.typography.bodyMedium)
  if(d.optBoolean("partner")&&valOf("caution").isNotEmpty()&&valOf("advance_months").isNotEmpty()){
   TextButton(enabled=!busy,onClick={opened=!opened}){Text(t("Faire une proposition","Make an offer","تقديم عرض"))}
   if(opened){
    val labels=listOf(Triple("full_name","Nom et prénom","Full name"),Triple("age","Âge","Age"),Triple("profession","Profession","Occupation"),Triple("occupants","Nombre d’occupants","Occupants"),Triple("rent","Loyer proposé (FCFA)","Proposed rent (XAF)"),Triple("advance_months","Mois d’avance proposés","Proposed advance months"),Triple("whatsapp","WhatsApp (+237…)","WhatsApp (+237…)"))
    val ar=listOf("الاسم الكامل","العمر","المهنة","عدد السكان","الإيجار المقترح","أشهر الدفع المسبق","واتساب")
    labels.forEachIndexed{i,(k,fr,en)->OutlinedTextField(value=fields[k].orEmpty(),onValueChange={fields=fields+(k to it.take(120));consent=false},enabled=!busy,label={Text(t(fr,en,ar[i]))},modifier=Modifier.fillMaxWidth(),singleLine=true)}
    Text(t("Délai de réponse","Response deadline","مهلة الرد"));Row{listOf(24,48,72).forEach{h->TextButton(enabled=!busy,onClick={hours=h}){Text("$h h"+if(hours==h)" ✓" else "")}}}
    Row{Checkbox(checked=consent,onCheckedChange={consent=it},enabled=!busy);Text(t("J’autorise la transmission au bailleur concerné.","I consent to sharing with this landlord.","أوافق على إرسال المعلومات إلى المؤجر المعني"))}
    val valid=labels.all{fields[it.first].orEmpty().isNotBlank()}&&(fields["age"]?.toIntOrNull()?:0)>=18&&listOf("occupants","rent","advance_months").all{(fields[it]?.toLongOrNull()?:0)>0}&&fields["whatsapp"].orEmpty().trim().matches(Regex("\\+[1-9][0-9]{7,14}"))
    Button(enabled=!busy&&consent&&valid,onClick={busy=true;message="";scope.launch{try{val input=JSONObject().put("listing_id",id).put("listing_revision",d.getInt("revision")).put("consent",true).put("wait_hours",hours);fields.forEach{(k,v)->input.put(k,if(k in setOf("age","occupants","rent","advance_months"))v.toLong() else v.trim())};val k=input.toString();val token=pending?.takeIf{it.first==k}?.second?:UUID.randomUUID().toString();pending=k to token;val r=withContext(Dispatchers.IO){api.marketPublicProposal(input.put("event_id",token))};require(r.optBoolean("received"));pending=null;opened=false;consent=false;fields=emptyMap();message=t("Proposition transmise au bailleur.","Proposal delivered to the landlord.","تم إرسال العرض إلى المؤجر")}catch(e:CancellationException){throw e}catch(_:Exception){message=t("Proposition non confirmée.","Proposal not confirmed.","لم يتم تأكيد العرض")}finally{busy=false}}}){Text(t("Envoyer ma proposition","Send my offer","إرسال العرض"))}
   }
  }
  if(message.isNotBlank())Text(message)

  }
 }
 if(phone!=null||whatsapp!=null){
  Surface(modifier=Modifier.fillMaxWidth().testTag("living-market-contact-dock"),shadowElevation=4.dp,color=MaterialTheme.colorScheme.surface){
   Column(Modifier.windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal)).padding(horizontal=14.dp,vertical=6.dp),
    verticalArrangement=Arrangement.spacedBy(4.dp)){
    @Composable fun CallButton(layout:Modifier){ if(phone!=null)OutlinedButton(onClick={launchIntent(Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",phone,null)))},modifier=layout.heightIn(min=48.dp).testTag("living-market-call")){Text(t("Appeler","Call","اتصال"))} }
    @Composable fun WhatsAppButton(layout:Modifier){ if(whatsapp!=null) OutlinedButton(onClick={launchIntent(Intent(Intent.ACTION_VIEW,wa(whatsapp,t("Bonjour, j’ai découvert votre annonce sur LOYABLE. Est-elle toujours disponible ?","Hello, I found your listing on LOYABLE. Is it still available?","مرحبًا، وجدت إعلانك على LOYABLE. هل لا يزال متاحًا؟")+" "+d.optString("title"))))},modifier=layout.heightIn(min=48.dp).testTag("living-market-whatsapp")){Text("WhatsApp")} }
    BoxWithConstraints(Modifier.fillMaxWidth()){
     if(phone!=null&&whatsapp!=null&&maxWidth>=250.dp&&LocalDensity.current.fontScale<=1.25f){
      Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
       CallButton(Modifier.weight(1f));WhatsAppButton(Modifier.weight(1f))
      }
     }else Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(4.dp)){
      CallButton(Modifier.fillMaxWidth());WhatsAppButton(Modifier.fillMaxWidth())
     }
    }
    if(whatsapp!=null){
     Button(onClick={launchIntent(Intent(Intent.ACTION_VIEW,wa(whatsapp,t("Bonjour, je souhaite visiter ce bien : ","Hello, I would like to visit this property: ","مرحبًا، أود زيارة هذا العقار: ")+d.optString("title")+" · "+d.optString("city")+" "+d.optString("neighborhood")+(link?.let{"\n"+it}?: ""))))},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-market-visit")){Text(t("Demander une visite","Request a viewing","طلب زيارة"))}
     Text(t("Le bailleur confirme le rendez-vous dans WhatsApp.","The landlord confirms the viewing in WhatsApp.","يؤكد المؤجر الموعد في واتساب."),style=MaterialTheme.typography.bodySmall)
    }
   }
  }
 }
 }
}
