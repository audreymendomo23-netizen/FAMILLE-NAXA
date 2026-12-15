package cm.naxa.bootik

import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.util.Base64
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.OutputStream

private data class BonPdfBlock(val text: String, val size: Float = 12f, val bold: Boolean = false)

private fun JSONObject.label(key: String): String? =
 opt(key)?.takeUnless { it == JSONObject.NULL }?.toString()
  ?.replace(Regex("[\\s\\p{Cc}]+"), " ")?.trim()?.takeIf { it.isNotEmpty() }

private fun bonTitle(kind: String): String = when (kind) {
 "bc" -> "Bon de commande"
 "ba" -> "Bon d’achat interne"
 "bl" -> "Bon de livraison"
 "br" -> "Bon de réception"
 else -> error("Unsupported logistics document")
}

private fun bonBlocks(record: JSONObject): List<BonPdfBlock> = buildList {
 require(record.opt("fiscal") == false)
 val kind = record.getString("document_type")
 val header = record.getJSONObject("issuer_header")
 add(BonPdfBlock(if (kind == "bc" && header.label("purchase_order_label") == "bon_achat") "Bon d’achat (commande)" else bonTitle(kind), 24f, true))
 add(BonPdfBlock(requireNotNull(record.label("document_no")), 14f, true))
 header.label("display_name")?.let { add(BonPdfBlock(it, 18f, true)) }
 val labels = mapOf("legal_form" to "Forme juridique", "address" to "Siège social", "phone" to "Téléphone", "email" to "E-mail", "niu" to "NIU", "rccm" to "RCCM")
 labels.forEach { (key, label) -> header.label(key)?.let { add(BonPdfBlock("$label : $it")) } }
 if (header.label("niu") != null || header.label("rccm") != null)
  add(BonPdfBlock("Références déclarées par l’entreprise émettrice.", 10f))
 val meta = mapOf("buyer_name" to "Acheteur", "seller_name" to "Fournisseur", "order_id" to "Commande",
  "issued_at" to "Émis le", "event_at" to if (kind == "br") "Réception constatée le" else "Remise constatée le")
 meta.forEach { (key, label) -> record.label(key)?.let { add(BonPdfBlock("$label : $it")) } }
 add(BonPdfBlock("Articles", 16f, true))
 val rows = record.getJSONArray("lines")
 require(rows.length() > 0)
 for (index in 0 until rows.length()) {
  val row = rows.getJSONObject(index)
  add(BonPdfBlock("${index + 1}. ${requireNotNull(row.label("item"))}", 13f, true))
  val quantity = requireNotNull(row.label("quantity"))
  val unit = row.label("unit")?.let { " $it" }.orEmpty()
  add(BonPdfBlock("Quantité : $quantity$unit"))
  if (kind == "bc" || kind == "ba") row.label("unit_price_fcfa")?.let { add(BonPdfBlock("Prix unitaire : $it FCFA")) }
 }
 add(BonPdfBlock("Document non fiscal. Ne tient pas lieu de facture.", 10f, true))
}

internal fun writeBootikBusinessPdf(record: JSONObject, output: OutputStream) {
 val blocks = bonBlocks(record)
 val pdf = PdfDocument()
 var unfinished: PdfDocument.Page? = null
 var drawnLogo: android.graphics.Bitmap? = null
 try {
  val width = 595
  val height = 842
  val inset = 42
  var number = 1
  var page = pdf.startPage(PdfDocument.PageInfo.Builder(width, height, number).create())
  unfinished = page
  var y = inset
  val accent = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(23, 94, 77) }
  val bannerLabel = TextPaint().apply { color = Color.WHITE; textSize = 12f; isAntiAlias = true; typeface = Typeface.DEFAULT_BOLD }
  page.canvas.drawRoundRect(RectF(inset.toFloat(), y.toFloat(), (width - inset).toFloat(), (y + 40).toFloat()), 6f, 6f, accent)
  page.canvas.drawText("DOCUMENT LOGISTIQUE", (inset + 12).toFloat(), (y + 25).toFloat(), bannerLabel)
  y += 52
  record.getJSONObject("issuer_header").label("logo_base64")?.takeIf { it.length <= 16_384 }?.let { image ->
   try {
    val bytes = Base64.decode(image, Base64.DEFAULT)
    val info = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, info)
    if (bytes.size <= 12_288 && info.outWidth in 1..384 && info.outHeight in 1..384 && info.outMimeType == "image/png") {
     BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.let { logo ->
      drawnLogo = logo
      val scale = minOf(94f / logo.width, 48f / logo.height)
      val left = inset.toFloat()
      val top = y.toFloat()
      page.canvas.drawBitmap(logo, null, RectF(left, top, left + logo.width * scale, top + logo.height * scale), Paint(Paint.FILTER_BITMAP_FLAG))
      y += (logo.height * scale).toInt() + 10
     }
    }
   } catch (_: IllegalArgumentException) {
    // An unavailable logo does not make an issued document unusable.
   }
  }
  val foot = TextPaint().apply { color = Color.DKGRAY; textSize = 9f; isAntiAlias = true }
  fun finishPage() {
   page.canvas.drawText("BOOTIK  •  Page $number", inset.toFloat(), (height - 24).toFloat(), foot)
   pdf.finishPage(page)
   unfinished = null
  }
  for (block in blocks) {
   val paint = TextPaint().apply {
    isAntiAlias = true
    color = Color.rgb(24, 31, 40)
    textSize = block.size
    typeface = if (block.bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
   }
   val layout = StaticLayout.Builder.obtain(block.text, 0, block.text.length, paint, width - 2 * inset)
    .setAlignment(Layout.Alignment.ALIGN_NORMAL).setIncludePad(false).build()
   var line = 0
   while (line < layout.lineCount) {
    val top = layout.getLineTop(line)
    val bottomLimit = height - inset - y
    var end = line
    while (end < layout.lineCount && layout.getLineBottom(end) - top <= bottomLimit) end++
    if (end == line) {
     finishPage()
     number++
     page = pdf.startPage(PdfDocument.PageInfo.Builder(width, height, number).create())
     unfinished = page
     y = inset
     continue
    }
    val used = layout.getLineBottom(end - 1) - top
    val canvas = page.canvas
    canvas.save()
    canvas.clipRect(inset, y, width - inset, y + used)
    canvas.translate(inset.toFloat(), (y - top).toFloat())
    layout.draw(canvas)
    canvas.restore()
    y += used + 7
    line = end
   }
  }
  finishPage()
  pdf.writeTo(output)
 } finally {
  try { unfinished?.let { pdf.finishPage(it) } } finally {
   try { pdf.close() } finally { drawnLogo?.recycle() }
  }
 }
}

@Composable
internal fun rememberBootikBusinessPdfExport(onError: () -> Unit): (JSONObject) -> Unit {
 val context = LocalContext.current
 val scope = rememberCoroutineScope()
 val error by rememberUpdatedState(onError)
 var pending by remember { mutableStateOf<String?>(null) }
 var writing by remember { mutableStateOf(false) }
 val launcher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { uri ->
  val record = pending
  pending = null
  if (uri != null && record != null) {
   writing = true
   scope.launch {
    try {
     withContext(Dispatchers.IO) {
      val immutableRecord = JSONObject(record)
      bonBlocks(immutableRecord) // Validate before opening a destination.
      requireNotNull(context.contentResolver.openOutputStream(uri, "wt")).use { writeBootikBusinessPdf(immutableRecord, it) }
     }
    } catch (e: CancellationException) {
     throw e
    } catch (_: Exception) {
     error()
    } finally {
     writing = false
    }
   }
  }
 }
 return export@{ doc ->
  if (pending != null || writing) return@export
  try {
   require(doc.opt("fiscal") == false)
   bonTitle(doc.getString("document_type"))
   val no = requireNotNull(doc.label("document_no")).replace(Regex("[^a-zA-Z0-9._-]"), "_").take(100)
   pending = doc.toString()
   launcher.launch("BOOTIK_$no.pdf")
  } catch (_: Exception) {
   pending = null
   error()
  }
 }
}
