package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeP05Test{
 @Test fun mediationAppealRatingAndGroupage(){
  var s=FarmState();fun add(c:FarmCommand){s=checkNotNull(Agriculture.apply(s,c).state)}
  fun ex(kind:String,id:String,entity:String,version:Int=0,plot:String="",lot:String="",name:String="",buyer:String="",type:String="",n:Long=0,n2:Long=0)=FarmCommand(id,"exchange."+kind,"f",entity,expectedVersion=version,plotId=plot,lotId=lot,name=name,buyerAlias=buyer,type=type,studioValue=n,studioSecond=n2,date="2026-12-03",reference=id,structure="confirmed")
  add(FarmCommand("f","farm.create","f","f",name="F",structure="individual"));add(FarmCommand("p","plot.create","f","p",name="P",areaM2=10));add(FarmCommand("c","cycle.create","f","c",plotId="p",crop="Maïs",date="2026-12-01"));add(FarmCommand("h","event.record","f","h",cycleId="c",type="harvest",date="2026-12-02",name="H",quantity=5000,unit="g"))
  add(FarmCommand("co","org.group.create","f","co",name="Coop",studioValue=5));for((i,name) in listOf("A","B").withIndex())add(FarmCommand("m"+i,"org.member.add","f","m"+i,plotId="co",name=name,reference="M"+i))
  add(FarmCommand("o","offer.create","f","o",lotId="h",name="Maïs",quantity=3000,priceXafPerKg=500));for((i,name) in listOf("A","B").withIndex())add(FarmCommand("r"+i,"order.reserve","f","r"+i,offerId="o",buyerAlias=name,quantity=1000,expectedVersion=i+1))
  val before=s.orders;add(ex("groupage","g","g",plot="co",name="Collecte"));val line=ex("groupageAdd","l","g",1,plot="m0",lot="r0",n=1,n2=1);assertNull(Agriculture.apply(s,line.copy(structure="")).state);add(line);assertNull(Agriculture.apply(s,ex("groupageFinalize","early","g",2)).state);add(ex("groupageAdd","l2","g",2,plot="m1",lot="r1",n=1,n2=1));add(ex("groupageFinalize","done","g",3));assertEquals(before,s.orders)
  add(FarmCommand("liv","order.deliver","f","r0",expectedVersion=1,reference="LIV"));val delivered=s.orders
  add(ex("dispute","d","d",plot="r0",name="Qualité"));assertNull(Agriculture.apply(s,ex("rating","rate","rate",plot="r0",name="Avis",n=4)).state);add(ex("mediate","med","d",1,name="Échange",buyer="M"));add(ex("resolve","res","d",2,type="unresolved_closed"));add(ex("disputeAppeal","ap","d",3,name="Réexamen"));add(ex("disputeReview","review","d",4,name="Accord",type="agreement_declared"));assertNull(Agriculture.apply(s,ex("disputeAppeal","again","d",5,name="Encore")).state);add(ex("rating","rate","rate",plot="r0",name="Avis",n=4));assertEquals(delivered,s.orders);assertTrue(NativeLocalRecovery.verify(s))
 }
}
