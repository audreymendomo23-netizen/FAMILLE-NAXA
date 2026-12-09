package cm.naxa.kiosko

// Port of cash-float-preview.mjs (KIOSKO); exact XAF integers, no real posting.
data class Treasury(val cash:Long,val om:Long,val mtn:Long,val open:Boolean=false)
data class TreasuryResult(val state:Treasury,val accepted:Boolean,val reason:String)
object ManualTreasury {
    private const val MAX=9007199254740991L
    fun apply(s:Treasury,network:String,kind:String,amount:Long):TreasuryResult {
        fun reject(reason:String)=TreasuryResult(s,false,reason)
        if(!s.open || amount !in 1L..MAX || listOf(s.cash,s.om,s.mtn).any { it !in 0L..MAX })return reject("INVALID")
        val f=when(network){"OM"->s.om;"MTN"->s.mtn;else->return reject("NETWORK")}
        val sign=when(kind){"deposit"->1L;"withdrawal","supply"->-1L;else->return reject("KIND")}
        val cash=s.cash+sign*amount
        val fl=f-sign*amount
        if(cash !in 0L..MAX || fl !in 0L..MAX)return reject("BALANCE")
        val next=if(network=="OM")s.copy(cash=cash,om=fl)else s.copy(cash=cash,mtn=fl)
        return TreasuryResult(next,true,"DECLARED")
    }
}
