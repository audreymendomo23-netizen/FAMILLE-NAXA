package cm.naxa.grillad

import java.time.LocalDate
import java.time.YearMonth
import java.math.BigInteger

/** Amounts are whole FCFA; no invented actuals or implicit working days. */
internal data class GrilladGoalProjection(
 val remaining:Long,val remainingDays:Int,val nextDay:LocalDate?,val nextTarget:Long?,val surplus:Long
)
internal fun grilladProjectGoal(month:YearMonth,goal:Long,workDays:Set<LocalDate>,afterClosedDay:LocalDate,confirmedActual:Long?):GrilladGoalProjection? {
 require(goal>=0L)
 require(workDays.all{YearMonth.from(it)==month})
 if(confirmedActual==null)return null
 require(confirmedActual>=0L)
 val remaining=(goal-confirmedActual).coerceAtLeast(0L)
 val future=workDays.filter{it>afterClosedDay}.sorted()
 val n=future.size.toLong()
 val daily=if(n==0L)null else remaining/n+if(remaining%n==0L)0L else 1L
 return GrilladGoalProjection(remaining,future.size,future.firstOrNull(),daily,(confirmedActual-goal).coerceAtLeast(0L))
}

/** Historical daily targets must be frozen on the server; this is a prospective calculation only. */
internal fun grilladPeriodVariation(current:Long?,previous:Long?):Pair<Long,Double?>? {
 if(current==null||previous==null)return null
 require(current>=0L&&previous>=0L)
 val delta=current-previous
 return delta to if(previous==0L)null else delta.toDouble()/previous.toDouble()*100.0
}
internal fun grilladCommissionEstimate(base:Long?,basisPoints:Int):Long?{
 require(basisPoints in 0..10000)
 if(base==null)return null
 require(base>=0L)
 return BigInteger.valueOf(base).multiply(BigInteger.valueOf(basisPoints.toLong())).divide(BigInteger.valueOf(10000L)).longValueExact()
}
internal data class GrilladFinancePlan(
 val operatingResult:Long,val distributable:Long,val allocations:Map<String,Long>,val retained:Long
)
/** Obligations and liquidity supplied by the caller must already be reconciled, not guesses.
 * Charges exclude commission if it is supplied separately; cash available is verified free cash
 * after the operating capital and obligations have been protected. Allocation never moves money.
 */
internal fun grilladAllocateFinance(revenue:Long?,cost:Long?,chargesExcludingCommission:Long?,commissionDue:Long?,otherObligations:Long?,verifiedFreeCash:Long?,weights:Map<String,Int>):GrilladFinancePlan?{
 require(weights.keys.all{it in setOf("personal","reinvestment","reserve","tax")})
 require(weights.values.all{it in 0..10000}&&weights.values.sum()<=10000)
 val values=listOf(revenue,cost,chargesExcludingCommission,commissionDue,otherObligations,verifiedFreeCash)
 if(values.any{it==null})return null
 require(values.all{it!!>=0L})
 val operatingResult=BigInteger.valueOf(revenue!!).subtract(BigInteger.valueOf(cost!!)).subtract(BigInteger.valueOf(chargesExcludingCommission!!)).subtract(BigInteger.valueOf(commissionDue!!)).longValueExact()
 val available=BigInteger.valueOf(operatingResult).subtract(BigInteger.valueOf(otherObligations!!)).max(BigInteger.ZERO).min(BigInteger.valueOf(verifiedFreeCash!!)).longValueExact()
 val allocations=weights.mapValues{grilladCommissionEstimate(available,it.value)!!}
 return GrilladFinancePlan(operatingResult,available,allocations,available-allocations.values.sum())
}
