package cm.naxa.loyable

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

// LOYABLE only. No dynamic branding or dependency on the shared NAXA theme.
internal val LoyableLight = lightColorScheme(
    primary = Color(0xFF245D9B), onPrimary = Color.White,
    primaryContainer = Color(0xFFDCEBFC), onPrimaryContainer = Color(0xFF122B49),
    secondary = Color(0xFF50657D), onSecondary = Color.White,
    secondaryContainer = Color(0xFFE4ECF6), onSecondaryContainer = Color(0xFF122B49),
    tertiary = Color(0xFFFFA35C), onTertiary = Color(0xFF122B49),
    background = Color(0xFFF5F7FA), onBackground = Color(0xFF122B49),
    surface = Color.White, onSurface = Color(0xFF122B49),
    surfaceVariant = Color(0xFFE7EEF7), onSurfaceVariant = Color(0xFF50657D),
    outline = Color(0xFF73849D), outlineVariant = Color(0xFFD7E0ED),
    error = Color(0xFFA6242E)
)
internal val LoyableDark = darkColorScheme(
    primary = Color(0xFFB8D8FF), onPrimary = Color(0xFF122B49),
    primaryContainer = Color(0xFF22456C), onPrimaryContainer = Color(0xFFE2EAFF),
    secondary = Color(0xFFB7C4D9), onSecondary = Color(0xFF19243A),
    secondaryContainer = Color(0xFF32425E), onSecondaryContainer = Color(0xFFF3F6FC),
    tertiary = Color(0xFFFFA35C), onTertiary = Color(0xFF172033),
    background = Color(0xFF101B2B), onBackground = Color(0xFFF3F6FC),
    surface = Color(0xFF17283D), onSurface = Color(0xFFF3F6FC),
    surfaceVariant = Color(0xFF23354D), onSurfaceVariant = Color(0xFFB7C4D9),
    outline = Color(0xFF91A3BE), outlineVariant = Color(0xFF40526F),
    error = Color(0xFFFFB4AB)
)
internal val LoyableShapes = Shapes(
 extraSmall = RoundedCornerShape(8.dp), small = RoundedCornerShape(12.dp),
 medium = RoundedCornerShape(16.dp), large = RoundedCornerShape(22.dp), extraLarge = RoundedCornerShape(28.dp)
)

@Composable
internal fun LoyableModule(content: @Composable () -> Unit) {
 Surface(modifier = Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface, tonalElevation = 1.dp) {
  Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) { content() }
 }
}

// Bundled, licensed typefaces; no remote font fetch on Android.
internal fun loyableTypography(locale: String): Typography {
 val family = FontFamily(Font(if (locale == "ar") R.font.loyable_arabic else R.font.loyable_manrope))
 val t = Typography()
 return Typography(
  displayLarge=t.displayLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold), displayMedium=t.displayMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold), displaySmall=t.displaySmall.copy(fontFamily=family,fontWeight=FontWeight.Bold),
  headlineLarge=t.headlineLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold), headlineMedium=t.headlineMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold), headlineSmall=t.headlineSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold),
  titleLarge=t.titleLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold), titleMedium=t.titleMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold), titleSmall=t.titleSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold),
  bodyLarge=t.bodyLarge.copy(fontFamily=family), bodyMedium=t.bodyMedium.copy(fontFamily=family), bodySmall=t.bodySmall.copy(fontFamily=family),
  labelLarge=t.labelLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold), labelMedium=t.labelMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold), labelSmall=t.labelSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold)
 )
}
