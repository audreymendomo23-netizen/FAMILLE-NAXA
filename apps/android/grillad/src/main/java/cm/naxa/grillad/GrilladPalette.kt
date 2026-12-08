package cm.naxa.grillad

import android.content.Context
import android.content.SharedPreferences
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp

private const val PALETTE_KEY="dynamic_palette"
private fun palettePrefs(context:Context)=context.getSharedPreferences("grillad-appearance-v1",Context.MODE_PRIVATE)

/** System palette remains default; the vivid GRILLAD palette is available on every Android version. */
@Composable internal fun grilladDynamicPalette():Boolean{
 val context=LocalContext.current
 val prefs=remember(context){palettePrefs(context)}
 var dynamic by remember(prefs){mutableStateOf(prefs.getBoolean(PALETTE_KEY,true))}
 DisposableEffect(prefs){
  val listener=SharedPreferences.OnSharedPreferenceChangeListener{_,key->if(key==PALETTE_KEY)dynamic=prefs.getBoolean(PALETTE_KEY,true)}
  prefs.registerOnSharedPreferenceChangeListener(listener)
  onDispose{prefs.unregisterOnSharedPreferenceChangeListener(listener)}
 }
 return dynamic
}
@Composable internal fun GrilladPaletteChoices(tr:(String)->String={it}){
 val context=LocalContext.current
 if(android.os.Build.VERSION.SDK_INT<31)return
 val prefs=remember(context){palettePrefs(context)}
 val dynamic=grilladDynamicPalette()
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
  GrilladSectionTitle(tr("Couleurs"),compact=true)
  GrilladChoice(tr("Couleurs du téléphone"),dynamic,true,{prefs.edit().putBoolean(PALETTE_KEY,true).apply()},Modifier.fillMaxWidth())
  GrilladChoice(tr("Couleurs GRILLAD"),!dynamic,true,{prefs.edit().putBoolean(PALETTE_KEY,false).apply()},Modifier.fillMaxWidth())
 }
}

internal val GrilladEmberLight=lightColorScheme(
 primary=Color(0xFFFF6A00),onPrimary=Color(0xFF291200),
 primaryContainer=Color(0xFFFFE0C2),onPrimaryContainer=Color(0xFF451B00),
 secondary=Color(0xFFFFC400),onSecondary=Color(0xFF2D2100),
 secondaryContainer=Color(0xFFFFF0AA),onSecondaryContainer=Color(0xFF302300),
 tertiary=Color(0xFFC92C19),onTertiary=Color.White,
 tertiaryContainer=Color(0xFFFFDAD5),onTertiaryContainer=Color(0xFF410900),
 background=Color(0xFFFFFFFF),onBackground=Color(0xFF251A12),
 surface=Color.White,onSurface=Color(0xFF251A12),surfaceTint=Color(0xFFFF6A00),
 surfaceContainerLowest=Color.White,surfaceContainerLow=Color(0xFFFFFFFF),
 surfaceContainer=Color(0xFFF8F8F8),surfaceContainerHigh=Color(0xFFF3F3F3),surfaceContainerHighest=Color(0xFFECECEC),
 surfaceBright=Color(0xFFFFFFFF),surfaceDim=Color(0xFFE5E5E5),
 surfaceVariant=Color(0xFFF5F5F5),onSurfaceVariant=Color(0xFF4C4540),
 outline=Color(0xFF817870),outlineVariant=Color(0xFFE0DDDA),
 error=Color(0xFFBA1A1A),onError=Color.White,errorContainer=Color(0xFFFFDAD6),onErrorContainer=Color(0xFF410002)
)
internal val GrilladEmberDark=darkColorScheme(
 primary=Color(0xFFFF9A36),onPrimary=Color(0xFF291200),
 primaryContainer=Color(0xFF783000),onPrimaryContainer=Color(0xFFFFE0C2),
 secondary=Color(0xFFFFC400),onSecondary=Color(0xFF2D2100),
 secondaryContainer=Color(0xFF5C4500),onSecondaryContainer=Color(0xFFFFF0AA),
 tertiary=Color(0xFFFF7566),onTertiary=Color(0xFF360900),
 tertiaryContainer=Color(0xFF8A2016),onTertiaryContainer=Color(0xFFFFDAD5),
 background=Color(0xFF17110D),onBackground=Color(0xFFFFF3E8),
 surface=Color(0xFF21150F),onSurface=Color(0xFFFFF3E8),surfaceTint=Color(0xFFFF9A36),
 surfaceContainerLowest=Color(0xFF110C08),surfaceContainerLow=Color(0xFF2C1B12),
 surfaceContainer=Color(0xFF352218),surfaceContainerHigh=Color(0xFF40281A),surfaceContainerHighest=Color(0xFF503322),
 surfaceBright=Color(0xFF503322),surfaceDim=Color(0xFF17110D),
 surfaceVariant=Color(0xFF4B3020),onSurfaceVariant=Color(0xFFFFD9B9),
 outline=Color(0xFFD1A989),outlineVariant=Color(0xFF6B4A34),
 error=Color(0xFFFFB4AB),onError=Color(0xFF410002),errorContainer=Color(0xFF93000A),onErrorContainer=Color(0xFFFFDAD6)
)

/** White-first light surfaces in both phone-color and GRILLAD modes. Keep dynamic accents. */
internal fun grilladWhiteSurfaces(scheme:ColorScheme):ColorScheme=scheme.copy(
 background=Color.White,surface=Color.White,surfaceBright=Color.White,
 surfaceContainerLowest=Color.White,surfaceContainerLow=Color.White,
 surfaceContainer=Color(0xFFF8F8F8),surfaceContainerHigh=Color(0xFFF3F3F3),
 surfaceContainerHighest=Color(0xFFECECEC),surfaceDim=Color(0xFFE5E5E5),
 surfaceVariant=Color(0xFFF5F5F5),onBackground=Color(0xFF251A12),
 onSurface=Color(0xFF251A12),onSurfaceVariant=Color(0xFF4C4540),
 outline=Color(0xFF817870),outlineVariant=Color(0xFFE0DDDA)
)
