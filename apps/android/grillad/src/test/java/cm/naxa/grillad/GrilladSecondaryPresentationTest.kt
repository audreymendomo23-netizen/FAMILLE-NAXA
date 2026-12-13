package cm.naxa.grillad
import org.junit.Assert.*
import org.junit.Test
class GrilladSecondaryPresentationTest{
 @Test fun unreadFilterNeverMarksOrHidesUnreadItems(){
  assertTrue(grilladNoticeVisible(false,true))
  assertFalse(grilladNoticeVisible(true,true))
  assertTrue(grilladNoticeVisible(false,false))
  assertTrue(grilladNoticeVisible(true,false))
 }
}
