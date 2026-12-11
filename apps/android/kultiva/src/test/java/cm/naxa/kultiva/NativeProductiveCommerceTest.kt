package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeProductiveCommerceTest{
 @Test fun sharedCostReserveDispatchHoldReplay(){
  var s=FarmState();fun add(c:FarmCommand){val r=Agriculture.apply(s,c);s=checkNotNull(r.state){c.kind+": "+r.reason}};fun deny(c:FarmCommand){assertNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("cy","cycle.create","f","cy",plotId="p",crop="Maïs",date="2026-12-01"))
  add(FarmCommand("h","sector.herd.create","f","h",name="H",crop="volaille",studioValue=10,date="2026-12-01"));add(FarmCommand("eg","health.product","f","eg",plotId="h",date="2026-12-02",reference="EG",type="eggs",studioValue=10))
  add(FarmCommand("out","production.outputRegister","f","out",lotId="eg",type="eggs",name="A",date="2026-12-04",reference="O",structure="confirmed"))
  add(FarmCommand("entry","ledger.post","f","entry",date="2026-12-03",reference="E",name="600",type="500",studioValue=1000))
  add(FarmCommand("ca","costallocation.assign","f","ca",date="2026-12-04",reference="CA",plotId="entry",cycleId="cy",studioValue=600,structure="distinct_declared"))
  val cost=FarmCommand("cost","production.outputCost","f","cost",lotId="out",plotId="entry",date="2026-12-04",reference="COST",studioValue=400,type="distinct_declared",structure="confirmed");deny(cost.copy(studioValue=401));add(cost);assertEquals("400",NativeProductionOperations.productiveCost(s,s.nativeProductiveOutputs.first()).first)
  fun op(id:String,action:String,v:Long,link:String="",actor:String="B",q:Long=0,amount:Long=0,external:String="EXT")=FarmCommand(id,"production.outputCommerce","f",id,lotId="out",offerId=link,type=action,name="preuve",buyerAlias=actor,crop=external,date="2026-12-04",reference=id,structure="confirmed",studioSecond=v,studioValue=q,priceXafPerKg=amount)
  deny(op("bad","review",0,"q"));add(FarmCommand("q","production.animalProductQuality","f","q",lotId="eg",date="2026-12-04",reference="Q",name="Contrôle",studioValue=40,structure="confirmed"))
  add(op("rev","review",0,"q","A"));deny(op("bad","reserve",1,q=11,amount=1000));deny(op("bad","reserve",1,actor="a",q=2,amount=1000));add(op("res","reserve",1,q=3,amount=1000,external="C"))
  assertEquals(3L,NativeProductionOperations.commerceView(s,s.nativeProductiveOutputs.first()).reserved);add(op("del","dispatch",2,"res"));assertEquals(7L,NativeProductionOperations.balance(s,s.nativeProductiveOutputs.first()).quantity);deny(op("dup","dispatch",3,"res"))
  add(op("res2","reserve",3,q=2,amount=600,external="C"));add(FarmCommand("hold","health.hold","f","hold",plotId="h",date="2026-12-04",reference="HOLD",type="quarantine",crop="2026-12-05",name="Contrôle"));deny(op("blocked","dispatch",4,"res2"));add(op("cancel","cancel",4,"res2"));assertEquals(7L,NativeProductionOperations.balance(s,s.nativeProductiveOutputs.first()).quantity);assertTrue(NativeLocalRecovery.verify(s))
 }
}
