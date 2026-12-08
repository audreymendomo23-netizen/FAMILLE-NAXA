package cm.naxa.zipple

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.Easing
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Photometric curves reconstructed from the provided 30 fps reference.
 * Blackout samples: 14.433–14.700; recovery 14.767–15.000;
 * light transition: 11.600–11.933. Linear interpolation between observed samples. */
internal object ZippleLampReference {
 const val OFF_MS=267
 const val BLACK_MS=100
 const val NIGHT_MS=233
 const val DAY_MS=333
 const val CORD_MS=700
 private fun curve(samples:FloatArray)=Easing{fraction->
  val x=fraction.coerceIn(0f,1f)*(samples.size-1)
  val i=x.toInt().coerceAtMost(samples.size-2)
  samples[i]+(samples[i+1]-samples[i])*(x-i)
 }
 val extinction=curve(floatArrayOf(0f,.274f,.339f,.545f,.664f,.783f,.888f,.984f,1f))
 val recovery=curve(floatArrayOf(0f,.24f,.53f,.71f,.83f,.89f,.94f,1f))
 val daylight=curve(floatArrayOf(0f,.033f,.089f,.195f,.329f,.496f,.655f,.797f,.909f,.970f,1f))
}
internal class ZippleLampMotion {
 val veil=Animatable(0f)
 val angle=Animatable(0f)
 val lengthRatio=Animatable(1f)
 var busy by mutableStateOf(false);private set
 var oldFrame by mutableStateOf<ImageBitmap?>(null);private set
 var lampLit by mutableStateOf<Boolean?>(null);private set
 suspend fun play(wasDark:Boolean,captureDarkFrame:suspend ()->ImageBitmap?,changeTheme:()->Unit){
  if(busy)return
  busy=true
  try{
   veil.snapTo(0f);angle.snapTo(0f);lengthRatio.snapTo(1f)
   // Capture only to RAM, never to disk. The old dark frame crossfades into
   // the actual light UI, not a white rectangle. Keep the lamp above both.
   if(wasDark)oldFrame=captureDarkFrame()
   lampLit=wasDark
   coroutineScope{
    launch{
     angle.animateTo(-17f,tween(133,easing=FastOutSlowInEasing))
     angle.animateTo(-20f,tween(67,easing=LinearEasing))
     angle.animateTo(-6f,tween(233,easing=FastOutSlowInEasing))
     angle.animateTo(0f,tween(267,easing=FastOutSlowInEasing))
    }
    launch{
     lengthRatio.animateTo(.43f,tween(133,easing=FastOutSlowInEasing))
     lengthRatio.animateTo(.58f,tween(67,easing=LinearEasing))
     lengthRatio.animateTo(1f,tween(500,easing=FastOutSlowInEasing))
    }
    if(!wasDark){
     veil.animateTo(1f,tween(ZippleLampReference.OFF_MS,easing=ZippleLampReference.extinction))
     changeTheme()
     delay(ZippleLampReference.BLACK_MS.toLong())
     veil.animateTo(0f,tween(ZippleLampReference.NIGHT_MS,easing=ZippleLampReference.recovery))
    }else{
     if(oldFrame!=null){
      veil.snapTo(1f)
      changeTheme()
      veil.animateTo(0f,tween(ZippleLampReference.DAY_MS,easing=ZippleLampReference.daylight))
     }else{
      // No screenshot available: no artificial white flash.
      changeTheme()
     }
    }
   }
  }finally{oldFrame=null;lampLit=null;busy=false}
 }
}
@Composable internal fun ZippleHangingLamp(dark:Boolean,locale:String,motion:ZippleLampMotion,cord:Dp,modifier:Modifier=Modifier,onToggle:()->Unit){
 val action=when(locale){"en"->if(dark)"Turn on the light" else "Turn off the light";"ar"->if(dark)"تشغيل الضوء" else "إطفاء الضوء";"ff-CM"->if(dark)"Huɓɓin jayngol" else "Ñif jayngol";else->if(dark)"Allumer la lumière" else "Éteindre la lumière"}
 val state=when(locale){"en"->if(dark)"Dark mode" else "Light mode";"ar"->if(dark)"الوضع الداكن" else "الوضع الفاتح";"ff-CM"->if(dark)"Jemma" else "Ñalawma";else->if(dark)"Mode nuit" else "Mode jour"}
 val lit=motion.lampLit?:!dark
 Box(modifier.width(80.dp).height(cord+36.dp)){
  Canvas(Modifier.matchParentSize()){
   val pivot=Offset(size.width*.63f,0f)
   val length=cord.toPx()*motion.lengthRatio.value
   rotate(motion.angle.value,pivot){
    val tip=Offset(pivot.x,length)
    val socket=Color(0xff77716a)
    val cordPath=Path().apply{moveTo(pivot.x,pivot.y);quadraticTo(pivot.x+length*.08f*(1f-motion.lengthRatio.value),length*.55f,tip.x,tip.y)}
    drawPath(cordPath,if(dark)Color(0xff777777) else Color(0xff454545),style=androidx.compose.ui.graphics.drawscope.Stroke(width=1.1.dp.toPx(),cap=StrokeCap.Round))
    val center=tip+Offset(0f,12.dp.toPx())
    if(lit){
     val glow=14.dp.toPx()
     drawCircle(Brush.radialGradient(listOf(Color(0xffffd881).copy(alpha=.60f),Color(0xffffd881).copy(alpha=.15f),Color.Transparent),center=center,radius=glow),radius=glow,center=center)
    }
    drawRoundRect(socket,topLeft=tip+Offset(-2.6.dp.toPx(),-2.dp.toPx()),size=Size(5.2.dp.toPx(),7.dp.toPx()),cornerRadius=androidx.compose.ui.geometry.CornerRadius(1.2.dp.toPx()))
    val x=tip.x;val y=tip.y;val u=1.dp.toPx()
    val bulb=Path().apply{
     moveTo(x-2*u,y+5*u)
     cubicTo(x-2*u,y+8*u,x-5*u,y+8*u,x-5*u,y+12*u)
     cubicTo(x-5*u,y+19*u,x+5*u,y+19*u,x+5*u,y+12*u)
     cubicTo(x+5*u,y+8*u,x+2*u,y+8*u,x+2*u,y+5*u)
     close()
    }
    drawPath(bulb,if(lit)Color(0xffffe1a0) else Color(0xff454545))
    drawLine(if(lit)Color(0xfffff4d0) else Color(0xff797979),Offset(x-1.8f*u,y+10*u),Offset(x+1.8f*u,y+10*u),strokeWidth=u,cap=StrokeCap.Round)
   }
  }
  Box(Modifier.align(Alignment.BottomEnd).width(64.dp).height(48.dp).testTag("zipple-theme-toggle").semantics{contentDescription=action;stateDescription=state}.clickable(enabled=!motion.busy,role=Role.Switch,onClick=onToggle))
 }
}
