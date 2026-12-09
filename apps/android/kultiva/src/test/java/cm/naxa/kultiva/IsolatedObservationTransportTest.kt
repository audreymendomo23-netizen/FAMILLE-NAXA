package cm.naxa.kultiva
import org.junit.Test
import org.junit.Assert.*
import java.net.ServerSocket
import java.net.InetAddress
import java.io.InputStream
import kotlinx.serialization.json.Json
import kotlinx.serialization.decodeFromString
class IsolatedObservationTransportTest {
 private fun line(input:InputStream):String {
  val out=java.io.ByteArrayOutputStream()
  while(true){val v=input.read();if(v<0)throw java.io.EOFException();if(v==10)break;require(out.size()<8192);if(v!=13)out.write(v)}
  return out.toString("UTF-8")
 }
 @Test fun actualLoopbackAndScopeCheck(){
  val server=ServerSocket(0,8,InetAddress.getByName("127.0.0.1"));server.soTimeout=15000
  val errors=java.util.concurrent.atomic.AtomicReference<Throwable?>(null)
  val worker=Thread{
   try{
    repeat(4){server.accept().use{socket->
     socket.soTimeout=5000;val input=socket.getInputStream().buffered();val start=line(input);val headers=mutableMapOf<String,String>()
     while(true){val h=line(input);if(h.isEmpty())break;val i=h.indexOf(':');require(i>0);headers[h.substring(0,i).lowercase()]=h.substring(i+1).trim()}
     val size=headers["content-length"]?.toIntOrNull()?:0;require(size in 1..16384)
     val raw=ByteArray(size);var offset=0;while(offset<size){val n=input.read(raw,offset,size-offset);require(n>0);offset+=n}
     val body=raw.toString(Charsets.UTF_8);val authorized=headers["authorization"]=="Bearer fixture"
     val response=when{
      authorized&&start.startsWith("POST /v1/sync/observation ")->{
       val p=Json.decodeFromString<IsolatedObservation>(body)
       if(p.eventId=="event"&&p.caseId=="case")"""{"eventId":"event","caseId":"case","scope":"org","state":"acknowledged"}""" else "{}"
      }
      authorized&&start.startsWith("POST /v1/sync/pull ")->{
       val p=Json.decodeFromString<IsolatedPullRequest>(body)
       if(p.caseId=="case")"""{"scope":"org","caseId":"case","observations":[{"id":"event","caseId":"case","observedAt":"2026-01-01T00:00:00Z","note":"fixture","severity":2}]}""" else "{}"
      }
      else->"{}"
     }
     val bytes=response.toByteArray(Charsets.UTF_8);val status=if(response=="{}")"403 Forbidden" else "200 OK"
     socket.getOutputStream().apply{write(("HTTP/1.1 "+status+"\r\nContent-Type: application/json\r\nContent-Length: "+bytes.size+"\r\nConnection: close\r\n\r\n").toByteArray(Charsets.UTF_8));write(bytes);flush()}
    }}
   }catch(e:Throwable){errors.set(e)}
  };worker.isDaemon=true;worker.start()
  try{val base="http://127.0.0.1:"+server.localPort;val p=IsolatedObservation("event","case","2026-01-01T00:00:00Z","fixture",2)
   assertEquals("acknowledged",IsolatedObservationTransport.push(base,"fixture","org",p).state)
   assertTrue(runCatching{IsolatedObservationTransport.push(base,"fixture","other",p)}.isFailure)
   assertEquals("event",IsolatedObservationTransport.pull(base,"fixture","org","case").single().id)
   assertTrue(runCatching{IsolatedObservationTransport.pull(base,"fixture","other","case")}.isFailure)
   assertTrue(runCatching{IsolatedObservationTransport.push("https://example.com","fixture","org",p)}.isFailure)
   worker.join(5000);assertFalse(worker.isAlive);assertNull(errors.get())
  }finally{server.close();worker.join(1000)}
 }
}
