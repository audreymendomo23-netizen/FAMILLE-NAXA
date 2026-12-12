package portal
import androidx.compose.runtime.*
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.window.ComposeViewport

@JsFun("() => window.location.pathname") external fun browserPath(): String
@JsFun("(path) => { window.history.pushState(null, '', path); }") external fun pushPath(path:String)
@JsFun("() => window.history.back()") external fun browserBack()
@JsFun("(callback) => { window.addEventListener('popstate', callback); }") external fun listenPop(callback:()->Unit)
@JsFun("() => window.matchMedia('(prefers-reduced-motion: reduce)').matches") external fun reducedMotion():Boolean
@JsFun("(payload) => { const i=payload.indexOf('\\n'); const body=payload.slice(i+1); window.location.href='mailto:contact@naxa.cm?subject=NAXA&body='+encodeURIComponent(body); }") external fun openMail(payload:String)

@OptIn(ExperimentalComposeUiApi::class)
fun main() {
    var location by mutableStateOf(browserPath())
    listenPop{location=browserPath()}
    ComposeViewport {
        key(location) {
            Portal(initial=location,onRoute=::pushPath,onBack=::browserBack,external=::openMail,reducedMotion=reducedMotion())
        }
    }
}
