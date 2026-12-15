package cm.naxa.grillad

import org.junit.Assert.*
import org.junit.Test

class GrilladConnectPreparationTest {
 @Test fun exactAssociationKeepsExplicitPreparationOrder(){
  assertEquals(GrilladPreparationComposition("fish",listOf("plantain","miondo"),2),grilladPreparationComposition(listOf("miondo","fish","plantain"),"fish",listOf("plantain","miondo"),2))
 }
 @Test fun incompleteOrAmbiguousAssociationFallsBackToAllLines(){
  val ids=listOf("fish","plantain")
  assertNull(grilladPreparationComposition(ids,"fish",emptyList(),1))
  assertNull(grilladPreparationComposition(ids,"fish",listOf("plantain","plantain"),1))
  assertNull(grilladPreparationComposition(ids,"fish",listOf("other"),1))
  assertNull(grilladPreparationComposition(ids,"fish",listOf("plantain"),0))
  assertNull(grilladPreparationComposition(listOf("fish","fish"),"fish",emptyList(),1))
  assertNull(grilladPreparationComposition(ids,"fish",listOf("fish"),1))
 }
 @Test fun compositionWithoutOptionalSidesIsValid(){
  assertEquals(GrilladPreparationComposition("fish",emptyList(),1),grilladPreparationComposition(listOf("fish"),"fish",emptyList(),1))
 }
}
