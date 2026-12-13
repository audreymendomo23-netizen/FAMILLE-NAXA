package cm.naxa.grillad
import org.junit.Assert.*
import org.junit.Test

class GrilladNavigationTest {
 @Test fun fourTabsAndUniqueDestinationsForEveryRole(){
  listOf("owner","manager","seller",null,"unknown").forEach{role->
   val p=GrilladNavigationPolicy(role)
   assertEquals(4,p.groups.size)
   val destinations=p.groups.values.flatten()+p.drawer+p.settings
   assertEquals(destinations.size,destinations.toSet().size)
   assertTrue(destinations.all{GrilladDestination.from(it)!=null})
  }
 }
 @Test fun cashIsDirectAndSecondaryDestinationsStayReachableWithoutNewRights(){
  listOf("owner","manager").forEach{role->
   val p=GrilladNavigationPolicy(role)
   assertEquals(listOf("Accueil","Vente","Préparations","Caisse"),p.groups.keys.toList())
   assertEquals(listOf("Caisse"),p.groups["Caisse"])
   assertTrue(listOf("Catalogue","Dépenses","Achats","Rapports","Prévisions","Point journalier").all{it in p.drawer})
  }
  val seller=GrilladNavigationPolicy("seller")
  assertFalse(seller.permits("Caisse"))
  assertEquals(listOf("Accueil","Vente","Préparations","Équipe"),seller.groups.keys.toList())
 }
 @Test fun roleScopeNeverShowsOwnerSettingsToSellerOrManager(){
  val seller=GrilladNavigationPolicy("seller")
  val manager=GrilladNavigationPolicy("manager")
  val owner=GrilladNavigationPolicy("owner")
  assertTrue(seller.permits("Équipe"))
  assertFalse(seller.permits("Caisse"))
  assertFalse(seller.permits("Catalogue"))
  assertFalse(manager.permits("Points de vente"))
  assertFalse(manager.permits("Sauvegarde"))
  assertTrue(owner.permits("Sauvegarde"))
  assertTrue(owner.permits("Horaires de service"))
  assertFalse(GrilladNavigationPolicy("unknown").permits("Abonnement"))
  assertEquals(GrilladDestination.entries.map{it.label}.toSet(),owner.allowed)
 }
 @Test fun backReturnsToActualPreviousScreenAndHomeResets(){
  val p=GrilladNavigationPolicy("owner")
  var h=listOf("Accueil")
  h=grilladNavigate(h,"Ventes",p)
  h=grilladNavigate(h,"Catalogue",p)
  h=grilladNavigate(h,"Catalogue",p)
  assertEquals(listOf("Accueil","Ventes","Catalogue"),h)
  h=grilladBack(h,p);assertEquals("Ventes",h.last())
  h=grilladNavigate(h,"Paramètres",p)
  h=grilladNavigate(h,"Sauvegarde",p)
  assertEquals("Paramètres",grilladBack(h,p).last())
  assertEquals(listOf("Accueil"),grilladNavigate(h,"Accueil",p))
 }
 @Test fun stalePrivilegedRoutesAreRemovedAndHistoryBounded(){
  val seller=GrilladNavigationPolicy("seller")
  assertEquals(listOf("Accueil"),grilladBack(listOf("Accueil","Caisse","Sauvegarde"),seller))
  assertEquals(listOf("Accueil"),grilladNavigate(listOf("Accueil"),"Sauvegarde",seller))
  val p=GrilladNavigationPolicy("owner")
  var h=listOf("Accueil")
  repeat(100){h=grilladNavigate(h,if(it%2==0)"Ventes" else "Catalogue",p)}
  assertEquals(24,h.size);assertEquals("Accueil",h.first())
 }
 @Test fun adaptiveNavigationUsesActualWindowAndFontScale(){
  assertFalse(grilladUsesRail(320f,1f));assertFalse(grilladUsesRail(599f,1f))
  assertTrue(grilladUsesRail(600f,1f));assertTrue(grilladUsesRail(1024f,1.2f))
  assertFalse(grilladUsesRail(840f,1.5f))
 }
 @Test fun decorativeMotionRespectsAllDeviceAndAccessibilityConstraints(){
  for(animators in listOf(true,false))for(focus in listOf(true,false))for(lowRam in listOf(true,false)){
   assertEquals(animators&&focus&&!lowRam,grilladDecorativeMotionAllowed(animators,focus,lowRam))
  }
 }
 @Test fun scrollRevealNeverHidesOrMovesTheContent(){
  assertEquals(.86f,grilladScrollOpacity(-1f),.001f)
  assertEquals(.93f,grilladScrollOpacity(.5f),.001f)
  assertEquals(1f,grilladScrollOpacity(1f),.001f)
  assertEquals(1f,grilladScrollOpacity(2f),.001f)
 }
}
