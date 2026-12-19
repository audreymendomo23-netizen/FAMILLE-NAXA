package cm.naxa.zipple

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.dp

// Compact, decorative outline icons: labels remain the authoritative accessible names.
@Composable internal fun ZippleDestinationIcon(id:String,selected:Boolean){
 val color=LocalContentColor.current
 Canvas(Modifier.size(24.dp).clearAndSetSemantics{}){
  val unit=size.minDimension/24f
  val w=(if(selected)2.2f else 1.8f)*unit
  fun point(x:Float,y:Float)=Offset(x*unit,y*unit)
  fun line(x1:Float,y1:Float,x2:Float,y2:Float)=drawLine(color,point(x1,y1),point(x2,y2),w,StrokeCap.Round)
  fun rect(x:Float,y:Float,dx:Float,dy:Float)=drawRoundRect(color,point(x,y),Size(dx*unit,dy*unit),CornerRadius(2*unit),style=Stroke(w))
  fun circle(x:Float,y:Float,r:Float)=drawCircle(color,r*unit,point(x,y),style=Stroke(w))
  when(id){
   "home"->{line(3f,11f,12f,3f);line(12f,3f,21f,11f);line(5f,10f,5f,21f);line(19f,10f,19f,21f);line(5f,21f,19f,21f);rect(10f,14f,4f,7f)}
   "orders"->{rect(5f,3f,14f,18f);line(8f,8f,16f,8f);line(8f,12f,16f,12f);line(8f,16f,14f,16f)}
   "cash"->{rect(3f,7f,18f,13f);line(3f,11f,21f,11f);line(7f,16f,11f,16f)}
   "tables"->{rect(5f,5f,14f,9f);line(7f,14f,7f,21f);line(17f,14f,17f,21f)}
   "stations"->{line(5f,17f,19f,17f);line(3f,20f,21f,20f);line(5f,17f,7f,11f);line(7f,11f,12f,8f);line(12f,8f,17f,11f);line(17f,11f,19f,17f);circle(12f,5f,1f)}
   "missions"->{rect(3f,6f,11f,11f);line(14f,10f,18f,10f);line(18f,10f,21f,14f);line(21f,14f,21f,17f);line(14f,17f,21f,17f);circle(7f,19f,2f);circle(18f,19f,2f)}
   "attendance"->{circle(12f,12f,9f);line(12f,6f,12f,12f);line(12f,12f,16f,14f)}
   "pilotage"->{line(4f,20f,20f,20f);line(6f,16f,6f,12f);line(12f,16f,12f,8f);line(18f,16f,18f,4f)}
   "notifications"->{rect(7f,5f,10f,12f);line(5f,17f,19f,17f);line(10f,20f,14f,20f)}
   "support","tickets"->{rect(3f,4f,18f,13f);line(7f,17f,7f,21f);line(7f,21f,12f,17f);line(7f,9f,17f,9f);line(7f,13f,14f,13f)}
   "stock","erp_write"->{rect(3f,6f,18f,15f);line(3f,10f,21f,10f);line(9f,14f,15f,14f);line(5f,3f,19f,3f)}
   "team","planning","hr"->{circle(9f,8f,4f);circle(17f,9f,3f);line(3f,20f,3f,17f);line(3f,17f,7f,14f);line(7f,14f,12f,14f);line(12f,14f,15f,17f);line(15f,17f,15f,20f);line(17f,14f,21f,17f);line(21f,17f,21f,20f)}
   "table_bill","split","documents","billing"->{rect(5f,3f,14f,18f);line(8f,7f,16f,7f);line(8f,11f,13f,11f);line(8f,16f,10f,16f);line(14f,16f,16f,16f)}
   "floor"->{rect(3f,3f,18f,18f);line(11f,3f,11f,10f);line(11f,10f,15f,10f);line(3f,15f,9f,15f)}
   "connections"->{circle(6f,12f,3f);circle(18f,6f,3f);circle(18f,18f,3f);line(9f,11f,15f,7f);line(9f,13f,15f,17f)}
   else->{rect(4f,4f,6f,6f);rect(14f,4f,6f,6f);rect(4f,14f,6f,6f);rect(14f,14f,6f,6f)}
  }
 }
}
