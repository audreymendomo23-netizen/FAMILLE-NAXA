package portal

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay

data class Destination(val section: String, val slug: String = "")
private val green = Color(0xFF008C45)
private val yellow = Color(0xFFFFCC00)
private val scheme = lightColorScheme(primary = green, onPrimary = Color.White, secondary = yellow,
    onSecondary = Color(0xFF1D1D1D), background = Color(0xFFF9FAF7), surface = Color.White,
    onSurface = Color(0xFF19251F))

@Composable
fun Portal(initial: Destination = Destination("home"), onRoute: (Destination) -> Unit = {}) {
    val stack = remember { mutableStateListOf(initial) }
    fun open(destination: Destination) { if (stack.lastOrNull() != destination) { stack.add(destination); onRoute(destination) } }
    fun back() { if (stack.size > 1) { stack.removeAt(stack.lastIndex); onRoute(stack.last()) } else if(stack.last().section != "home") open(Destination("home")) }
    MaterialTheme(colorScheme = scheme) {
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            Column(Modifier.fillMaxSize()) {
                Row(Modifier.fillMaxWidth().background(Color.White).padding(horizontal=16.dp,vertical=10.dp),
                    verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.SpaceBetween) {
                    TextButton(onClick={open(Destination("home"))}) { Text("NAXA", style=MaterialTheme.typography.headlineSmall, color=green) }
                    TextButton(onClick={open(Destination("catalogue"))}) { Text("Nos solutions") }
                    if(stack.size>1 || stack.last().section!="home") TextButton(onClick={back()}) { Text("Retour") }
                }
                HorizontalDivider()
                NavDisplay(backStack=stack, modifier=Modifier.weight(1f), onBack={back()}, entryProvider={ route ->
                    NavEntry(route) {
                        when(route.section) {
                            "home" -> Home { open(it) }
                            "catalogue" -> CatalogueScreen { open(Destination("product",it.slug)) }
                            "product" -> ProductScreen(products.firstOrNull { it.slug==route.slug }) { open(Destination("catalogue")) }
                            else -> ProductScreen(null) { open(Destination("catalogue")) }
                        }
                    }
                })
            }
        }
    }
}

@Composable private fun Home(open: (Destination)->Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp), verticalArrangement=Arrangement.spacedBy(22.dp)) {
        Surface(color=green, contentColor=Color.White, shape=RoundedCornerShape(32.dp)) {
            Column(Modifier.fillMaxWidth().padding(32.dp),verticalArrangement=Arrangement.spacedBy(18.dp)) {
                Text("Concevoir. Construire. Grandir.",style=MaterialTheme.typography.displayMedium)
                Text("Des solutions numériques conçues pour les réalités de votre métier.",style=MaterialTheme.typography.titleLarge)
                Button(onClick={open(Destination("catalogue"))},colors=ButtonDefaults.buttonColors(containerColor=yellow,contentColor=Color(0xFF1D1D1D))) { Text("Découvrir nos solutions") }
            }
        }
        Text("16 applications, cinq écosystèmes",style=MaterialTheme.typography.headlineMedium)
        ecosystems.forEach { ecosystem ->
            OutlinedCard(Modifier.fillMaxWidth(),onClick={open(Destination("catalogue"))}) {
                Column(Modifier.padding(20.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                    Text(ecosystem,style=MaterialTheme.typography.titleLarge)
                    Text(catalogue(ecosystem=ecosystem).joinToString(" · "){it.name})
                }
            }
        }
    }
}

@Composable private fun CatalogueScreen(open: (Product)->Unit) {
    var search by remember { mutableStateOf("") }
    var group by remember { mutableStateOf<String?>(null) }
    var filters by remember { mutableStateOf(false) }
    val results=catalogue(search,group)
    Column(Modifier.fillMaxSize().padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Text("Nos applications",style=MaterialTheme.typography.headlineMedium)
        OutlinedTextField(value=search,onValueChange={search=it},modifier=Modifier.fillMaxWidth(),singleLine=true,label={Text("Rechercher une solution")})
        OutlinedButton(onClick={filters=!filters}) { Text(group ?: "Tous les écosystèmes") }
        AnimatedVisibility(filters) {
            Column {
                TextButton(onClick={group=null;filters=false}) { Text("Tous") }
                ecosystems.forEach { e -> TextButton(onClick={group=e;filters=false}) { Text(e) } }
            }
        }
        Text("${results.size} solutions")
        LazyVerticalGrid(columns=GridCells.Adaptive(240.dp),modifier=Modifier.weight(1f),horizontalArrangement=Arrangement.spacedBy(12.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
            items(results,key={it.slug}) { p ->
                Card(onClick={open(p)},modifier=Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
                        Text(p.ecosystem,style=MaterialTheme.typography.labelLarge,color=green)
                        Text(p.name,style=MaterialTheme.typography.headlineSmall)
                        Text(p.description,style=MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
    }
}

@Composable private fun ProductScreen(product: Product?, back: ()->Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),verticalArrangement=Arrangement.spacedBy(18.dp)) {
        if(product==null) Text("Solution introuvable",style=MaterialTheme.typography.headlineMedium)
        else {
            Text(product.ecosystem,color=green,style=MaterialTheme.typography.labelLarge)
            Text(product.name,style=MaterialTheme.typography.displayMedium)
            Text(product.description,style=MaterialTheme.typography.titleLarge)
            if(product.slug=="agricolte") {
                Text("Accompagner les métiers agricoles",style=MaterialTheme.typography.headlineSmall)
                listOf("Production agricole et élevage","Diagnostic et connaissances scientifiques","Accompagnement et expertise","Suivi des activités et aide à la décision").forEach { Text(it,style=MaterialTheme.typography.bodyLarge) }
            }
        }
        OutlinedButton(onClick=back) { Text("Toutes les solutions") }
    }
}
