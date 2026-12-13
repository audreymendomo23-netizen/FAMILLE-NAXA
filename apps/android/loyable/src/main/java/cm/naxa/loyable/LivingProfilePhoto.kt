package cm.naxa.loyable

import android.content.Context
import android.Manifest
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.SecureFlagPolicy
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

private const val PROFILE_LIMIT=10*1024*1024
private fun normalizeProfile(context:Context,uri:Uri):String{
 val type=context.contentResolver.getType(uri)
 require(type in setOf("image/jpeg","image/png","image/webp"))
 val bytes=context.contentResolver.openInputStream(uri)?.use{stream->
  val out=ByteArrayOutputStream();val buffer=ByteArray(8192)
  while(true){val n=stream.read(buffer);if(n<0)break;require(out.size()+n<=PROFILE_LIMIT);out.write(buffer,0,n)}
  out.toByteArray()
 }?:error("image")
 val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
 BitmapFactory.decodeByteArray(bytes,0,bytes.size,bounds)
 require(bounds.outWidth in 1..20000&&bounds.outHeight in 1..20000)
 var sample=1;while(maxOf(bounds.outWidth,bounds.outHeight)/sample>2048)sample*=2
 val raw=requireNotNull(BitmapFactory.decodeByteArray(bytes,0,bytes.size,BitmapFactory.Options().apply{inSampleSize=sample}))
 try{return normalizeProfileBitmap(raw)}finally{raw.recycle()}
}

/** Reuse existing bounded JPEG normalization for camera and imported files. Caller owns raw. */
internal fun normalizeProfileBitmap(raw:Bitmap):String{
 require(raw.width in 1..20000&&raw.height in 1..20000)
 val n=minOf(raw.width,raw.height)
 val crop=Bitmap.createBitmap(raw,(raw.width-n)/2,(raw.height-n)/2,n,n)
 try{
  val scaled=Bitmap.createScaledBitmap(crop,384,384,true)
  try{
   val out=ByteArrayOutputStream()
   require(scaled.compress(Bitmap.CompressFormat.JPEG,82,out))
   require(out.size()<=262144)
   return Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP)
  }finally{if(scaled!==crop)scaled.recycle()}
 }finally{if(crop!==raw)crop.recycle()}
}
private fun profileImage(value:String?):Bitmap?{
 if(value==null)return null
 require(value.length<=349528&&value.matches(Regex("[A-Za-z0-9+/]+={0,2}")))
 val b=Base64.decode(value,Base64.DEFAULT)
 val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true};BitmapFactory.decodeByteArray(b,0,b.size,bounds)
 require(bounds.outWidth in 1..384&&bounds.outHeight in 1..384)
 return requireNotNull(BitmapFactory.decodeByteArray(b,0,b.size))
}
internal class LivingProfileState {
 var photo by mutableStateOf<String?>(null)
 // Pending photo stays only in the authorized in-memory profile scope, never saved state.
 var draft by mutableStateOf<String?>(null)
 var busy by mutableStateOf(false)
 var failed by mutableStateOf(false)
}
internal suspend fun readOwnProfile(api:LoyableAuth,s:NativeSession):String?=withContext(Dispatchers.IO){
 val result=api.ownProfile(s,"get");require(result.has("photo"))
 val value=if(result.isNull("photo"))null else result.getString("photo")
 profileImage(value)?.recycle()
 value
}
@Composable internal fun LivingProfileAvatar(state:LivingProfileState,locale:String,onOpen:()->Unit){
 val photo=state.photo
 val image=remember(photo){runCatching{profileImage(photo)}.getOrNull()}
 val title=when(locale){"en"->"My profile";"ar"->"ملفي الشخصي";"ff-CM"->"Heftinirde am";else->"Mon profil"}
 IconButton(onClick=onOpen,modifier=Modifier.size(48.dp).testTag("living-profile-avatar").semantics{contentDescription=title}){
  ProfilePortrait(image,Modifier.size(36.dp))
 }
}
@Composable
private fun ProfilePortrait(image:Bitmap?,modifier:Modifier){
 if(image!=null){
  Image(image.asImageBitmap(),null,modifier.clip(CircleShape),contentScale=ContentScale.Crop)
 }else{
  Surface(modifier,shape=CircleShape,color=MaterialTheme.colorScheme.secondaryContainer){
   Box(contentAlignment=Alignment.Center){
    Icon(painterResource(R.drawable.ly_symbol_person),null,Modifier.size(22.dp),tint=MaterialTheme.colorScheme.onSecondaryContainer)
   }
  }
 }
}

private data class ProfilePresentation(
 val noPhoto:String,
 val savedPhoto:String,
 val preview:String,
 val removeQuestion:String,
 val removingPhoto:String
)

private fun profilePresentation(locale:String)=when(locale){
 "en"->ProfilePresentation("No photo added","Current photo","Preview · not saved","Remove your profile photo?","You can choose another photo at any time.")
 "ar"->ProfilePresentation("لم تُضف صورة","الصورة الحالية","معاينة · لم تُحفظ","هل تريد إزالة صورة ملفك الشخصي؟","يمكنك اختيار صورة أخرى في أي وقت.")
 "ff-CM"->ProfilePresentation("A ɓeydaani natal","Natal jooni","Yiylol · danndaaka","Momtu natal heftinirde?","Aɗa waawi suɓaade natal goɗngal.")
 else->ProfilePresentation("Aucune photo ajoutée","Photo actuelle","Aperçu · non enregistré","Supprimer la photo de profil ?","Tu pourras en choisir une autre à tout moment.")
}

@Composable internal fun LivingProfilePhoto(api:LoyableAuth,s:NativeSession,locale:String,state:LivingProfileState,isAuthorized:()->Boolean){
 val context=LocalContext.current;val scope=rememberCoroutineScope()
 val w=when(locale){
  "en"->listOf("Profile photo","Choose a photo","Remove photo","Confirm photo","Cancel","Photo unavailable. Try again.","Saved","Refresh")
  "ar"->listOf("صورة الملف الشخصي","اختر صورة","إزالة الصورة","تأكيد الصورة","إلغاء","الصورة غير متاحة","تم الحفظ","تحديث")
  "ff-CM"->listOf("Natal heftinirde","Suɓo natal","Momtu natal","Teeŋtin natal","Haaytu","Natal heɓotaako. Fuɗɗito.","Danndii","Hesɗitin")
  else->listOf("Photo de profil","Choisir une photo","Supprimer la photo","Confirmer la photo","Annuler","Photo indisponible. Réessayez.","Photo enregistrée","Actualiser")
 }
 var message by remember{mutableStateOf("")}
 var cameraOpen by remember{mutableStateOf(false)}
 var deleteOpen by remember{mutableStateOf(false)}
 val copy=profilePresentation(locale)
 val authorized by rememberUpdatedState(isAuthorized)
 val cameraLabels=when(locale){
  "en"->listOf("Take a photo","Camera permission denied","Camera unavailable","Capture","Close camera","Centre your face in the frame.","Starting camera…","Preparing your photo…")
  "ar"->listOf("التقاط صورة","تم رفض إذن الكاميرا","الكاميرا غير متاحة","التقاط","إغلاق الكاميرا","ضع وجهك في وسط الإطار.","جارٍ تشغيل الكاميرا…","جارٍ تجهيز صورتك…")
  "ff-CM"->listOf("Ƴettude natal","Yamiroore kamera salaama","Kamera heɓotaako","Ƴettu natal","Uddu kamera","Hokku yeeso maa hakkunde.","Kamera nana fuɗɗaade…","Natal nana heblireede…")
  else->listOf("Prendre une photo","Autorisation caméra refusée","Caméra indisponible","Capturer","Fermer la caméra","Centrez votre visage dans le cadre.","Ouverture de la caméra…","Préparation de votre photo…")
 }
 val permission=rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()){granted->
  if(authorized()&&!state.busy){if(granted)cameraOpen=true else message=cameraLabels[1]}
 }
 val photo=state.photo
 val busy=state.busy
 fun submit(action:String,value:String?=null){if(state.busy||!authorized())return;state.busy=true;state.failed=false;message="";scope.launch{
  try{val next=withContext(Dispatchers.IO){val result=api.ownProfile(s,action,value);require(result.has("photo"));val candidate=if(result.isNull("photo"))null else result.getString("photo");profileImage(candidate)?.recycle();candidate}
   if(!authorized())return@launch
   state.photo=next;if(action!="get"){state.draft=null;message=w[6]}
  }catch(e:CancellationException){throw e}catch(_:Exception){state.failed=true;message=w[5]}finally{state.busy=false}
 }}
 val picker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){uri->
  if(uri!=null&&!state.busy&&authorized()){state.busy=true;message="";scope.launch{try{val next=withContext(Dispatchers.IO){normalizeProfile(context,uri)};if(authorized())state.draft=next}catch(e:CancellationException){throw e}catch(_:Exception){message=w[5]}finally{state.busy=false}}}
 }
 if(cameraOpen&&authorized())LivingProfileCamera(cameraLabels,authorized,{cameraOpen=false},{value->if(authorized()){state.draft=value;message=""};cameraOpen=false},{message=cameraLabels[2];cameraOpen=false})
 val moreCopy=when(locale){"en"->"Photo options";"ar"->"خيارات الصورة";"ff-CM"->"Cuɓe natal";else->"Options de la photo"}
 var optionsOpen by remember{mutableStateOf(false)}
 val image=remember(state.draft,photo){runCatching{profileImage(state.draft?:photo)}.getOrNull()}
 val hasDraft=state.draft!=null
 val photoState=when{hasDraft->copy.preview;photo!=null->copy.savedPhoto;else->copy.noPhoto}
 if(deleteOpen&&authorized()){
  AlertDialog(
   onDismissRequest={deleteOpen=false},
   title={Text(copy.removeQuestion)},
   text={Text(copy.removingPhoto)},
   confirmButton={
    TextButton(enabled=!busy,onClick={deleteOpen=false;submit("delete")},modifier=Modifier.heightIn(min=48.dp).testTag("living-profile-delete-confirm")){
     Text(w[2],color=MaterialTheme.colorScheme.error)
    }
   },
   dismissButton={TextButton(onClick={deleteOpen=false},modifier=Modifier.heightIn(min=48.dp)){Text(w[4])}},
   properties=DialogProperties(securePolicy=SecureFlagPolicy.SecureOn)
  )
 }
 Surface(
  modifier=Modifier.fillMaxWidth(),
  color=MaterialTheme.colorScheme.surfaceVariant.copy(alpha=.34f),
  shape=MaterialTheme.shapes.large,
 ){
  Column(Modifier.padding(10.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Row(Modifier.fillMaxWidth().testTag("living-profile-summary"),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
    ProfilePortrait(image,Modifier.size(46.dp).then(if(image!=null)Modifier.testTag("living-profile-photo") else Modifier))
    Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(2.dp)){
     Text(w[0],style=MaterialTheme.typography.titleMedium)
     Text(photoState,style=MaterialTheme.typography.bodySmall,
      color=if(hasDraft)MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
      modifier=Modifier.testTag("living-profile-photo-state"))
    }
   }
   if(busy)LinearProgressIndicator(Modifier.fillMaxWidth())
   if(hasDraft){
    Button(enabled=!busy,onClick={submit("put",state.draft)},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-profile-confirm")){Text(w[3])}
    TextButton(enabled=!busy,onClick={state.draft=null},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-profile-cancel-draft")){Text(w[4])}
   }else{
    Button(enabled=!busy,onClick={if(authorized())picker.launch("image/*")},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-profile-choose")){Text(w[1])}
    TextButton(enabled=!busy,onClick={optionsOpen=!optionsOpen},modifier=Modifier.heightIn(min=48.dp).testTag("living-profile-options")){
     Text(moreCopy)
    }
    if(optionsOpen){
     HorizontalDivider(color=MaterialTheme.colorScheme.outline.copy(alpha=.24f))
     Column(Modifier.fillMaxWidth().testTag("living-profile-secondary-actions")){
      OutlinedButton(enabled=!busy&&!cameraOpen,onClick={
       if(authorized()){
        message=""
        if(!context.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY))message=cameraLabels[2]
        else if(ContextCompat.checkSelfPermission(context,Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)cameraOpen=true
        else permission.launch(Manifest.permission.CAMERA)
       }
      },modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-profile-camera")){Text(cameraLabels[0])}
      if(photo!=null)TextButton(enabled=!busy,onClick={if(authorized())deleteOpen=true},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-profile-delete")){
       Text(w[2],color=MaterialTheme.colorScheme.error)
      }
      TextButton(enabled=!busy,onClick={submit("get")},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-profile-reload")){Text(w[7])}
     }
    }
   }
   if(message.isNotBlank()||state.failed){
    val failure=state.failed||message==w[5]||message==cameraLabels[1]||message==cameraLabels[2]
    Text(if(message.isNotBlank())message else w[5],
     style=MaterialTheme.typography.bodySmall,
     color=if(failure)MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface,
     modifier=Modifier.testTag("living-profile-result").semantics{liveRegion=LiveRegionMode.Polite})
   }
  }
 }
}
