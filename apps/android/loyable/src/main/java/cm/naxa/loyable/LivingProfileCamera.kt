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
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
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
   Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
    Text(labels[0],style=MaterialTheme.typography.titleLarge)
    AndroidView(factory={previewView},modifier=Modifier.fillMaxWidth().aspectRatio(1f).testTag("living-camera-preview"))
    if(!ready||busy)LinearProgressIndicator(Modifier.fillMaxWidth())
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
    },modifier=Modifier.fillMaxWidth().testTag("living-camera-capture")){Text(labels[3])}
    TextButton(onClick={dismiss()},modifier=Modifier.fillMaxWidth().testTag("living-camera-close")){Text(labels[4])}
   }
  }
 }
}
