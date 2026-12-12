package portal
import androidx.compose.runtime.*
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.window.ComposeViewport
import org.jetbrains.compose.resources.configureWebResources
import org.jetbrains.compose.resources.ExperimentalResourceApi

@JsFun("() => window.location.pathname") external fun browserPath(): String
@JsFun("(path) => { window.history.pushState(null, '', path); }") external fun pushPath(path:String)
@JsFun("() => window.history.back()") external fun browserBack()
@JsFun("(callback) => { window.addEventListener('popstate', callback); }") external fun listenPop(callback:()->Unit)
@JsFun("() => window.matchMedia('(prefers-reduced-motion: reduce)').matches") external fun reducedMotion():Boolean
@JsFun("(payload) => { if(payload.startsWith('https://')) { window.open(payload,'_blank','noopener,noreferrer'); return; } const i=payload.indexOf('\\n'); const to=payload.slice(0,i); if(to!=='contact@naxa.cm'&&to!=='support@naxa.cm') return; const body=payload.slice(i+1); window.location.href='mailto:'+to+'?subject=NAXA&body='+encodeURIComponent(body); }") external fun openMail(payload:String)

@OptIn(ExperimentalComposeUiApi::class, ExperimentalResourceApi::class)
fun main() {
    configureWebResources { resourcePathMapping { path -> "/" + path.trimStart('/') } }
    var location by mutableStateOf(browserPath())
    listenPop{location=browserPath()}
    ComposeViewport {
        Portal(initial=location,onRoute={ path -> pushPath(path); location=path },onBack=::browserBack,external=::openMail,reducedMotion=reducedMotion())
    }
}
