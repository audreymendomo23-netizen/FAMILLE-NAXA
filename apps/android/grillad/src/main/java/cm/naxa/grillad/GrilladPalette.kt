package cm.naxa.grillad

import androidx.compose.material3.*
import androidx.compose.ui.graphics.Color

/** L’Atelier — institutional colors are invariant under wallpaper changes. */
internal object GrilladAtelier {
 val white=Color(0xFFFFFFFF)
 val burgundy=Color(0xFF701C2F)
 val ember=Color(0xFFF47B20)
 val vanilla=Color(0xFFF7EBDD)
 val smoked=Color(0xFF754B35)
 val basil=Color(0xFF25834E)
 val gold=Color(0xFFEFB83D)
 val chili=Color(0xFFD83B3F)
 val charcoal=Color(0xFF353535)
 val darkBurgundy=Color(0xFFFFB1BD)
 val darkEmber=Color(0xFFFFB77A)
 // Semantic contrast variants, not new brand colors.
 val successInk=Color(0xFF175D36)
 val warningInk=Color(0xFF654700)
 val dangerInk=Color(0xFFAD2328)
 val ink=Color(0xFF20191B)
 val onEmber=Color(0xFF23160D)
}

internal val GrilladEmberLight=lightColorScheme(
 primary=GrilladAtelier.burgundy,onPrimary=GrilladAtelier.white,
 primaryContainer=Color(0xFFF9E4E8),onPrimaryContainer=Color(0xFF501323),
 secondary=GrilladAtelier.ember,onSecondary=GrilladAtelier.onEmber,
 secondaryContainer=GrilladAtelier.vanilla,onSecondaryContainer=Color(0xFF422719),
 tertiary=GrilladAtelier.smoked,onTertiary=Color.White,
 tertiaryContainer=Color(0xFFF3E1D5),onTertiaryContainer=Color(0xFF482A1B),
 background=Color.White,onBackground=GrilladAtelier.ink,
 surface=Color.White,onSurface=GrilladAtelier.ink,surfaceTint=GrilladAtelier.burgundy,
 surfaceContainerLowest=Color.White,surfaceContainerLow=Color(0xFFFCFAFA),
 surfaceContainer=Color(0xFFF8F5F5),surfaceContainerHigh=Color(0xFFF3EEEE),surfaceContainerHighest=Color(0xFFEDE6E7),
 surfaceBright=Color.White,surfaceDim=Color(0xFFE8E0E1),
 surfaceVariant=Color(0xFFF3EEEE),onSurfaceVariant=GrilladAtelier.charcoal,
 outline=Color(0xFF827477),outlineVariant=Color(0xFFE0D6D8),
 error=GrilladAtelier.dangerInk,onError=Color.White,errorContainer=Color(0xFFFFDAD9),onErrorContainer=Color(0xFF570B12)
)
internal val GrilladEmberDark=darkColorScheme(
 primary=GrilladAtelier.darkBurgundy,onPrimary=Color(0xFF4F1020),
 primaryContainer=GrilladAtelier.burgundy,onPrimaryContainer=Color(0xFFFFE1E6),
 secondary=GrilladAtelier.darkEmber,onSecondary=GrilladAtelier.onEmber,
 secondaryContainer=Color(0xFF603014),onSecondaryContainer=Color(0xFFFFDCC3),
 tertiary=Color(0xFFE8BBA2),onTertiary=Color(0xFF402515),
 tertiaryContainer=Color(0xFF5C3A28),onTertiaryContainer=Color(0xFFF9DECF),
 background=Color(0xFF191416),onBackground=Color(0xFFF8EFF0),
 surface=Color(0xFF211B1D),onSurface=Color(0xFFF8EFF0),surfaceTint=GrilladAtelier.darkBurgundy,
 surfaceContainerLowest=Color(0xFF141012),surfaceContainerLow=Color(0xFF251E20),
 surfaceContainer=Color(0xFF2B2426),surfaceContainerHigh=Color(0xFF352C2F),surfaceContainerHighest=Color(0xFF413639),
 surfaceBright=Color(0xFF413639),surfaceDim=Color(0xFF191416),
 surfaceVariant=Color(0xFF45383C),onSurfaceVariant=Color(0xFFE2D3D6),
 outline=Color(0xFFB5A3A7),outlineVariant=Color(0xFF5F5054),
 error=Color(0xFFFFB4AB),onError=Color(0xFF410002),errorContainer=Color(0xFF93000A),onErrorContainer=Color(0xFFFFDAD6)
)
