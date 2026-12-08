package cm.naxa.bootik

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

/** Adapted from LOYABLE. NAXA PNG unchanged; BOOTIK owner JPEG matte removed using the existing Web rule. */
internal object BootikStartupTimeline {
 const val BRAND_MS=900
 const val PRODUCT_START_MS=740
 const val EXIT_START_MS=1640
 const val TOTAL_MS=2000
 const val BRAND_ASSET="naxa-sticker-logo.png"
 const val PRODUCT_ASSET="bootik_logo.jpg"
 private val ease=CubicBezierEasing(.42f,0f,.58f,1f)
 private fun ramp(elapsed:Float,start:Int,end:Int):Float=ease.transform(((elapsed-start)/(end-start)).coerceIn(0f,1f))
 fun brandAlpha(elapsed:Float)=ramp(elapsed,0,260)*(1f-ramp(elapsed,640,BRAND_MS))
 fun productAlpha(elapsed:Float)=ramp(elapsed,PRODUCT_START_MS,1080)
 fun overlayAlpha(elapsed:Float)=1f-ramp(elapsed,EXIT_START_MS,TOTAL_MS)
 fun brandScale(elapsed:Float)=.97f+.03f*ramp(elapsed,0,360)
 fun productScale(elapsed:Float)=.97f+.03f*ramp(elapsed,PRODUCT_START_MS,1200)
}

private fun transparentBootikLogo(src:Bitmap):Bitmap {
 val w=src.width;val h=src.height;val pixels=IntArray(w*h);src.getPixels(pixels,0,w,0,0,w,h)
 var left=w;var top=h;var right=-1;var bottom=-1
 for(i in pixels.indices){
  val c=pixels[i];val r=android.graphics.Color.red(c);val g=android.graphics.Color.green(c);val b=android.graphics.Color.blue(c);val min=minOf(r,g,b)
  val a=if(min>=244)0 else if(min<=170)255 else kotlin.math.round((244-min)*255f/74).toInt()
  fun channel(v:Int)=if(a==0)0 else kotlin.math.round((v-255*(1-a/255f))/(a/255f)).toInt().coerceIn(0,255)
  pixels[i]=android.graphics.Color.argb(a,channel(r),channel(g),channel(b))
  if(a>20){val x=i%w;val y=i/w;left=minOf(left,x);right=maxOf(right,x);top=minOf(top,y);bottom=maxOf(bottom,y)}
 }
 require(right>=left&&bottom>=top)
 val full=Bitmap.createBitmap(pixels,w,h,Bitmap.Config.ARGB_8888)
 left=(left-12).coerceAtLeast(0);top=(top-12).coerceAtLeast(0);right=(right+12).coerceAtMost(w-1);bottom=(bottom+12).coerceAtMost(h-1)
 val cropped=Bitmap.createBitmap(full,left,top,right-left+1,bottom-top+1);if(cropped!==full)full.recycle();return cropped
}
private fun startupBitmap(context:Context,path:String):ImageBitmap{
 val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
 fun source()=if(path==BootikStartupTimeline.PRODUCT_ASSET)context.resources.openRawResource(R.drawable.bootik_logo) else context.assets.open(path)
 source().use{BitmapFactory.decodeStream(it,null,bounds)}
 require(bounds.outWidth>0&&bounds.outHeight>0)
 var sample=1
 while(maxOf(bounds.outWidth,bounds.outHeight)/sample>1024)sample*=2
 val original=source().use{requireNotNull(BitmapFactory.decodeStream(it,null,BitmapFactory.Options().apply{inSampleSize=sample}))}
 val bitmap=if(path==BootikStartupTimeline.PRODUCT_ASSET){try{transparentBootikLogo(original)}finally{original.recycle()}}else original
 try{
  require(bitmap.hasAlpha())
  val small=Bitmap.createScaledBitmap(bitmap,48,48,true)
  try{var transparent=0;var visible=0
   for(y in 0 until 48)for(x in 0 until 48){val a=android.graphics.Color.alpha(small.getPixel(x,y));if(a<16)transparent++;if(a>128)visible++}
   require(transparent>=48&&visible>=48)
  }finally{if(small!==bitmap)small.recycle()}
  return bitmap.asImageBitmap()
 }catch(e:Exception){bitmap.recycle();throw e}
}

@Composable internal fun BootikStartup(onFinish:()->Unit){
 val context=LocalContext.current
 val finish by rememberUpdatedState(onFinish)
 val dark=androidx.compose.foundation.isSystemInDarkTheme()
 var logos by remember{mutableStateOf<Pair<ImageBitmap,ImageBitmap>?>(null)}
 val time=remember{Animatable(0f)}
 LaunchedEffect(Unit){
  try{
   if(!android.animation.ValueAnimator.areAnimatorsEnabled())return@LaunchedEffect
   withTimeoutOrNull(2400){
    logos=withTimeoutOrNull(400){withContext(Dispatchers.IO){
     startupBitmap(context,BootikStartupTimeline.BRAND_ASSET) to startupBitmap(context,BootikStartupTimeline.PRODUCT_ASSET)
    }}
    if(logos!=null)time.animateTo(BootikStartupTimeline.TOTAL_MS.toFloat(),tween(BootikStartupTimeline.TOTAL_MS,easing=LinearEasing))
   }
  }catch(e:CancellationException){throw e}catch(_:Exception){
   // Missing, non-transparent or undecodable logo: leave the application accessible.
  }finally{finish()}
 }
 BoxWithConstraints(Modifier.fillMaxSize().graphicsLayer{alpha=BootikStartupTimeline.overlayAlpha(time.value)}.background(if(dark)Color(0xff101827) else Color(0xfff8fafc)).testTag("bootik-startup"),contentAlignment=Alignment.Center){
  val logoWidth=(maxWidth*.52f).coerceAtMost(260.dp)
  val logoHeight=maxHeight*.23f
  logos?.let{(brand,product)->
   Image(brand,null,Modifier.width(logoWidth).heightIn(max=logoHeight).graphicsLayer{val elapsed=time.value;alpha=BootikStartupTimeline.brandAlpha(elapsed);scaleX=BootikStartupTimeline.brandScale(elapsed);scaleY=scaleX}.testTag("bootik-startup-naxa"),contentScale=ContentScale.Fit)
   Image(product,null,Modifier.width(logoWidth).heightIn(max=logoHeight).graphicsLayer{val elapsed=time.value;alpha=BootikStartupTimeline.productAlpha(elapsed);scaleX=BootikStartupTimeline.productScale(elapsed);scaleY=scaleX}.testTag("bootik-startup-product"),contentScale=ContentScale.Fit)
  }
 }
}
