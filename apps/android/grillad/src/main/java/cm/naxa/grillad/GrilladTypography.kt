package cm.naxa.grillad
import androidx.compose.material3.Typography
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.ExperimentalTextApi
// Bundled, licensed typefaces; no remote font fetch on Android.
@OptIn(ExperimentalTextApi::class)
internal fun grilladTypography(): Typography {
 val family=FontFamily(
  Font(R.font.grillad_jakarta,weight=FontWeight.Normal,variationSettings=FontVariation.Settings(FontVariation.weight(400))),
  Font(R.font.grillad_jakarta,weight=FontWeight.SemiBold,variationSettings=FontVariation.Settings(FontVariation.weight(600))),
  Font(R.font.grillad_jakarta,weight=FontWeight.Bold,variationSettings=FontVariation.Settings(FontVariation.weight(700))))
 val body=FontFamily(
  Font(R.font.grillad_inter,weight=FontWeight.Normal,variationSettings=FontVariation.Settings(FontVariation.weight(400))),
  Font(R.font.grillad_inter,weight=FontWeight.Medium,variationSettings=FontVariation.Settings(FontVariation.weight(500))))
 val t = Typography()
 return Typography(
  displayLarge=t.displayLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), displayMedium=t.displayMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), displaySmall=t.displaySmall.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"),
  headlineLarge=t.headlineLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), headlineMedium=t.headlineMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), headlineSmall=t.headlineSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"),
  titleLarge=t.titleLarge.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), titleMedium=t.titleMedium.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"), titleSmall=t.titleSmall.copy(fontFamily=family,fontWeight=FontWeight.Bold,fontFeatureSettings="tnum"),
  bodyLarge=t.bodyLarge.copy(fontFamily=body,fontWeight=FontWeight.Normal,fontFeatureSettings="tnum"), bodyMedium=t.bodyMedium.copy(fontFamily=body,fontWeight=FontWeight.Normal,fontFeatureSettings="tnum"), bodySmall=t.bodySmall.copy(fontFamily=body,fontWeight=FontWeight.Normal,fontFeatureSettings="tnum"),
  labelLarge=t.labelLarge.copy(fontFamily=body,fontWeight=FontWeight.Medium), labelMedium=t.labelMedium.copy(fontFamily=body,fontWeight=FontWeight.Medium), labelSmall=t.labelSmall.copy(fontFamily=body,fontWeight=FontWeight.Medium)
 )
}
