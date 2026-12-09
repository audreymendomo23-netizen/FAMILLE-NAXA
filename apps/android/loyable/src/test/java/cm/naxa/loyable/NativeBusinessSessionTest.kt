package cm.naxa.loyable

import org.junit.Assert.*
import org.junit.Test

class NativeBusinessSessionTest {
 private val now=1000L
 private val base=NativeSession("member","org","owner",2000L,"synthetic",null,"device",false,true)
 @Test fun expiryAndMandatoryActivationFailClosed(){
  assertTrue(nativeBusinessSessionValid(base,now))
  assertFalse(nativeBusinessSessionValid(base.copy(expiresAt=now),now))
  assertFalse(nativeBusinessSessionValid(base.copy(expiresAt=now-1),now))
  assertFalse(nativeBusinessSessionValid(base.copy(mustChange=true),now))
 }
 @Test fun nonOwnerMustCompleteBothOnboardingSteps(){
  for(role in listOf("tenant","support","manager")){
   val s=base.copy(role=role)
   assertFalse(nativeBusinessSessionValid(s,now))
   assertFalse(nativeBusinessSessionValid(s.copy(discoveryCompleted=true),now))
   assertFalse(nativeBusinessSessionValid(s.copy(tourCompleted=true),now))
   assertTrue(nativeBusinessSessionValid(s.copy(discoveryCompleted=true,tourCompleted=true),now))
  }
 }
}
