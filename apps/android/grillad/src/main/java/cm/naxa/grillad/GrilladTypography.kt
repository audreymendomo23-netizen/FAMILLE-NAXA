package cm.naxa.grillad
import androidx.compose.material3.Typography
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.unit.sp
// Manrope (SIL OFL 1.1) bundled locally. Android system font fallback handles unsupported glyphs.
@OptIn(ExperimentalTextApi::class)
internal fun grilladTypography(): Typography {
 val family=FontFamily(
  Font(R.font.grillad_manrope,weight=FontWeight.Normal,variationSettings=FontVariation.Settings(FontVariation.weight(400))),
  Font(R.font.grillad_manrope,weight=FontWeight.SemiBold,variationSettings=FontVariation.Settings(FontVariation.weight(600))),
  Font(R.font.grillad_manrope,weight=FontWeight.Bold,variationSettings=FontVariation.Settings(FontVariation.weight(700))))
 val body=FontFamily(
  Font(R.font.grillad_manrope,weight=FontWeight.Normal,variationSettings=FontVariation.Settings(FontVariation.weight(400))),
  Font(R.font.grillad_manrope,weight=FontWeight.Medium,variationSettings=FontVariation.Settings(FontVariation.weight(500))))
 val t = Typography()
 return Typography(
  displayLarge=t.displayLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum",letterSpacing=(-0.2).sp), displayMedium=t.displayMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum",letterSpacing=(-0.2).sp), displaySmall=t.displaySmall.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum",letterSpacing=(-0.2).sp),
  headlineLarge=t.headlineLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum",letterSpacing=(-0.2).sp), headlineMedium=t.headlineMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum",letterSpacing=(-0.2).sp), headlineSmall=t.headlineSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum",letterSpacing=(-0.2).sp),
  titleLarge=t.titleLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum",letterSpacing=(-0.2).sp), titleMedium=t.titleMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum",letterSpacing=(-0.2).sp), titleSmall=t.titleSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum",letterSpacing=(-0.2).sp),
  bodyLarge=t.bodyLarge.copy(fontFamily=body,fontWeight=FontWeight.Normal,fontFeatureSettings="tnum",lineHeight=25.sp), bodyMedium=t.bodyMedium.copy(fontFamily=body,fontWeight=FontWeight.Normal,fontFeatureSettings="tnum",lineHeight=22.sp), bodySmall=t.bodySmall.copy(fontFamily=body,fontWeight=FontWeight.Normal,fontFeatureSettings="tnum"),
  labelLarge=t.labelLarge.copy(fontFamily=body,fontWeight=FontWeight.Medium), labelMedium=t.labelMedium.copy(fontFamily=body,fontWeight=FontWeight.Medium), labelSmall=t.labelSmall.copy(fontFamily=body,fontWeight=FontWeight.Medium)
 )
}
