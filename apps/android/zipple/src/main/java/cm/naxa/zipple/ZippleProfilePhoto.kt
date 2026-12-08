package cm.naxa.zipple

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
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

private const val PROFILE_LIMIT=10*1024*1024
private fun normalizeZippleProfile(context:Context,uri:Uri):String{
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
internal fun zippleProfileImage(value:String?):Bitmap?{
 if(value==null)return null
 require(value.length<=349528&&value.matches(Regex("[A-Za-z0-9+/]+={0,2}")))
 val b=Base64.decode(value,Base64.DEFAULT)
 val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true};BitmapFactory.decodeByteArray(b,0,b.size,bounds)
 require(bounds.outWidth in 1..384&&bounds.outHeight in 1..384)
 return requireNotNull(BitmapFactory.decodeByteArray(b,0,b.size))
}
internal class ZippleOwnPreferencesState{
 var photo by mutableStateOf<String?>(null);var ready by mutableStateOf(false);var busy by mutableStateOf(false);var failed by mutableStateOf(false)
}
internal suspend fun zippleOwnPreferences(api:ZippleBusiness,s:Session,site:String,operation:String,photo:String?=null):String?{
 val body=org.json.JSONObject().put("operation",operation);if(photo!=null)body.put("photo",photo)
 val result=api.call(s,site,"own_preferences",body) as? org.json.JSONObject?:error("PROFILE")
 require(result.has("photo")&&result.has("large_text"))
 val value=if(result.isNull("photo"))null else result.getString("photo")
 zippleProfileImage(value)?.recycle();return value
}
@Composable internal fun ZippleProfilePhoto(api:ZippleBusiness,s:Session,site:String,en:Boolean,state:ZippleOwnPreferencesState,online:Boolean){
 val ctx=LocalContext.current;val scope=rememberCoroutineScope()
 val t:(String,String)->String={fr,eng->if(en)eng else fr}
 var draft by remember(s.member,site){mutableStateOf<String?>(null)}
 var message by remember(s.member,site){mutableStateOf("")}
 var preparing by remember{mutableStateOf(false)}
 val picker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){uri->
  if(uri!=null&&online&&state.ready&&!state.busy&&!preparing){preparing=true;scope.launch{
   try{draft=withContext(Dispatchers.IO){normalizeZippleProfile(ctx,uri)};message=""}
   catch(c:CancellationException){throw c}catch(_:Exception){message=t("Photo non compatible","Unsupported photo")}finally{preparing=false}
  }}
 }
 val camera=rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()){bitmap->
  if(bitmap!=null&&online&&state.ready&&!state.busy&&!preparing){preparing=true;scope.launch{
   try{draft=withContext(Dispatchers.IO){
    val n=minOf(bitmap.width,bitmap.height);require(n>0)
    val cropped=Bitmap.createBitmap(bitmap,(bitmap.width-n)/2,(bitmap.height-n)/2,n,n)
    val scaled=Bitmap.createScaledBitmap(cropped,384,384,true)
    try{val out=ByteArrayOutputStream();require(scaled.compress(Bitmap.CompressFormat.JPEG,82,out));require(out.size()<=262144);Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP)}
    finally{if(scaled!==cropped&&scaled!==bitmap)scaled.recycle();if(cropped!==bitmap)cropped.recycle()}
   };message=""}catch(c:CancellationException){throw c}catch(_:Exception){message=t("Photo non compatible","Unsupported photo")}finally{bitmap.recycle();preparing=false}
  }}else bitmap?.recycle()
 }
 fun save(op:String){if(!online||!state.ready||state.busy||preparing)return;state.busy=true;scope.launch{
  try{state.photo=zippleOwnPreferences(api,s,site,op,if(op=="put_photo")draft else null);state.failed=false;draft=null;message=t("Photo enregistrée","Photo saved")}
  catch(c:CancellationException){throw c}catch(_:Exception){state.failed=true;message=t("Photo non confirmée","Photo not confirmed")}finally{state.busy=false}
 }}
 val selected=draft?:state.photo
 val image=remember(selected){runCatching{zippleProfileImage(selected)}.getOrNull()}
 DisposableEffect(image){onDispose{image?.recycle()}}
 Text(t("Photo de profil","Profile photo"),style=MaterialTheme.typography.titleMedium)
 if(image!=null)Image(image.asImageBitmap(),t("Votre photo de profil","Your profile photo"),Modifier.size(112.dp).clip(CircleShape),contentScale=ContentScale.Crop)
 else Surface(Modifier.size(112.dp),shape=CircleShape,color=MaterialTheme.colorScheme.secondaryContainer){Box(contentAlignment=androidx.compose.ui.Alignment.Center){Text("●")}}
 val enabled=online&&state.ready&&!state.busy&&!preparing
 OutlinedButton(enabled=enabled,onClick={picker.launch("image/*")}){Text(t("Importer une photo","Import a photo"))}
 OutlinedButton(enabled=enabled,onClick={try{camera.launch(null)}catch(_:Exception){message=t("Caméra indisponible. Importez une photo.","Camera unavailable. Import a photo.")}}){Text(t("Prendre une photo","Take a photo"))}
 if(draft!=null){Button(enabled=enabled,onClick={save("put_photo")}){Text(t("Confirmer la photo","Confirm photo"))};TextButton(enabled=!state.busy,onClick={draft=null}){Text(t("Annuler","Cancel"))}}
 else if(state.photo!=null)TextButton(enabled=enabled,onClick={save("delete_photo")}){Text(t("Supprimer ma photo","Remove my photo"))}
 if(state.failed)Text(t("Photo indisponible. Réessayez en ligne.","Photo unavailable. Try again online."))
 if(message.isNotEmpty())Text(message)
}

@Composable internal fun ZipplePersonalHistory(api:ZippleBusiness,session:Session,site:String,en:Boolean,online:Boolean){
 val t:(String,String)->String={fr,eng->if(en)eng else fr}
 var refresh by remember{mutableIntStateOf(0)}
 var rows by remember(session.member,site){mutableStateOf<List<org.json.JSONObject>>(emptyList())}
 var status by remember{mutableStateOf("loading")}
 LaunchedEffect(session.member,site,session.token,online,refresh){
  rows=emptyList();status=if(online)"loading" else "offline"
  if(online)try{
   val d=api.call(session,site,"own_history") as? org.json.JSONObject?:error("HISTORY")
   val events=d.getJSONArray("events");rows=(0 until events.length()).map{events.getJSONObject(it)};status="ready"
  }catch(c:CancellationException){throw c}catch(_:Exception){status="error"}
 }
 Text(t("Mon activité de profil","My profile activity"),style=MaterialTheme.typography.titleMedium)
 Text(t("Derniers changements personnels sur cet établissement.","Recent personal changes at this site."))
 TextButton(enabled=online&&status!="loading",onClick={refresh++}){Text(t("Actualiser","Refresh"))}
 if(status!="ready")Text(if(status=="loading")t("Chargement…","Loading…")else t("Historique indisponible. Réessayez en ligne.","History unavailable. Try again online."))
 else if(rows.isEmpty())Text(t("Aucune modification enregistrée.","No recorded changes."))
 else rows.forEach{row->
  val label=when(row.optString("event")){"photo_updated"->t("Photo de profil modifiée","Profile photo updated");"photo_deleted"->t("Photo de profil supprimée","Profile photo removed");"accessibility_updated"->t("Préférences d’accessibilité modifiées","Accessibility preferences updated");else->null}
  if(label!=null){
   val raw=row.optString("created_at")
   val date=runCatching{java.time.OffsetDateTime.parse(raw).atZoneSameInstant(java.time.ZoneId.of("Africa/Douala")).format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"))}.getOrDefault("")
   Text(label,style=MaterialTheme.typography.bodyLarge);if(date.isNotEmpty())Text(date,style=MaterialTheme.typography.bodySmall)
  }
 }
}
