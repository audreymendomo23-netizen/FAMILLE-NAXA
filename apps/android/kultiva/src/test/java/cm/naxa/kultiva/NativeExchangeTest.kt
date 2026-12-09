package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeExchangeTest{
 @Test fun quoteAndLocalModerationReplay(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"))
  add(FarmCommand("h","event.record","f","h",cycleId="c",type="harvest",date="2026-12-02",name="H",quantity=1000,unit="g"))
  val q=FarmCommand("q","exchange.quote","f","q",lotId="h",name="Maïs",buyerAlias="B",quantity=1000,priceXafPerKg=500,crop="2026-12-05",date="2026-12-03",reference="Q")
  add(q);add(q.copy(id="co",kind="exchange.counter",expectedVersion=1,priceXafPerKg=600,reference="C"))
  val a=FarmCommand("a","exchange.accept","f","q",lotId="r",offerId="o",date="2026-12-03",reference="A",structure="confirmed",expectedVersion=2)
  assertNull(Agriculture.apply(s,a.copy(date="2026-12-06")).state);add(a);assertEquals(600L,s.orders.first().totalXaf);assertEquals("unverified",s.orders.first().paymentState);assertTrue(Agriculture.apply(s,a).duplicate)
  add(FarmCommand("d","exchange.dispute","f","d",plotId="r",name="Quantité",date="2026-12-03",reference="D"))
  add(FarmCommand("dr","exchange.resolve","f","d",type="agreement_declared",structure="confirmed",date="2026-12-03",reference="DR",expectedVersion=1));assertEquals("reserved",s.orders.first().state)
  add(FarmCommand("post","exchange.post","f","post",name="Observation",structure="confirmed",date="2026-12-03",reference="P"))
  add(FarmCommand("rep","exchange.report","f","rep",plotId="post",name="Signalement",date="2026-12-03",reference="R"))
  add(FarmCommand("mod","exchange.moderate","f","rep",type="hide",structure="confirmed",date="2026-12-03",reference="M",expectedVersion=1));assertTrue(s.nativePosts.first().hidden);assertTrue(NativeLocalRecovery.verify(s))
 }
}
