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
