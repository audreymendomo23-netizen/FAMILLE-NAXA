// Reused NAXA SERVICES NativeReportExport at 360ed090f7a72648581c8ea068a07977dde357b1
package cm.naxa.bootik

import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import java.io.OutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/** Export local indicatif. Cellules numériques et texte inline, jamais de formules injectées. */
internal object BootikReportExport {
    private fun xml(s:String)=s.filter { it=='\t'||it=='\n'||it=='\r'||it>=' ' }.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;").replace("\"","&quot;").replace("'","&apos;")
    fun writeXlsx(out:OutputStream,rows:List<List<Any?>>) {
        require(rows.isNotEmpty()&&rows.size<=10000&&rows.all { it.size<=26 })
        val ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
        ZipOutputStream(out).use { zip ->
            fun entry(name:String,value:String){zip.putNextEntry(ZipEntry(name));zip.write(value.toByteArray(Charsets.UTF_8));zip.closeEntry()}
            entry("[Content_Types].xml","""<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>""")
            entry("_rels/.rels","""<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>""")
            entry("xl/workbook.xml","""<workbook xmlns="$ns" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Rapport" sheetId="1" r:id="rId1"/></sheets></workbook>""")
            entry("xl/_rels/workbook.xml.rels","""<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>""")
            val body=buildString {
                append("<worksheet xmlns=\"").append(ns).append("\"><sheetData>")
                rows.forEachIndexed { i,row ->
                    append("<row r=\"").append(i+1).append("\">")
                    row.forEachIndexed { j,value ->
                        if(value!=null){
                            val cell=('A'+j).toString()+(i+1)
                            if(value is Number)append("<c r=\"").append(cell).append("\"><v>").append(value).append("</v></c>")
                            else append("<c r=\"").append(cell).append("\" t=\"inlineStr\"><is><t xml:space=\"preserve\">").append(xml(value.toString())).append("</t></is></c>")
                        }
                    };append("</row>")
                };append("</sheetData></worksheet>")
            }
            entry("xl/worksheets/sheet1.xml",body)
        }
    }
    // Adapted from the NAXA SERVICES PdfDocument engine: BOOTIK report rows, paginated and wrapped.
    fun writePdf(out:OutputStream,rows:List<List<Any?>>,title:String="BOOTIK — rapport indicatif",footer:String="hors clôture comptable"){
        require(rows.isNotEmpty()&&rows.size<=10000)
        val document=PdfDocument()
        try {
            val paint=Paint(Paint.ANTI_ALIAS_FLAG).apply{textSize=11f}
            val lines=rows.flatMap { row ->
                val text=row.joinToString(" | "){it?.toString()?:"Indéterminé"}.replace('\n',' ').replace('\r',' ')
                val wrapped=mutableListOf<String>();var left=text
                while(left.isNotEmpty()){val n=paint.breakText(left,true,525f,null).coerceAtLeast(1);wrapped.add(left.take(n));left=left.drop(n)}
                if(wrapped.isEmpty())listOf("") else wrapped
            }
            lines.chunked(42).forEachIndexed{index,chunk->
                val page=document.startPage(PdfDocument.PageInfo.Builder(595,842,index+1).create())
                val canvas=page.canvas
                canvas.drawText(title,35f,40f,paint)
                chunk.forEachIndexed{i,line->canvas.drawText(line,35f,65f+i*17f,paint)}
                canvas.drawText("Page "+(index+1)+" — "+footer,35f,810f,paint)
                document.finishPage(page)
            }
            document.writeTo(out)
        }finally{document.close()}
    }
}
