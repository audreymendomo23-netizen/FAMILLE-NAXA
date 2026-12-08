package cm.naxa.loyable

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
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

/** The theme is changed once, beneath a full-screen illumination veil.
 * Reference timing is reconstructed from the supplied 30 fps recording.
 * Nothing is animated when this state is first constructed. */
internal class LivingLampMotion {
 val veil=Animatable(0f)
 val angle=Animatable(0f)
 var busy by mutableStateOf(false);private set
 var whiteVeil by mutableStateOf(false);private set
 var lampLit by mutableStateOf<Boolean?>(null);private set
 suspend fun play(wasDark:Boolean,changeTheme:()->Unit){
  if(busy)return
  busy=true
  try{
   veil.snapTo(0f);angle.snapTo(0f);whiteVeil=wasDark
   lampLit=wasDark
   coroutineScope{
    launch{
     angle.animateTo(-7f,tween(85,easing=FastOutSlowInEasing))
     angle.animateTo(9f,tween(120,easing=FastOutSlowInEasing))
     angle.animateTo(-4f,tween(140,easing=FastOutSlowInEasing))
     angle.animateTo(2f,tween(115,easing=FastOutSlowInEasing))
     angle.animateTo(0f,tween(120,easing=FastOutSlowInEasing))
    }
    if(!wasDark){
     veil.animateTo(1f,tween(260,easing=LinearEasing))
     changeTheme()
     delay(33)
     veil.animateTo(0f,tween(210,easing=FastOutSlowInEasing))
    }else{
     veil.animateTo(0.96f,tween(190,easing=LinearEasing))
     changeTheme()
     veil.animateTo(0f,tween(160,easing=FastOutSlowInEasing))
    }
   }
  }finally{lampLit=null;busy=false}
 }
}

@Composable internal fun LivingHangingLamp(dark:Boolean,locale:String,motion:LivingLampMotion,cord:Dp,modifier:Modifier=Modifier,onToggle:()->Unit){
 val action=when(locale){"en"->if(dark)"Turn on the light" else "Turn off the light";"ar"->if(dark)"تشغيل الضوء" else "إطفاء الضوء";"ff-CM"->if(dark)"Huɓɓin jayngol" else "Ñif jayngol";else->if(dark)"Allumer la lumière" else "Éteindre la lumière"}
 val state=when(locale){"en"->if(dark)"Dark mode" else "Light mode";"ar"->if(dark)"الوضع الداكن" else "الوضع الفاتح";"ff-CM"->if(dark)"Jemma" else "Ñalawma";else->if(dark)"Mode nuit" else "Mode jour"}
 val lit=motion.lampLit?:!dark
 Box(modifier.width(80.dp).height(cord+36.dp)){
  Canvas(Modifier.matchParentSize()){
   val pivot=Offset(size.width*.63f,0f)
   val length=cord.toPx()
   rotate(motion.angle.value,pivot){
    val tip=Offset(pivot.x,length)
    val socket=Color(0xff77716a)
    drawLine(if(dark)Color(0xff777777) else Color(0xff454545),pivot,tip,strokeWidth=1.1.dp.toPx(),cap=StrokeCap.Round)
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
  Box(Modifier.align(Alignment.BottomEnd).width(64.dp).height(48.dp).testTag("living-theme-toggle").semantics{contentDescription=action;stateDescription=state}.clickable(enabled=!motion.busy,role=Role.Switch,onClick=onToggle))
 }
}
