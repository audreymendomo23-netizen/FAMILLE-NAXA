package cm.naxa.zipple

import org.json.JSONObject
import java.time.LocalDate

/** Explicit offline intent policy; server authorization remains authoritative. */
internal object ZippleOfflinePolicy {
 val actions=setOf("produce","lot_receive","count_lot","expense_record","expense_submit")
 fun mayQueue(role:String,permitted:Boolean,current:Boolean,blocked:Boolean)=
   role in setOf("promoteur","manager")&&permitted&&current&&!blocked
 fun validate(action:String,p:JSONObject){
  val fields=when(action){
   "produce"->setOf("item_id","servings","expected_version")
   "lot_receive"->setOf("ingredient_id","label","supplier","qty_milli","cost_xaf","expires_on")
   "count_lot"->setOf("lot_id","expected_milli","counted_milli","reason")
   "expense_record","expense_submit"->setOf("category","label","method","amount_xaf","reference","expense_date")
   else->error("OFFLINE_INTENT_UNSUPPORTED")
  }
  require(p.keys().asSequence().toSet()==fields){"OFFLINE_INTENT_FIELDS"}
  fun text(k:String,min:Int=1,max:Int=500):Boolean{val s=p.opt(k) as? String?:return false;return s.trim().length>=min&&s.length<=max}
  fun integer(k:String,min:Long=0,max:Long=9007199254740991L):Boolean {
   val n=p.opt(k) as? Number?:return false
   val d=n.toDouble();return d.isFinite()&&d%1.0==0.0&&d>=min.toDouble()&&d<=max.toDouble()
  }
  fun date(k:String):Boolean{val s=p.opt(k) as? String?:return false;return Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}").matches(s)&&runCatching{LocalDate.parse(s).toString()==s}.getOrDefault(false)}
  val valid=when(action){
   "produce"->text("item_id",1,128)&&integer("servings",1,10000)&&integer("expected_version",1)
   "lot_receive"->text("ingredient_id",1,128)&&text("label")&&text("supplier")&&integer("qty_milli",1)&&integer("cost_xaf")&&(p.isNull("expires_on")||date("expires_on"))
   "count_lot"->text("lot_id",1,128)&&integer("expected_milli")&&integer("counted_milli")&&p.getLong("counted_milli")<=p.getLong("expected_milli")&&text("reason",5)
   else->text("category",1,100)&&text("label")&&text("method",1,100)&&integer("amount_xaf",1)&&text("reference")&&date("expense_date")
  }
  require(valid){"OFFLINE_INTENT_INVALID"}
 }
}
