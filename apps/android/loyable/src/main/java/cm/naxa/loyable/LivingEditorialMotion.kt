package cm.naxa.loyable

import android.graphics.BitmapFactory
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal fun livingHeroHeightDp(viewportDp: Int): Int =
    (viewportDp.coerceAtLeast(0) * 35L / 100L).toInt().coerceAtMost(400)

/** Missing denominator and inconsistent reports must never become an empty 0% gauge. */
internal fun livingReportFraction(value: Long, total: Long): Float? =
    if (value < 0 || total <= 0 || value > total) null else (value.toDouble() / total).toFloat()

@Composable internal fun LivingEdgeHero(asset: String, height: Dp, scrollProgress: () -> Float = { 0f }) {
    val context = LocalContext.current
    val photo by produceState<ImageBitmap?>(null, context, asset) {
        value = withContext(Dispatchers.IO) {
            runCatching {
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                context.assets.open(asset).use { BitmapFactory.decodeStream(it, null, bounds) }
                if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return@runCatching null
                var sample = 1
                while (maxOf(bounds.outWidth, bounds.outHeight) / sample > 1600) sample *= 2
                context.assets.open(asset).use {
                    BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })?.asImageBitmap()
                }
            }.getOrNull()
        }
    }
    Box(Modifier.fillMaxWidth().height(height + 16.dp).background(Color(0xFF142632)).testTag("living-edge-hero")) {
        photo?.let { Image(it, contentDescription = null, modifier = Modifier.matchParentSize().graphicsLayer {
            val zoom = 1f + .06f * scrollProgress()
            scaleX = zoom
            scaleY = zoom
        }, contentScale = ContentScale.Crop) }
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(
            0f to Color.Black.copy(alpha = .76f), .42f to Color.Black.copy(alpha = .38f), 1f to Color.Transparent,
        )))
    }
}

@Composable internal fun LivingSearchIcon() {
    val ink = LocalContentColor.current
    Canvas(Modifier.size(24.dp)) {
        val width = 2.dp.toPx()
        drawCircle(ink, size.minDimension * .25f, Offset(size.width * .43f, size.height * .43f), style = Stroke(width))
        drawLine(ink, Offset(size.width * .62f, size.height * .62f), Offset(size.width * .83f, size.height * .83f), width, StrokeCap.Round)
    }
}

@Composable internal fun LivingReportGauge(label: String, value: Long, total: Long, unit: String) {
    val fraction = livingReportFraction(value, total) ?: return
    val motion = livingMotionEnabled()
    var shown by remember(label) { mutableStateOf(!motion) }
    LaunchedEffect(label) { shown = true }
    val fill by animateFloatAsState(if (shown || !motion) fraction else 0f, livingMotionSpec(motion, 380), label = "loyable-report")
    val colors = MaterialTheme.colorScheme
    Surface(shape = MaterialTheme.shapes.large, color = colors.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
        Row(Modifier.padding(12.dp), horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
            Canvas(Modifier.size(55.dp).clearAndSetSemantics {}) {
                val inset = 4.dp.toPx()
                val bounds = Size(size.width - inset * 2, size.height - inset * 2)
                val stroke = Stroke(width = inset * 1.4f, cap = StrokeCap.Round)
                drawArc(colors.outlineVariant, -90f, 360f, false, Offset(inset, inset), bounds, style = stroke)
                if (fill > 0f) drawArc(colors.primary, -90f, 360f * fill, false, Offset(inset, inset), bounds, style = stroke)
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(label, style = MaterialTheme.typography.labelMedium)
                Text("$value / $total " + unit, style = MaterialTheme.typography.titleMedium)
                Text(kotlin.math.round(fraction * 100f).toInt().toString() + " %", style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

private val livingMaintenanceOrder = listOf("received", "qualified", "assigned", "in_progress", "work_completed", "closed")

internal fun livingMaintenanceStage(state: String): Pair<Int, Int>? =
    livingMaintenanceOrder.indexOf(state).takeIf { it >= 0 }?.let { (it + 1) to livingMaintenanceOrder.size }

/** Branch statuses remain text-only; there is no inferred stage for a refusal or rework. */
@Composable internal fun LivingMaintenanceProgress(serverState: String, locale: String) {
    val (stage, total) = livingMaintenanceStage(serverState) ?: return
    val enabled = livingMotionEnabled()
    val fraction by animateFloatAsState(stage.toFloat() / total, livingMotionSpec(enabled, 300), label = "loyable-service-step")
    val label = when (locale) {
        "en" -> "Step $stage of $total"
        "ar" -> "المرحلة $stage من $total"
        "ff-CM" -> "Daawal $stage / $total"
        else -> "Étape $stage sur $total"
    }
    Column(Modifier.fillMaxWidth().testTag("living-maintenance-progress"), verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Text(label, style = MaterialTheme.typography.labelMedium)
        val colors = MaterialTheme.colorScheme
        Canvas(Modifier.fillMaxWidth().height(6.dp).clearAndSetSemantics {}) {
            val gap = 4.dp.toPx()
            val width = (size.width - gap * (total - 1)).coerceAtLeast(0f) / total
            repeat(total) { index ->
                val x = (width + gap) * index
                val start = Offset(x, 0f)
                val reached = (fraction * total - index).coerceIn(0f, 1f)
                drawRect(colors.outlineVariant, start, Size(width, size.height))
                if (reached > 0f) drawRect(colors.primary, start, Size(width * reached, size.height))
            }
        }
    }
}
