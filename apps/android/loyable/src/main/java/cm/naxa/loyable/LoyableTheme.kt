package cm.naxa.loyable

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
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
    tertiary = Color(0xFFF36B26), onTertiary = Color(0xFF18233B),
    background = Color(0xFFF3F6FB), onBackground = Color(0xFF14213D),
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
    tertiary = Color(0xFFFF9A61), onTertiary = Color(0xFF172033),
    background = Color(0xFF10182B), onBackground = Color(0xFFF3F6FC),
    surface = Color(0xFF19243A), onSurface = Color(0xFFF3F6FC),
    surfaceVariant = Color(0xFF28364F), onSurfaceVariant = Color(0xFFB7C4D9),
    outline = Color(0xFF91A3BE), outlineVariant = Color(0xFF40526F),
    error = Color(0xFFFFB4AB)
)
internal val LoyableShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(11.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(28.dp)
)

// Presentation wrapper only: keeps the original panel state, controls and semantics.
@Composable
internal fun LoyableModule(content: @Composable () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            content()
        }
    }
}
