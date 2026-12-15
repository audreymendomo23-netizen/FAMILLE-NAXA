package cm.naxa.grillad

import java.time.LocalDate
import java.time.YearMonth
import org.junit.Assert.*
import org.junit.Test

class GrilladEntrepreneurMathTest {
 private val month=YearMonth.of(2027,1)
 private val days=(1..25).map{month.atDay(it)}.toSet()
 @Test fun targetRedistributionTracksLateAndEarlyPerformance(){
  assertEquals(4000L,grilladProjectGoal(month,100000L,days,month.atDay(1).minusDays(1),0L)!!.nextTarget)
  assertEquals(4084L,grilladProjectGoal(month,100000L,days,month.atDay(1),2000L)!!.nextTarget)
  assertEquals(3917L,grilladProjectGoal(month,100000L,days,month.atDay(1),6000L)!!.nextTarget)
  assertEquals(1000L,grilladProjectGoal(month,100000L,days,month.atDay(24),99000L)!!.nextTarget)
  val reached=grilladProjectGoal(month,100000L,days,month.atDay(3),110000L)!!
  assertEquals(0L,reached.remaining);assertEquals(0L,reached.nextTarget);assertEquals(10000L,reached.surplus)
  val ended=grilladProjectGoal(month,100000L,days,month.atEndOfMonth(),97000L)!!
  assertEquals(3000L,ended.remaining);assertNull(ended.nextTarget);assertEquals(0,ended.remainingDays)
 }
 @Test fun explicitWorkCalendarAndUnknownActual(){
  assertNull(grilladProjectGoal(month,100000L,days,month.atDay(1),null))
  val withoutDay2=grilladProjectGoal(month,100000L,days-month.atDay(2),month.atDay(1),2000L)!!
  assertEquals(month.atDay(3),withoutDay2.nextDay)
  assertEquals(23,withoutDay2.remainingDays);assertEquals(4261L,withoutDay2.nextTarget)
 }
 @Test fun financialAllocationProtectsCashAndUnknownCost(){
  val weights=mapOf("personal" to 2500,"reinvestment" to 5000,"reserve" to 2500)
  val p=grilladAllocateFinance(100000,45000,15000,5000,0,20000,weights)!!
  assertEquals(35000L,p.operatingResult);assertEquals(20000L,p.distributable)
  assertEquals(5000L,p.allocations["personal"]);assertEquals(10000L,p.allocations["reinvestment"]);assertEquals(5000L,p.allocations["reserve"]);assertEquals(0L,p.retained)
  assertNull(grilladAllocateFinance(100000,null,15000,5000,0,20000,weights))
  assertEquals(0L,grilladAllocateFinance(10000,45000,15000,5000,0,20000,weights)!!.distributable)
  assertEquals(0L,grilladAllocateFinance(100000,45000,15000,5000,40000,20000,weights)!!.distributable)
  assertEquals(2500L,grilladCommissionEstimate(50000,500))
  assertNull(grilladCommissionEstimate(null,500))
  assertThrows(IllegalArgumentException::class.java){grilladAllocateFinance(100000,45000,15000,5000,0,20000,mapOf("personal" to 8000,"reserve" to 3000))}
 }
 @Test fun comparisonRequiresComparableKnownData(){
  assertEquals(2000L to 20.0,grilladPeriodVariation(12000,10000))
  assertEquals(2000L to null,grilladPeriodVariation(2000,0))
  assertNull(grilladPeriodVariation(null,10000))
 }
}
