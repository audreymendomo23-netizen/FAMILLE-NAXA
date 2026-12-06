package cm.naxa.naxaservices

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.ImageFormat
import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraDevice
import android.hardware.camera2.CameraManager
import android.location.Location
import android.location.LocationManager
import android.media.ImageReader
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import androidx.lifecycle.Lifecycle
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

/** OS sensor simulation on the actual application package, not a physical-phone
 * or native attendance UI/receipt proof. No credentials, upload or location log. */
@RunWith(AndroidJUnit4::class)
class B1PhysicalSensorSimulationTest {
 @Test fun osPermissionsSensorsAndLifecycle() {
  val phase=InstrumentationRegistry.getArguments().getString("nsSensorPhase")
  assumeTrue("Dedicated B1-07 emulator recipe only",phase!=null)
  check(phase=="denied"||phase=="granted")
  val c=ApplicationProvider.getApplicationContext<Context>()
  fun granted(p:String)=c.checkSelfPermission(p)==PackageManager.PERMISSION_GRANTED
  if(phase=="denied"){
   assertFalse(granted(Manifest.permission.ACCESS_FINE_LOCATION))
   assertFalse(granted(Manifest.permission.ACCESS_COARSE_LOCATION))
   assertFalse(granted(Manifest.permission.CAMERA))
   println("B1_ANDROID_OS_PERMISSION_DENIED_PASS")
   return
  }
  assertTrue(granted(Manifest.permission.ACCESS_FINE_LOCATION))
  assertTrue(granted(Manifest.permission.CAMERA))
  assertFalse(granted(Manifest.permission.RECORD_AUDIO))
  ActivityScenario.launch(MainActivity::class.java).use{scenario->
  assertEquals(Lifecycle.State.RESUMED,scenario.state)
  val lm=c.getSystemService(LocationManager::class.java)
  val provider="ns_b1_emulator_fixture"
  @Suppress("DEPRECATION")
  lm.addTestProvider(provider,false,false,false,false,true,true,true,1,1)
  try {
   lm.setTestProviderEnabled(provider,true)
   val point=Location(provider).apply{
    latitude=4.05;longitude=9.7;accuracy=10f
    time=System.currentTimeMillis();elapsedRealtimeNanos=SystemClock.elapsedRealtimeNanos()
   }
   lm.setTestProviderLocation(provider,point)
   var found:Location?=null
   for(i in 0..30){
    found=lm.getLastKnownLocation(provider)
    if(found!=null)break
    Thread.sleep(100)
   }
   assertNotNull(found)
   @Suppress("DEPRECATION")
   assertTrue(found!!.isFromMockProvider)
   println("B1_ANDROID_OS_MOCK_LOCATION_FLAG_PASS")
  }finally{lm.removeTestProvider(provider)}
  val cm=c.getSystemService(CameraManager::class.java)
  val id=cm.cameraIdList.firstOrNull{cm.getCameraCharacteristics(it).get(CameraCharacteristics.LENS_FACING)==CameraCharacteristics.LENS_FACING_FRONT}
  assertNotNull("Emulated front camera unavailable",id)
  val size=cm.getCameraCharacteristics(id!!).get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)!!.getOutputSizes(ImageFormat.JPEG).minByOrNull{it.width.toLong()*it.height}!!
  val worker=HandlerThread("ns-b1-camera").apply{start()}
  val h=Handler(worker.looper)
  val ready=CountDownLatch(1);val configured=CountDownLatch(1);val frame=CountDownLatch(1)
  val device=AtomicReference<CameraDevice?>();val session=AtomicReference<CameraCaptureSession?>()
  val bytes=java.util.concurrent.atomic.AtomicInteger(0)
  val reader=ImageReader.newInstance(size.width,size.height,ImageFormat.JPEG,2)
  try{
   reader.setOnImageAvailableListener({r->r.acquireNextImage()?.use{im->bytes.set(im.planes[0].buffer.remaining());frame.countDown()}},h)
   cm.openCamera(id,object:CameraDevice.StateCallback(){
    override fun onOpened(camera:CameraDevice){device.set(camera);ready.countDown()}
    override fun onDisconnected(camera:CameraDevice){camera.close();ready.countDown()}
    override fun onError(camera:CameraDevice,error:Int){camera.close();ready.countDown()}
   },h)
   assertTrue(ready.await(15,TimeUnit.SECONDS))
   val camera=checkNotNull(device.get())
   @Suppress("DEPRECATION")
   camera.createCaptureSession(listOf(reader.surface),object:CameraCaptureSession.StateCallback(){
    override fun onConfigured(s:CameraCaptureSession){session.set(s);configured.countDown()}
    override fun onConfigureFailed(s:CameraCaptureSession){configured.countDown()}
   },h)
   assertTrue(configured.await(15,TimeUnit.SECONDS))
   checkNotNull(session.get()).capture(camera.createCaptureRequest(CameraDevice.TEMPLATE_STILL_CAPTURE).apply{addTarget(reader.surface)}.build(),null,h)
   assertTrue(frame.await(15,TimeUnit.SECONDS));assertTrue(bytes.get()>0)
   println("B1_ANDROID_EMULATED_FRONT_JPEG_PASS_NO_MIC")
  }finally{session.get()?.close();device.get()?.close();reader.close();worker.quitSafely();worker.join(5000)}
   scenario.moveToState(Lifecycle.State.CREATED)
   assertEquals(Lifecycle.State.CREATED,scenario.state)
   scenario.moveToState(Lifecycle.State.RESUMED)
   assertEquals(Lifecycle.State.RESUMED,scenario.state)
  }
  println("B1_ANDROID_ACTUAL_APP_LIFECYCLE_PASS_NO_ATTENDANCE_WRITE")
 }
}
