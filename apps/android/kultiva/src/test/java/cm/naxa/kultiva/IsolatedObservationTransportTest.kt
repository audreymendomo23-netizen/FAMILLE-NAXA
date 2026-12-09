package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import com.sun.net.httpserver.HttpServer
import java.net.InetSocketAddress
import kotlinx.serialization.json.Json
import kotlinx.serialization.decodeFromString
class IsolatedObservationTransportTest {
 @Test fun actualLoopbackAndScopeCheck(){
  val server=HttpServer.create(InetSocketAddress("127.0.0.1",0),0)
  server.createContext("/v1/sync/observation"){x->
   val p=Json.decodeFromString<IsolatedObservation>(x.requestBody.bufferedReader().use{it.readText()})
   val body=if(x.requestHeaders.getFirst("Authorization")=="Bearer fixture"&&p.eventId=="event"&&p.caseId=="case")"""{"eventId":"event","caseId":"case","scope":"org","state":"acknowledged"}""" else "{}"
   val bytes=body.toByteArray();x.sendResponseHeaders(if(body=="{}")403 else 200,bytes.size.toLong());x.responseBody.use{it.write(bytes)}
  };server.start()
  try{val base="http://127.0.0.1:"+server.address.port;val p=IsolatedObservation("event","case","2026-01-01T00:00:00Z","fixture",2)
   assertEquals("acknowledged",IsolatedObservationTransport.push(base,"fixture","org",p).state)
   assertTrue(runCatching{IsolatedObservationTransport.push(base,"fixture","other",p)}.isFailure)
   assertTrue(runCatching{IsolatedObservationTransport.push("https://example.com","fixture","org",p)}.isFailure)
  }finally{server.stop(0)}
 }
}
