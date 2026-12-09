package cm.naxa.kultiva
// Original AGRICOLTE checklists, generated from Web sources.
data class NativeKnowledgeCard(val topic:String,val title:String,val steps:List<String>,val sources:List<String>)
object NativeKnowledge {
 val cards=listOf(
  NativeKnowledgeCard("production","Préparer un cycle agricole",listOf("Identifier culture et parcelle dans le journal.","Consigner ressources, calendrier et tâches.","Vérifier les pratiques locales avec un spécialiste."),listOf("https://www.minader.cm/","https://irad.cm/publications/")),
  NativeKnowledgeCard("animal","Suivre un cheptel",listOf("Vérifier les identifiants et l’effectif.","Consigner observations et interventions datées.","Solliciter un vétérinaire en cas de signes préoccupants."),listOf("https://www.ilri.org/knowledge/publications","https://www.woah.org/fr/ce-que-nous-faisons/normes/codes-et-manuels/")),
  NativeKnowledgeCard("aquaculture","Suivre un bassin",listOf("Identifier le bassin et le cycle actifs.","Consigner mesures d’eau et observations.","Demander un avis avant intervention."),listOf("https://www.worldfishcenter.org/publications","https://www.fao.org/guidelines-sustainable-aquaculture/gsa-knowledge-hub/en")),
  NativeKnowledgeCard("health","Documenter une anomalie végétale",listOf("Identifier culture, organes et évolution.","Consigner observations datées.","Ne pas déduire un traitement d’une photo seule."),listOf("https://www.cabi.org/plantwiseplus/resources/","https://www.fao.org/pest-and-pesticide-management/pesticide-risk-reduction/ffs/en/")),
  NativeKnowledgeCard("learning","Organiser une séance d’apprentissage",listOf("Choisir une compétence précise.","Consulter une référence.","Noter les acquis et questions à vérifier."),listOf("https://www.accessagriculture.org/video-series","https://www.fao.org/sustainable-food-value-chains/training-and-learning-center/details-materials/fr/c/276309/")),
  NativeKnowledgeCard("climate","Comparer le climat et les observations",listOf("Vérifier période, provenance et lacunes.","Comparer aux observations de parcelle.","Ne pas assimiler historique et prévision."),listOf("https://power.larc.nasa.gov/","https://isric.org/explore/soilgrids","https://www.chc.ucsb.edu/data/chirps3")),
  NativeKnowledgeCard("research","Préparer un essai comparatif",listOf("Définir hypothèse et grandeur mesurée.","Préparer témoin, variante et répétitions.","Distinguer mesures et simulations."),listOf("https://cgspace.cgiar.org/","https://www.fao.org/agris/download")),
  NativeKnowledgeCard("market","Comparer des débouchés",listOf("Relever prix, unité, date et lieu.","Comparer coûts et quantités disponibles.","Ne pas assimiler livraison et paiement."),listOf("https://www.fao.org/prices/en","https://www.minader.cm/"))
 )
}

data class NativeQuizQuestion(val topic:String,val question:String,val choices:List<String>,val answer:Int)
object NativeAcademy {
 val questions=listOf(
  NativeQuizQuestion("production","Avant de démarrer un cycle, que faut-il consigner ?",listOf("Les ressources, tâches et parcelles","Un rendement garanti","Un paiement fictif"),0),
  NativeQuizQuestion("animal","Un animal présente des signes préoccupants. Quelle action est adaptée ?",listOf("Ignorer le journal","Consigner les signes et solliciter un vétérinaire","Déclarer une guérison sans preuve"),1),
  NativeQuizQuestion("aquaculture","Une mesure d'eau est disponible. Que permet-elle ?",listOf("Certifier la santé de tous les poissons","Prescrire automatiquement un traitement","Documenter un relevé et demander un avis si nécessaire"),2),
  NativeQuizQuestion("health","Une photo de feuille suffit-elle à prescrire ?",listOf("Non, documenter et faire vérifier","Oui, toujours","Oui, sans connaître la culture"),0),
  NativeQuizQuestion("learning","Que prouve un suivi déclaré de tutoriel ?",listOf("Un diplôme officiel","Une déclaration de suivi, pas un diplôme","Une qualification réglementaire"),1),
  NativeQuizQuestion("climate","Une donnée historique de pluie est-elle une prévision ?",listOf("Oui","Oui si elle est récente","Non, distinguer historique et prévision"),2),
  NativeQuizQuestion("research","Quel élément sépare un essai mesuré d'une simulation ?",listOf("Des mesures tracées et répétitions distinctes","Une estimation sans mesure","Un résultat garanti"),0),
  NativeQuizQuestion("market","Une livraison déclarée prouve-t-elle un encaissement ?",listOf("Oui","Non, un rapprochement distinct est nécessaire","Oui si la commande est ouverte"),1)
 )
 fun grade(topic:String,answer:Long):Boolean? {val q=questions.find{it.topic==topic}?:return null;return if(answer in 0L..(q.choices.size-1).toLong())q.answer.toLong()==answer else null}
}
