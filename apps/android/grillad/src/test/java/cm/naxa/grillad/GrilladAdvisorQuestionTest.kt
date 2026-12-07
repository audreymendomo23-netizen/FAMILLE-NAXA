package cm.naxa.grillad
import org.junit.Assert.*
import org.junit.Test
class GrilladAdvisorQuestionTest {
 @Test fun onlyScopedTopicsAccepted(){for(q in listOf("Modifier le prix à 500 F","Créer une dépense","CA net puis vendre",""))assertNull(advisorTopic(q){it});assertEquals("CA net",advisorTopic("CA net ?"){it});assertEquals("Stocks",advisorTopic("Stock"){grilladLabel(it,"en")})}
}
