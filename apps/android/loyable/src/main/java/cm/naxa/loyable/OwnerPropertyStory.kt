package cm.naxa.loyable

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.SecureFlagPolicy
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** Private owner details: no fallback to public listing photos, and no permission changes. */
@Composable internal fun OwnerPropertyStory(api:LoyableAuth,s:NativeSession,locale:String,unitId:String,title:String,profile:JSONObject?,photoId:String,onDismiss:()->Unit,onLease:()->Unit){
 if(s.role!="owner")return
 val words=when(locale){
  "en"->listOf("Back","Leases","Property photo")
  "ar"->listOf("رجوع","عقود الإيجار","صورة العقار")
  "ff-CM"->listOf("Caggal","Konngol","Natal suudu")
  else->listOf("Retour","Voir les baux","Photo du logement")
 }
 val photoWords=when(locale){
  "en"->listOf("Photo unavailable","Retry")
  "ar"->listOf("الصورة غير متاحة","إعادة المحاولة")
  "ff-CM"->listOf("Natal heɓotaako","Fuɗɗito")
  else->listOf("Photo indisponible","Réessayer")
 }
 var cover by remember(s.access,unitId,photoId){mutableStateOf<Bitmap?>(null)}
 var attempt by remember(s.access,unitId,photoId){mutableIntStateOf(0)}
 var loading by remember(s.access,unitId,photoId){mutableStateOf(photoId.isNotBlank())}
 val heroHeight=livingHeroHeightDp(LocalConfiguration.current.screenHeightDp).dp
 LaunchedEffect(s.access,unitId,photoId,attempt){
  if(photoId.isNotBlank()){
   loading=true
   cover=withContext(Dispatchers.IO){
   try{
    val result=api.property(s,"unit_photo_get",JSONObject().put("unit_id",unitId).put("photo_id",photoId))
    require(result.getString("mime") in setOf("image/jpeg","image/png"))
    val bytes=Base64.decode(result.getString("content"),Base64.DEFAULT)
    val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
    BitmapFactory.decodeByteArray(bytes,0,bytes.size,bounds)
    require(bounds.outWidth>0&&bounds.outHeight>0)
    var sample=1
    while(bounds.outWidth/sample>1600||bounds.outHeight/sample>1600)sample*=2
    BitmapFactory.decodeByteArray(bytes,0,bytes.size,BitmapFactory.Options().apply{inSampleSize=sample})
   }catch(e:CancellationException){throw e}catch(_:Exception){null}
   }
   loading=false
  }
 }
 Dialog(onDismissRequest=onDismiss,properties=DialogProperties(usePlatformDefaultWidth=false,decorFitsSystemWindows=false,securePolicy=SecureFlagPolicy.SecureOn)){
  val window=(LocalView.current.parent as? DialogWindowProvider)?.window
  val isLight=MaterialTheme.colorScheme.background.luminance()>.5f
  SideEffect{window?.let{w->
   WindowCompat.getInsetsController(w,w.decorView).apply{
    isAppearanceLightStatusBars=isLight&&cover==null
    isAppearanceLightNavigationBars=isLight
   }
  }}
  Surface(Modifier.fillMaxSize().testTag("owner-property-story"),color=MaterialTheme.colorScheme.background){
   Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal+WindowInsetsSides.Bottom)).verticalScroll(rememberScrollState())){
    Box(Modifier.fillMaxWidth()){
     cover?.let{photo->
      Image(photo.asImageBitmap(),words[2],Modifier.fillMaxWidth().height(heroHeight).testTag("owner-property-story-photo"),contentScale=ContentScale.Crop)
      Box(Modifier.fillMaxWidth().height(105.dp).background(Brush.verticalGradient(listOf(Color.Black.copy(alpha=.65f),Color.Transparent))))
     }
     if(loading)LivingSkeletonBlock(Modifier.fillMaxWidth().height(heroHeight).testTag("owner-property-story-photo-loading"))
     TextButton(onClick=onDismiss,modifier=Modifier.align(Alignment.TopStart).statusBarsPadding().padding(start=10.dp).heightIn(min=48.dp).testTag("owner-property-story-back"),
      colors=ButtonDefaults.textButtonColors(containerColor=if(cover!=null)Color.Black.copy(alpha=.55f) else Color.Transparent,contentColor=if(cover!=null)Color.White else MaterialTheme.colorScheme.primary)){
      Text(words[0])
     }
    }
    Column(Modifier.padding(horizontal=16.dp,vertical=10.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
     Text(title,style=MaterialTheme.typography.headlineSmall,modifier=Modifier.testTag("owner-property-story-title").semantics{heading()})
     profile?.let{row->
      listOf(row.optString("neighborhood"),row.optString("address")).filter{it.isNotBlank()}.distinct().forEach{
       Text(it,style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
      }
     }
     if(photoId.isNotBlank()&&!loading&&cover==null){
      Row(Modifier.fillMaxWidth().testTag("owner-property-story-photo-unavailable"),horizontalArrangement=Arrangement.spacedBy(8.dp),verticalAlignment=Alignment.CenterVertically){
       Text(photoWords[0],Modifier.weight(1f),style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
       TextButton(onClick={attempt++},modifier=Modifier.heightIn(min=48.dp).testTag("owner-property-story-photo-retry")){Text(photoWords[1])}
      }
     }
     Button(onClick=onLease,modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("owner-property-story-leases")){Text(words[1])}
    }
   }
  }
 }
}
