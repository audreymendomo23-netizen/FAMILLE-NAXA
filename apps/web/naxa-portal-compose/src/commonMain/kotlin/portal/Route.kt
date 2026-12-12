package portal
data class Block(val kind: String,val text: String)
data class PageLink(val label: String,val path: String)
data class PageData(val path: String,val lang: String,val title: String,val description: String,val blocks: List<Block>,val links: List<PageLink>)
fun language(path: String) = when { path.startsWith("/en/") -> "en"; path.startsWith("/ar/") -> "ar"; else -> "fr" }
fun unlocalized(path: String) = if(language(path)=="fr") path else path.drop(3)
fun localized(path: String, lang: String): String = if(lang=="fr") unlocalized(path) else "/"+lang+unlocalized(path)
fun normalizedRoute(path: String): String {
    val raw=path.substringBefore('?').substringBefore('#')
    val clean=if(raw.endsWith("/")||raw.endsWith(".html")) raw else "$"+"raw/"
    return clean.takeIf { it in pages } ?: localized("/404.html",language(clean)).takeIf { it in pages } ?: "/404.html"
}
fun label(lang: String,fr: String,en: String,ar: String) = when(lang) {"en"->en;"ar"->ar;else->fr}
