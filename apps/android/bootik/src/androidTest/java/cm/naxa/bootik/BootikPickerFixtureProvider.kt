package cm.naxa.bootik

import android.app.Activity
import android.database.MatrixCursor
import android.graphics.Bitmap
import android.graphics.Color
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import android.provider.DocumentsContract.Path
import android.provider.DocumentsContract.Root
import android.provider.DocumentsProvider
import android.util.Log
import java.io.File
import java.io.FileNotFoundException

/** A single synthetic PNG for the real Android SAF chooser, in the test APK only. */
class BootikPickerFixtureProvider : DocumentsProvider() {
 companion object {
  const val AUTHORITY="cm.naxa.bootik.test.picker-fixture"
  const val TITLE="BOOTIK Picker Fixture"
  const val FILENAME="bootik-paper-proof-fixture.png"
  const val PROOF="synthetic-proof"
  const val ROOT_DIR="fixture-root"
 }
 override fun onCreate()=true

 override fun queryRoots(projection:Array<out String>?):MatrixCursor{
  Log.i("BootikPickerFixture","queryRoots=true")
  val columns=projection?:arrayOf(Root.COLUMN_ROOT_ID,Root.COLUMN_DOCUMENT_ID,Root.COLUMN_TITLE,
   Root.COLUMN_SUMMARY,Root.COLUMN_ICON,Root.COLUMN_FLAGS,Root.COLUMN_MIME_TYPES,Root.COLUMN_AVAILABLE_BYTES)
  return cursor(columns,mapOf(Root.COLUMN_ROOT_ID to ROOT_DIR,Root.COLUMN_DOCUMENT_ID to ROOT_DIR,
   Root.COLUMN_TITLE to TITLE,Root.COLUMN_SUMMARY to "Synthetic proof image",
   Root.COLUMN_ICON to android.R.drawable.ic_menu_gallery,Root.COLUMN_AVAILABLE_BYTES to -1L,
   Root.COLUMN_FLAGS to (Root.FLAG_LOCAL_ONLY or Root.FLAG_SUPPORTS_IS_CHILD),Root.COLUMN_MIME_TYPES to "image/*"))
 }

 override fun queryDocument(documentId:String,projection:Array<out String>?)=
  documentCursor(documentId,projection)

 override fun queryChildDocuments(parentDocumentId:String,projection:Array<out String>?,sortOrder:String?):MatrixCursor{
  if(parentDocumentId!=ROOT_DIR)throw FileNotFoundException()
  return documentCursor(PROOF,projection)
 }

 override fun isChildDocument(parentDocumentId:String,documentId:String):Boolean =
  parentDocumentId==ROOT_DIR && documentId==PROOF

 override fun findDocumentPath(parentDocumentId:String?,childDocumentId:String):Path{
  if(parentDocumentId!=null&&parentDocumentId!=ROOT_DIR)throw FileNotFoundException()
  val path=when(childDocumentId){
   ROOT_DIR->listOf(ROOT_DIR)
   PROOF->listOf(ROOT_DIR,PROOF)
   else->throw FileNotFoundException()
  }
  return Path(if(parentDocumentId==null)ROOT_DIR else null,path)
 }

 @Synchronized
 private fun proofFile():File{
  val file=File(requireNotNull(context).cacheDir,FILENAME)
  if(!file.isFile||file.length()==0L){
   val bitmap=Bitmap.createBitmap(24,16,Bitmap.Config.ARGB_8888)
   try{
    bitmap.eraseColor(Color.WHITE)
    for(x in 4..19)bitmap.setPixel(x,7,Color.BLUE)
    file.outputStream().use{check(bitmap.compress(Bitmap.CompressFormat.PNG,100,it))}
   }finally{bitmap.recycle()}
  }
  return file
 }

 private fun documentCursor(id:String,projection:Array<out String>?):MatrixCursor{
  if(id!=ROOT_DIR&&id!=PROOF)throw FileNotFoundException()
  val directory=id==ROOT_DIR
  val columns=projection?:arrayOf(Document.COLUMN_DOCUMENT_ID,Document.COLUMN_DISPLAY_NAME,
   Document.COLUMN_MIME_TYPE,Document.COLUMN_FLAGS,Document.COLUMN_SIZE)
  return cursor(columns,mapOf(Document.COLUMN_DOCUMENT_ID to id,
   Document.COLUMN_DISPLAY_NAME to if(directory)TITLE else FILENAME,
   Document.COLUMN_MIME_TYPE to if(directory)Document.MIME_TYPE_DIR else "image/png",
   Document.COLUMN_FLAGS to 0,Document.COLUMN_SIZE to if(directory)null else proofFile().length()))
 }

 private fun cursor(columns:Array<out String>,row:Map<String,Any?>):MatrixCursor=
  MatrixCursor(columns).apply{addRow(columns.map{row[it]})}

 override fun openDocument(documentId:String,mode:String,signal:CancellationSignal?):ParcelFileDescriptor{
  if(documentId!=PROOF||mode!="r")throw FileNotFoundException()
  signal?.throwIfCanceled()
  return ParcelFileDescriptor.open(proofFile(),ParcelFileDescriptor.MODE_READ_ONLY)
 }
}

/** Launchable by the CI shell only; ordinary component lifecycle, no URI grant or file transfer. */
class BootikPickerFixtureActivationActivity : Activity() {
 override fun onCreate(savedInstanceState:Bundle?){
  super.onCreate(savedInstanceState)
  contentResolver.notifyChange(DocumentsContract.buildRootsUri(BootikPickerFixtureProvider.AUTHORITY),null)
  finish()
 }
}
