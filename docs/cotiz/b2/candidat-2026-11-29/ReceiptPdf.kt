package cm.naxa.cotiz
// Adaptation GRILLAD GrilladPdfExport.kt, commit 71dd4a1. Explicit SAF destination; no network or shared cache.
import android.content.Context
import android.net.Uri
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import org.json.JSONObject
import java.io.OutputStream
internal fun cotizReceiptLines(r:JSONObject):List<String> = buildList{
 add(if(r.has("report"))"COTIZ — Rapport de clôture documentaire / Documentary closure report" else "COTIZ — Reçu documentaire / Documentary receipt")
 add("État / State : "+r.optString("state"))
 add("COTIZ ne détient aucun fonds / COTIZ holds no funds")
 listOf("id","group_id","cycle_id","member_id","part_no","due","currency","amount_xaf","method","reference_mask","actor","verifier","created_at","verified_at").forEach{k->add(k+" : "+r.optString(k,"—"))}
 val report=r.optJSONObject("report");if(report!=null){listOf("cashbox_id","from_date","through_date","requested_by","approved_by","closed_at","created_at","rules_version").forEach{k->if(r.has(k))add(k+" : "+r.optString(k))};report.keys().asSequence().sorted().forEach{k->add(k+" : "+report.optString(k))}}
 val corrections=r.optJSONArray("corrections");for(i in 0 until (corrections?.length()?:0)){val x=corrections?.optJSONObject(i)?:continue;add(x.optString("kind")+" : "+x.optString("amount_xaf")+" XAF")}
}
internal fun writeCotizReceiptStream(output:OutputStream,r:JSONObject){
 val pdf=PdfDocument();try{val paint=Paint(Paint.ANTI_ALIAS_FLAG).apply{textSize=12f};cotizReceiptLines(r).flatMap{it.replace(Regex("[\\r\\n\\t]")," ").chunked(70).ifEmpty{listOf("")}}.chunked(44).forEachIndexed{i,lines->val page=pdf.startPage(PdfDocument.PageInfo.Builder(595,842,i+1).create());lines.forEachIndexed{j,line->page.canvas.drawText(line,40f,50f+j*17f,paint)};pdf.finishPage(page)};pdf.writeTo(output)}finally{pdf.close()}
}
internal fun writeCotizReceipt(ctx:Context,uri:Uri,r:JSONObject){ctx.contentResolver.openOutputStream(uri)?.use{writeCotizReceiptStream(it,r)}?:error("Destination indisponible")}
