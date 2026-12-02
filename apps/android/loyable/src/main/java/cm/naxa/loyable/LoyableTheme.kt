package cm.naxa.loyable

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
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
    primary = Color(0xFF153A96), onPrimary = Color.White,
    primaryContainer = Color(0xFFDEE7FF), onPrimaryContainer = Color(0xFF102966),
    secondary = Color(0xFF53657D), onSecondary = Color.White,
    secondaryContainer = Color(0xFFE3EAF5), onSecondaryContainer = Color(0xFF14213D),
    tertiary = Color(0xFFFFD400), onTertiary = Color(0xFF17212E),
    background = Color.White, onBackground = Color(0xFF17212E),
    surface = Color.White, onSurface = Color(0xFF14213D),
    surfaceVariant = Color(0xFFE7EDF7), onSurfaceVariant = Color(0xFF53657D),
    outline = Color(0xFF73849D), outlineVariant = Color(0xFFD7E0ED),
    error = Color(0xFFA6242E)
)
internal val LoyableDark = darkColorScheme(
    primary = Color(0xFFB7CCFF), onPrimary = Color(0xFF10224C),
    primaryContainer = Color(0xFF263D72), onPrimaryContainer = Color(0xFFE2EAFF),
    secondary = Color(0xFFB7C4D9), onSecondary = Color(0xFF19243A),
    secondaryContainer = Color(0xFF32425E), onSecondaryContainer = Color(0xFFF3F6FC),
    tertiary = Color(0xFFFFD400), onTertiary = Color(0xFF172033),
    background = Color(0xFF131923), onBackground = Color(0xFFF3F6FC),
    surface = Color(0xFF131923), onSurface = Color(0xFFF3F6FC),
    surfaceVariant = Color(0xFF28364F), onSurfaceVariant = Color(0xFFB7C4D9),
    outline = Color(0xFF91A3BE), outlineVariant = Color(0xFF40526F),
    error = Color(0xFFFFB4AB)
)
internal val LoyableShapes = Shapes(
 extraSmall = RoundedCornerShape(2.dp), small = RoundedCornerShape(3.dp),
 medium = RoundedCornerShape(3.dp), large = RoundedCornerShape(3.dp), extraLarge = RoundedCornerShape(3.dp)
)

@Composable
internal fun LoyableModule(content: @Composable () -> Unit) {
 Column(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
  content()
  HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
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
