package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
class NativeKnowledgeTest {
 @Test fun offlineCards(){assertEquals(8,NativeKnowledge.cards.size);assertEquals(8,NativeKnowledge.cards.map{it.topic}.toSet().size);assertTrue(NativeKnowledge.cards.all{it.steps.size==3&&it.sources.size>=2&&it.sources.all{url->url.startsWith("https://")}})}
}
