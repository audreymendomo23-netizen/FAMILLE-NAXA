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
