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
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

// LOYABLE fallback palette; Material You selected by native shell.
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
 Surface(modifier = Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surfaceContainerLow, tonalElevation = 1.dp) {
  Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) { content() }
 }
}

// Bundled, licensed typefaces; no remote font fetch on Android.
@OptIn(ExperimentalTextApi::class)
internal fun loyableTypography(locale: String): Typography {
 val arabic=FontFamily(Font(R.font.loyable_arabic))
 val family=if(locale=="ar")arabic else FontFamily(
  Font(R.font.loyable_jakarta,weight=FontWeight.Normal,variationSettings=FontVariation.Settings(FontVariation.weight(400))),
  Font(R.font.loyable_jakarta,weight=FontWeight.SemiBold,variationSettings=FontVariation.Settings(FontVariation.weight(600))),
  Font(R.font.loyable_jakarta,weight=FontWeight.Bold,variationSettings=FontVariation.Settings(FontVariation.weight(700))))
 val body=if(locale=="ar")arabic else FontFamily(
  Font(R.font.loyable_inter,weight=FontWeight.Normal,variationSettings=FontVariation.Settings(FontVariation.weight(400))),
  Font(R.font.loyable_inter,weight=FontWeight.Medium,variationSettings=FontVariation.Settings(FontVariation.weight(500))))
 val t = Typography()
 return Typography(
  displayLarge=t.displayLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), displayMedium=t.displayMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), displaySmall=t.displaySmall.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"),
  headlineLarge=t.headlineLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), headlineMedium=t.headlineMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), headlineSmall=t.headlineSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"),
  titleLarge=t.titleLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), titleMedium=t.titleMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), titleSmall=t.titleSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"),
  bodyLarge=t.bodyLarge.copy(fontFamily=body,fontWeight=FontWeight.Normal,fontFeatureSettings="tnum"), bodyMedium=t.bodyMedium.copy(fontFamily=body,fontWeight=FontWeight.Normal,fontFeatureSettings="tnum"), bodySmall=t.bodySmall.copy(fontFamily=body,fontWeight=FontWeight.Normal,fontFeatureSettings="tnum"),
  labelLarge=t.labelLarge.copy(fontFamily=body,fontWeight=FontWeight.Medium), labelMedium=t.labelMedium.copy(fontFamily=body,fontWeight=FontWeight.Medium), labelSmall=t.labelSmall.copy(fontFamily=body,fontWeight=FontWeight.Medium)
 )
}
