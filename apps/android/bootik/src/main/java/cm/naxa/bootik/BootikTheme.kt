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
private val BootikBackground = Color(0xFFF4F6FB)
private val BootikInk = Color(0xFF17233D)

@Composable
fun BootikTheme(content: @Composable () -> Unit) {
    val dark=isSystemInDarkTheme()
    val context=LocalContext.current
    val colors=when {
        Build.VERSION.SDK_INT>=31 -> if(dark)dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        dark -> darkColorScheme(primary=Color(0xFFBBCBFF),onPrimary=Color(0xFF052163),secondary=Color(0xFFFFB783),onSecondary=Color(0xFF492400),background=Color(0xFF101828),onBackground=Color(0xFFE9EDF6),surface=Color(0xFF192338),onSurface=Color(0xFFE9EDF6),onSurfaceVariant=Color(0xFFBFC9DB))
        else -> lightColorScheme(primary=BootikNavy,onPrimary=Color.White,secondary=BootikOrange,onSecondary=Color.Black,background=BootikBackground,onBackground=BootikInk,surface=Color.White,onSurface=BootikInk,surfaceVariant=Color(0xFFE9EDF6),onSurfaceVariant=Color(0xFF4C5870),error=Color(0xFFB3261E),onError=Color.White)
    }
    MaterialTheme(colorScheme=colors,shapes=Shapes(extraSmall=RoundedCornerShape(6.dp),small=RoundedCornerShape(10.dp),medium=RoundedCornerShape(16.dp),large=RoundedCornerShape(24.dp),extraLarge=RoundedCornerShape(30.dp)),content=content)
}
