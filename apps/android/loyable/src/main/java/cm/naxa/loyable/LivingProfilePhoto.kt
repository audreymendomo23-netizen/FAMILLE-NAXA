package cm.naxa.loyable

import android.content.Context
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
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
 try{
  val n=minOf(raw.width,raw.height);val crop=Bitmap.createBitmap(raw,(raw.width-n)/2,(raw.height-n)/2,n,n)
  try{val scaled=Bitmap.createScaledBitmap(crop,384,384,true);try{
   val out=ByteArrayOutputStream();require(scaled.compress(Bitmap.CompressFormat.JPEG,82,out));require(out.size()<=262144)
   return Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP)
  }finally{if(scaled!==crop)scaled.recycle()}}finally{if(crop!==raw)crop.recycle()}
 }finally{raw.recycle()}
}
private fun profileImage(value:String?):Bitmap?{
 if(value==null)return null
 require(value.length<=349528&&value.matches(Regex("[A-Za-z0-9+/]+={0,2}")))
 val b=Base64.decode(value,Base64.DEFAULT)
 val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true};BitmapFactory.decodeByteArray(b,0,b.size,bounds)
 require(bounds.outWidth in 1..384&&bounds.outHeight in 1..384)
 return requireNotNull(BitmapFactory.decodeByteArray(b,0,b.size))
}
@Composable internal fun LivingProfilePhoto(api:LoyableAuth,s:NativeSession,locale:String){
 val context=LocalContext.current;val scope=rememberCoroutineScope()
 val w=when(locale){
  "en"->listOf("Profile photo","Choose a photo","Remove photo","Confirm photo","Cancel","Photo unavailable. Try again.","Saved","Refresh")
  "ar"->listOf("صورة الملف الشخصي","اختر صورة","إزالة الصورة","تأكيد الصورة","إلغاء","الصورة غير متاحة","تم الحفظ","تحديث")
  "ff-CM"->listOf("Natal heftinirde","Suɓo natal","Momtu natal","Teeŋtin natal","Haaytu","Natal heɓotaako. Fuɗɗito.","Danndii","Hesɗitin")
  else->listOf("Photo de profil","Choisir une photo","Supprimer la photo","Confirmer la photo","Annuler","Photo indisponible. Réessayez.","Photo enregistrée","Actualiser")
 }
 var photo by remember{mutableStateOf<String?>(null)};var draft by remember{mutableStateOf<String?>(null)}
 var busy by remember{mutableStateOf(false)};var message by remember{mutableStateOf("")}
 fun submit(action:String,value:String?=null){if(busy)return;busy=true;message="";scope.launch{
  try{val next=withContext(Dispatchers.IO){val result=api.ownProfile(s,action,value);require(result.has("photo"));val candidate=if(result.isNull("photo"))null else result.getString("photo");profileImage(candidate)?.recycle();candidate}
   photo=next;if(action!="get"){draft=null;message=w[6]}
  }catch(e:CancellationException){throw e}catch(_:Exception){message=w[5]}finally{busy=false}
 }}
 LaunchedEffect(s.access){submit("get")}
 val picker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){uri->
  if(uri!=null&&!busy){busy=true;message="";scope.launch{try{draft=withContext(Dispatchers.IO){normalizeProfile(context,uri)}}catch(e:CancellationException){throw e}catch(_:Exception){message=w[5]}finally{busy=false}}}
 }
 LivingSectionTitle(w[0],compact=true)
 val image=remember(draft,photo){runCatching{profileImage(draft?:photo)}.getOrNull()}
 DisposableEffect(image){onDispose{image?.recycle()}}
 if(image!=null)Image(image.asImageBitmap(),w[0],Modifier.size(112.dp).clip(CircleShape).testTag("living-profile-photo"),contentScale=ContentScale.Crop)
 else Surface(Modifier.size(112.dp),shape=CircleShape,color=MaterialTheme.colorScheme.secondaryContainer){Box(contentAlignment=androidx.compose.ui.Alignment.Center){Text(w[0],modifier=Modifier.padding(10.dp),style=MaterialTheme.typography.labelSmall)}}
 if(busy)LinearProgressIndicator(Modifier.fillMaxWidth())
 if(draft!=null){Button(enabled=!busy,onClick={submit("put",draft)},modifier=Modifier.fillMaxWidth()){Text(w[3])};TextButton(enabled=!busy,onClick={draft=null}){Text(w[4])}}
 else{Button(enabled=!busy,onClick={picker.launch("image/*")},modifier=Modifier.fillMaxWidth().testTag("living-profile-choose")){Text(w[1])};if(photo!=null)OutlinedButton(enabled=!busy,onClick={submit("delete")},modifier=Modifier.fillMaxWidth()){Text(w[2])}}
 TextButton(enabled=!busy,onClick={submit("get")}){Text(w[7])}
 if(message.isNotBlank())Text(message,color=if(message==w[5])MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface)
}
