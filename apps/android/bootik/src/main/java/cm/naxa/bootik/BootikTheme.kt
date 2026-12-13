package cm.naxa.bootik

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.Shapes
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp

private val BootikNavy = Color(0xFF052163)
private val BootikOrange = Color(0xFFFC7820)
private val BootikInk = Color(0xFF17233D)
private val BootikGlacier = Color(0xFFE8F0FC)
private val BootikTurquoiseInk = Color(0xFF006B69)

// Keep system adaptation for supporting roles, without letting wallpaper replace
// institutional colours or the white reading surface.
@Composable
fun BootikTheme(content: @Composable () -> Unit) {
    val dark=isSystemInDarkTheme()
    val context=LocalContext.current
    val base=if(Build.VERSION.SDK_INT>=31){
        if(dark)dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
    }else if(dark)darkColorScheme() else lightColorScheme()
    val colors=if(dark)base.copy(
        primary=Color(0xFFBBCBFF),onPrimary=BootikNavy,
        primaryContainer=Color(0xFF1F376B),onPrimaryContainer=Color(0xFFE8F0FC),
        secondary=Color(0xFFFFB783),onSecondary=Color(0xFF492400),
        secondaryContainer=Color(0xFF67370D),onSecondaryContainer=Color(0xFFFFDDC6),
        tertiary=Color(0xFF7FDBD4),onTertiary=Color(0xFF003735),
        background=Color(0xFF101828),onBackground=Color(0xFFE9EDF6),
        surface=Color(0xFF101828),onSurface=Color(0xFFE9EDF6),
        surfaceVariant=Color(0xFF273347),onSurfaceVariant=Color(0xFFBFC9DB),
        error=Color(0xFFFFB3B8),onError=Color(0xFF570819)
    )else base.copy(
        primary=BootikNavy,onPrimary=Color.White,
        primaryContainer=BootikGlacier,onPrimaryContainer=BootikNavy,
        secondary=BootikOrange,onSecondary=BootikInk,
        secondaryContainer=Color(0xFFFFE5D4),onSecondaryContainer=Color(0xFF642900),
        tertiary=BootikTurquoiseInk,onTertiary=Color.White,
        background=Color.White,onBackground=BootikInk,
        surface=Color.White,onSurface=BootikInk,
        surfaceTint=BootikNavy,surfaceVariant=BootikGlacier,onSurfaceVariant=Color(0xFF4C5870),
        error=Color(0xFFB32637),onError=Color.White
    )
    MaterialTheme(colorScheme=colors,shapes=Shapes(extraSmall=RoundedCornerShape(6.dp),small=RoundedCornerShape(10.dp),medium=RoundedCornerShape(16.dp),large=RoundedCornerShape(24.dp),extraLarge=RoundedCornerShape(30.dp)),content=content)
}
