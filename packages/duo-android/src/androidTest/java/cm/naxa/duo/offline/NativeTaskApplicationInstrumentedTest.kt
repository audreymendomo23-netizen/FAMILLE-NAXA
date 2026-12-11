package cm.naxa.duo.offline
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
@RunWith(AndroidJUnit4::class)
class NativeTaskApplicationInstrumentedTest {
 private fun id(n:Int)="00000000-0000-4000-8000-"+n.toString().padStart(12,'0')
 @Test fun applicationProviderExplicitActivationAndClear(){
  val context=InstrumentationRegistry.getInstrumentation().targetContext
  val app=context.applicationContext as DuoTaskApplication
  val appId=if(context.packageName=="cm.naxa.naxahotel")"naxa-hotel" else "campus237"
  val other=if(appId=="naxa-hotel")"campus237" else "naxa-hotel"
  val selection=NativeTaskIdentitySelection(appId,id(101),id(102))
  app.clearFamilyTaskSession()
  try{
   assertNull(app.workspaceHost(appId))
   val credentials=NativeFamilyCredentialSource{null}
   assertTrue(runCatching{app.installFamilyTaskSession(selection.copy(appId=other),"https://fixture.invalid",credentials)}.isFailure)
   assertTrue(runCatching{app.installFamilyTaskSession(selection,"http://fixture.invalid",credentials)}.isFailure)
   app.installFamilyTaskSession(selection,"https://fixture.invalid",credentials)
   val host=app.workspaceHost(appId)
   assertTrue(host is NativeTaskActionsHost)
   assertNull(host!!.session.value)
   assertNull(app.workspaceHost(other))
   app.clearFamilyTaskSession()
   assertNull(app.workspaceHost(appId));assertNull(host.session.value)
  }finally{app.clearFamilyTaskSession()}
 }
}
