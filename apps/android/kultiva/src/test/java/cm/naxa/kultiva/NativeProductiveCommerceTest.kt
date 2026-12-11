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
 @Test fun milkFishCaptureEvidenceAndUnits(){
  var s=FarmState();fun add(c:FarmCommand){val r=Agriculture.apply(s,c);s=checkNotNull(r.state){c.kind+": "+r.reason}};fun deny(c:FarmCommand){assertNull(Agriculture.apply(s,c).state)}
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("g","farm.create","g","g",name="G",structure="individual"))
  add(FarmCommand("h","sector.herd.create","f","h",name="H",crop="bovin",studioValue=3,date="2026-12-01"));add(FarmCommand("milk","health.product","f","milk",plotId="h",date="2026-12-02",reference="MILK",type="milk",studioValue=5000))
  add(FarmCommand("pond","sector.pond.create","f","pond",name="B",areaM2=10));add(FarmCommand("fish","sector.fish.create","f","fish",plotId="pond",crop="Tilapia",studioValue=10,date="2026-12-01"))
  add(FarmCommand("water","field.water","f","water",cycleId="fish",date="2026-12-02",reference="W",studioValue=700,studioSecond=250,quantity=5000));add(FarmCommand("harv","sector.fish.event","f","fish",type="harvest",date="2026-12-03",reference="H",studioValue=2,expectedVersion=1))
  add(FarmCommand("fishlot","production.fishLot","f","fishlot",lotId="harv",offerId="water",name="Pesée",studioValue=2000,date="2026-12-03",reference="FL",structure="confirmed"))
  add(FarmCommand("cap","production.capture","f","cap",name="Z",crop="Poisson",studioValue=1500,studioSecond=200,date="2026-12-03",reference="CAP",structure="confirmed"))
  add(FarmCommand("milkq","production.animalProductQuality","f","milkq",lotId="milk",date="2026-12-03",reference="MQ",name="Contrôle",studioValue=40,structure="confirmed"));add(FarmCommand("cold","production.captureCold","f","cold",lotId="cap",date="2026-12-03",reference="COLD",studioValue=40))
  for(row in listOf(listOf("m","milk","milk","milkq","5000","ml"),listOf("fsh","fish","fishlot","fishlot","2000","g"),listOf("capout","capture","cap","cold","1500","g"))){
   val id=row[0];add(FarmCommand(id,"production.outputRegister","f",id,lotId=row[2],type=row[1],name="A",date="2026-12-04",reference=id,structure="confirmed"))
   fun op(suffix:String,action:String,v:Long,link:String="",actor:String="B",q:Long=0,amount:Long=0,external:String="EXT")=FarmCommand(id+suffix,"production.outputCommerce","f",id+suffix,lotId=id,offerId=link,type=action,name="Référence",buyerAlias=actor,crop=external,date="2026-12-04",reference=id+suffix,structure="confirmed",studioSecond=v,studioValue=q,priceXafPerKg=amount)
   deny(op("wrong","review",0,"wrong"));add(op("review","review",0,row[3],"A"));val res=op("res","reserve",1,q=100,amount=900,external="C");deny(res.copy(farmId="g"));add(res);add(op("del","dispatch",2,id+"res"));val bal=NativeProductionOperations.balance(s,s.nativeProductiveOutputs.first{it.id==id});assertEquals(row[5],bal.unit);assertEquals(row[4].toLong()-100L,bal.quantity)
  }
  assertEquals(5000L,s.animalProducts.first().quantity);assertEquals(8L,s.nativeFish.first().count);assertEquals(1500L,s.nativeCaptures.first().quantityG);assertTrue(NativeLocalRecovery.verify(s))
 }
}
