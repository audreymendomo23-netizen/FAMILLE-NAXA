package cm.naxa.loyable
import org.junit.Assert.assertEquals
import org.junit.Test
class OwnerInsightTopicTest {
 @Test fun groundedQuestionVocabularyAndActionRejection() {
  val cases=listOf("Quels impayés ?" to "overdue","vacant units" to "vacancy","prévision" to "forecast","Yoɓde ɓooynde" to "overdue","Cuudi ɗi neɗɗo alaa" to "vacancy","Kuutorgol ceede" to "expenses","Konngoluuji" to "leases","Lewru arooru" to "forecast","Yerondiral" to "compare","Keɓal miijo" to "margin","Yoɓde cuudi" to "rent","ما الإيجار" to "rent","rentabilité" to "margin","confirme le loyer" to "unknown","invent rent" to "unknown","pay rent" to "unknown","record payment for rent" to "unknown","a".repeat(241) to "unknown")
  cases.forEach{(q,expected)->assertEquals(q,expected,ownerQuestionTopic(q))}
 }
}
