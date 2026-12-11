package cm.naxa.duo.offline

import android.app.Application

// Process-local activation point for the authenticated family login flow.
// No token, URL, fabricated scope or credential is stored in APK or persistent preferences.
class DuoTaskApplication:Application(),NativeWorkspaceHostProvider {
 private data class Binding(val appId:String,val identity:NativeTaskIdentityHost,val host:NativeTaskActionsHost)
 @Volatile private var binding:Binding?=null
 private fun appId()=when(packageName){"cm.naxa.naxahotel"->"naxa-hotel";"cm.naxa.campus237"->"campus237";else->error("APP")}
 @Synchronized fun installFamilyTaskSession(selection:NativeTaskIdentitySelection,origin:String,credentials:NativeFamilyCredentialSource){
  require(selection.appId==appId())
  val identity=NativeTaskIdentityHost(selection,origin,credentials)
  val host=NativeTaskHttpsHost(identity,origin,NativeTaskSessionToken(identity::token))
  binding?.identity?.revoke()
  binding=Binding(selection.appId,identity,host)
 }
 @Synchronized fun clearFamilyTaskSession(){binding?.identity?.revoke();binding=null}
 override fun workspaceHost(appId:String):NativeWorkspaceHost?=binding?.takeIf{it.appId==appId}?.host
}
