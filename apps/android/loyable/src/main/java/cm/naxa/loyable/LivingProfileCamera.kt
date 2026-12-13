package cm.naxa.loyable

import android.content.Context
import android.content.ContextWrapper
import android.graphics.Bitmap
import android.graphics.Matrix
import android.util.Size
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.SecureFlagPolicy
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlinx.coroutines.delay

private fun profileCameraOwner(context:Context):LifecycleOwner? =
 when(context){is LifecycleOwner->context;is ContextWrapper->if(context.baseContext===context)null else profileCameraOwner(context.baseContext);else->null}

/** Explicit, memory-only capture inside the authenticated activity. Never launch an external camera. */
@Composable internal fun LivingProfileCamera(labels:List<String>,isAuthorized:()->Boolean,onClose:()->Unit,onCaptured:(String)->Unit,onFailure:()->Unit){
 val context=LocalContext.current
 val owner=remember(context){profileCameraOwner(context)}
 val authorized by rememberUpdatedState(isAuthorized)
 val close by rememberUpdatedState(onClose)
 val captured by rememberUpdatedState(onCaptured)
 val failure by rememberUpdatedState(onFailure)
 if(owner==null){LaunchedEffect(Unit){failure()};return}
 val main=remember(context){ContextCompat.getMainExecutor(context)}
 val worker=remember{Executors.newSingleThreadExecutor()}
 val active=remember{AtomicBoolean(true)}
 val previewView=remember(context){PreviewView(context).apply{implementationMode=PreviewView.ImplementationMode.COMPATIBLE;scaleType=PreviewView.ScaleType.FILL_CENTER}}
 val preview=remember{Preview.Builder().build()}
 val capture=remember{ImageCapture.Builder().setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY).setResolutionSelector(ResolutionSelector.Builder().setResolutionStrategy(ResolutionStrategy(Size(1600,1200),ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER)).build()).build()}
 var ready by remember{mutableStateOf(false)}
 var busy by remember{mutableStateOf(false)}
 fun allowed()=active.get()&&owner.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)&&authorized()
 fun dismiss(){active.set(false);close()}
 LaunchedEffect(Unit){while(active.get()){if(!authorized()){dismiss();break};delay(250)}}
 DisposableEffect(owner,previewView){
  var provider:ProcessCameraProvider?=null
  val observer=LifecycleEventObserver{_,event->if(event==Lifecycle.Event.ON_STOP){active.set(false);provider?.unbind(preview,capture);close()}}
  owner.lifecycle.addObserver(observer)
  val streamObserver=androidx.lifecycle.Observer<PreviewView.StreamState>{ready=it==PreviewView.StreamState.STREAMING}
  previewView.previewStreamState.observe(owner,streamObserver)
  val future=ProcessCameraProvider.getInstance(context)
  future.addListener({
   if(!active.get()||!owner.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)||!authorized())return@addListener
   try{
    val p=future.get();provider=p
    val selector=if(p.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA))CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
    preview.setSurfaceProvider(previewView.surfaceProvider)
    p.bindToLifecycle(owner,selector,preview,capture)
   }catch(_:Exception){if(allowed())failure()}
  },main)
  onDispose{
   active.set(false)
   previewView.previewStreamState.removeObserver(streamObserver)
   owner.lifecycle.removeObserver(observer)
   provider?.unbind(preview,capture)
   worker.shutdown()
  }
 }
 Dialog(onDismissRequest={dismiss()},properties=DialogProperties(securePolicy=SecureFlagPolicy.SecureOn)){
  Surface(shape=MaterialTheme.shapes.large){
   val frameMax=(LocalConfiguration.current.screenHeightDp.dp-252.dp).coerceIn(112.dp,340.dp)
   Column(
    Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(14.dp),
    horizontalAlignment=Alignment.CenterHorizontally,
    verticalArrangement=Arrangement.spacedBy(8.dp),
   ){
    Text(labels[0],style=MaterialTheme.typography.titleMedium,modifier=Modifier.fillMaxWidth())
    Text(labels[5],style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant,modifier=Modifier.fillMaxWidth())
    Box(
     Modifier.widthIn(max=frameMax).fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(14.dp)).background(Color.Black),
    ){
     AndroidView(factory={previewView},modifier=Modifier.matchParentSize().testTag("living-camera-preview"))
     ProfileCameraFrame(Modifier.matchParentSize())
    }
    if(!ready||busy){
     LinearProgressIndicator(Modifier.fillMaxWidth())
     Text(if(busy)labels[7] else labels[6],style=MaterialTheme.typography.bodySmall,
      modifier=Modifier.fillMaxWidth().semantics{liveRegion=LiveRegionMode.Polite})
    }
    Button(enabled=ready&&!busy,onClick={
     if(!allowed())return@Button
     busy=true
     previewView.display?.let{capture.targetRotation=it.rotation}
     try{
      capture.takePicture(main,object:ImageCapture.OnImageCapturedCallback(){
       override fun onCaptureSuccess(image:ImageProxy){
        if(!allowed()){image.close();return}
        worker.execute{
        var raw:Bitmap?=null
        var rotated:Bitmap?=null
        val value=try{
         if(!active.get())null else{
          require(image.width>0&&image.height>0&&image.width.toLong()*image.height<=16_000_000L)
          val bitmap=image.toBitmap();raw=bitmap
          val matrix=Matrix().apply{postRotate(image.imageInfo.rotationDegrees.toFloat())}
          val upright=Bitmap.createBitmap(bitmap,0,0,bitmap.width,bitmap.height,matrix,true);rotated=upright
          normalizeProfileBitmap(upright)
         }
        }catch(_:Exception){null}finally{if(rotated!==raw)rotated?.recycle();raw?.recycle();image.close()}
        main.execute{if(allowed()){busy=false;if(value!=null)captured(value)else failure()}}
        }
       }
       override fun onError(exception:ImageCaptureException){main.execute{if(allowed()){busy=false;failure()}}}
      })
     }catch(_:Exception){busy=false;if(allowed())failure()}
    },modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-camera-capture")){Text(labels[3])}
    TextButton(onClick={dismiss()},modifier=Modifier.fillMaxWidth().heightIn(min=48.dp).testTag("living-camera-close")){Text(labels[4])}
   }
  }
 }
}

// Decorative only. The centred square matches the crop direction without suggesting an exact bitmap crop.
@Composable
private fun ProfileCameraFrame(modifier:Modifier){
 Canvas(modifier){
  val inset=size.minDimension*.13f
  val leg=size.minDimension*.11f
  val left=inset;val right=size.width-inset
  val top=inset;val bottom=size.height-inset
  val corners=listOf(
   Triple(Offset(left,top),Offset(left+leg,top),Offset(left,top+leg)),
   Triple(Offset(right,top),Offset(right-leg,top),Offset(right,top+leg)),
   Triple(Offset(left,bottom),Offset(left+leg,bottom),Offset(left,bottom-leg)),
   Triple(Offset(right,bottom),Offset(right-leg,bottom),Offset(right,bottom-leg)),
  )
  for((corner,horizontal,vertical) in corners){
   for(edge in listOf(horizontal,vertical)){
    drawLine(Color.Black.copy(alpha=.68f),corner,edge,5.dp.toPx(),StrokeCap.Round)
    drawLine(Color.White,corner,edge,2.dp.toPx(),StrokeCap.Round)
   }
  }
 }
}
