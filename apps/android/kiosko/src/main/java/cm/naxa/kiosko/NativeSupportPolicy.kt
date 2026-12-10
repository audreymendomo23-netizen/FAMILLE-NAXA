package cm.naxa.kiosko
object NativeSupportPolicy{
 private val labels=mapOf("open" to "Ouvert","in_progress" to "En cours","waiting_user" to "Précisions attendues","resolved" to "Résolu","closed" to "Fermé")
 fun label(status:String)=labels[status]?:error("INVALID_STATUS")
 fun permitted(from:String,to:String)=when(from){"open","waiting_user","resolved"->to=="in_progress";"in_progress"->to in listOf("waiting_user","resolved");else->false}
}
object NativeAdvisoryPolicy{
 private val rules=mapOf(
 "thresholds_missing" to "Configurer les seuils de trésorerie. Motif : aucun seuil enregistré.",
 "cash_low" to "Vérifier les espèces disponibles. Motif : solde déclaré inférieur au seuil.",
 "om_low" to "Examiner le float Orange Money. Motif : float déclaré inférieur au seuil.",
 "mtn_low" to "Examiner le float MTN MoMo. Motif : float déclaré inférieur au seuil.",
 "credit_outstanding" to "Examiner les créances. Motif : solde restant dû dans le registre.",
 "no_sales" to "Vérifier les ventes. Motif : aucune vente déclarée sur la période.",
 "cost_missing" to "Compléter les coûts d’achat. Motif : coûts des ventes insuffisamment renseignés.",
 "negative_margin" to "Examiner les coûts et prix. Motif : marge brute déclarative négative.",
 "profit_unconfirmed" to "Rapprocher les règlements et coûts. Motif : bénéfice et paiements non certifiés."
 )
 fun explain(codes:List<String>):List<String>{require(codes.size<=rules.size&&codes.distinct().size==codes.size&&"profit_unconfirmed" in codes&&codes.all{it in rules});return codes.map{rules.getValue(it)}}
}

data class NativeSupportMessage(val ticket:String,val event:String,val body:String,val name:String="",val attachment:String="")
data class NativeSupportRow(val event:String,val sender:String,val body:String,val name:String,val bytes:Int)
data class NativeSupportThread(val party:String,val truncated:Boolean,val rows:List<NativeSupportRow>)
data class NativeSupportAttachment(val name:String,val content:String)
data class NativeSupportSite(val scope:TreasuryScope,val name:String)
data class NativeSupportTicket(val id:String,val subject:String,val description:String,val status:String)
data class NativeSupportDecision(val event:String,val ticket:String,val from:String,val to:String,val reason:String)
object NativeSupportMessagePolicy{
 fun size(s:String)=s.toByteArray(Charsets.UTF_8).size
 fun validName(s:String)=s.matches(Regex("^[A-Za-z0-9][A-Za-z0-9_.-]{0,59}[.]txt$"))
 fun validText(s:String,max:Int)=size(s) in 1..max&&!s.contains('\u0000')
 fun valid(c:NativeSupportMessage)=NativeBillingPolicy.validId(c.ticket)&&NativeBillingPolicy.validId(c.event)&&c.body==c.body.trim()&&validText(c.body,2000)&&((c.name.isEmpty()&&c.attachment.isEmpty())||(validName(c.name)&&validText(c.attachment,4096)))
 fun validRow(r:NativeSupportRow)=NativeBillingPolicy.validId(r.event)&&r.sender in listOf("customer","agent")&&validText(r.body,2000)&&((r.name.isEmpty()&&r.bytes==0)||(validName(r.name)&&r.bytes in 1..4096))
}
