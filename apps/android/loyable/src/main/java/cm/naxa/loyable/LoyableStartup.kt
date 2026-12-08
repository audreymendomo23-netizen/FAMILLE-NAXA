package cm.naxa.loyable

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

/** Commercial cold-start timeline, using the original transparent PNGs unchanged. */
internal object LoyableStartupTimeline {
 const val BRAND_MS=900
 const val PRODUCT_START_MS=740
 const val EXIT_START_MS=1640
 const val TOTAL_MS=2000
 const val BRAND_ASSET="naxa-sticker-logo.png"
 const val PRODUCT_ASSET="loyable-tenant-wordmark.png"
 private val ease=CubicBezierEasing(.42f,0f,.58f,1f)
 private fun ramp(elapsed:Float,start:Int,end:Int):Float=ease.transform(((elapsed-start)/(end-start)).coerceIn(0f,1f))
 fun brandAlpha(elapsed:Float)=ramp(elapsed,0,260)*(1f-ramp(elapsed,640,BRAND_MS))
 fun productAlpha(elapsed:Float)=ramp(elapsed,PRODUCT_START_MS,1080)
 fun overlayAlpha(elapsed:Float)=1f-ramp(elapsed,EXIT_START_MS,TOTAL_MS)
 fun brandScale(elapsed:Float)=.97f+.03f*ramp(elapsed,0,360)
 fun productScale(elapsed:Float)=.97f+.03f*ramp(elapsed,PRODUCT_START_MS,1200)
}

private fun startupBitmap(context:Context,path:String):ImageBitmap{
 val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
 context.assets.open(path).use{BitmapFactory.decodeStream(it,null,bounds)}
 require(bounds.outWidth>0&&bounds.outHeight>0)
 var sample=1
 while(maxOf(bounds.outWidth,bounds.outHeight)/sample>1024)sample*=2
 val bitmap=context.assets.open(path).use{requireNotNull(BitmapFactory.decodeStream(it,null,BitmapFactory.Options().apply{inSampleSize=sample}))}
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

@Composable internal fun LoyableStartup(onFinish:()->Unit){
 val context=LocalContext.current
 val finish by rememberUpdatedState(onFinish)
 val dark=remember{context.getSharedPreferences("loyable_locale",0).getBoolean("dark",false)}
 var logos by remember{mutableStateOf<Pair<ImageBitmap,ImageBitmap>?>(null)}
 val time=remember{Animatable(0f)}
 LaunchedEffect(Unit){
  try{
   if(!android.animation.ValueAnimator.areAnimatorsEnabled())return@LaunchedEffect
   withTimeoutOrNull(2400){
    logos=withTimeoutOrNull(400){withContext(Dispatchers.IO){
     startupBitmap(context,LoyableStartupTimeline.BRAND_ASSET) to startupBitmap(context,LoyableStartupTimeline.PRODUCT_ASSET)
    }}
    if(logos!=null)time.animateTo(LoyableStartupTimeline.TOTAL_MS.toFloat(),tween(LoyableStartupTimeline.TOTAL_MS,easing=LinearEasing))
   }
  }catch(e:CancellationException){throw e}catch(_:Exception){
   // Missing, non-transparent or undecodable logo: leave the application accessible.
  }finally{finish()}
 }
 BoxWithConstraints(Modifier.fillMaxSize().graphicsLayer{alpha=LoyableStartupTimeline.overlayAlpha(time.value)}.background(if(dark)Color(0xff101827) else Color(0xfff8fafc)).testTag("loyable-startup"),contentAlignment=Alignment.Center){
  val logoWidth=(maxWidth*.52f).coerceAtMost(260.dp)
  val logoHeight=maxHeight*.23f
  logos?.let{(brand,product)->
   Image(brand,null,Modifier.width(logoWidth).heightIn(max=logoHeight).graphicsLayer{val elapsed=time.value;alpha=LoyableStartupTimeline.brandAlpha(elapsed);scaleX=LoyableStartupTimeline.brandScale(elapsed);scaleY=scaleX}.testTag("loyable-startup-naxa"),contentScale=ContentScale.Fit)
   Image(product,null,Modifier.width(logoWidth).heightIn(max=logoHeight).graphicsLayer{val elapsed=time.value;alpha=LoyableStartupTimeline.productAlpha(elapsed);scaleX=LoyableStartupTimeline.productScale(elapsed);scaleY=scaleX}.testTag("loyable-startup-product"),contentScale=ContentScale.Fit)
  }
 }
}
