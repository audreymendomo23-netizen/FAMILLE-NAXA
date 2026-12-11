package cm.naxa.kultiva

import android.content.Intent
import android.graphics.Bitmap
import java.io.File
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

/** Android accessibility-tree smoke test. This does not certify TalkBack speech or all business forms. */
@RunWith(AndroidJUnit4::class)
class LargeTextNavigationTest {
    private val instrumentation get() = InstrumentationRegistry.getInstrumentation()
    private val automation get() = instrumentation.uiAutomation
    private fun shell(command:String):String =
        ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand(command)).bufferedReader().use { it.readText().trim() }
    private fun normalized(s:CharSequence?) = s?.toString()?.replace(Regex("\\s+")," ")?.trim()
    private fun find(node:AccessibilityNodeInfo?, label:String):AccessibilityNodeInfo? {
        if(node==null)return null
        if(node.isVisibleToUser && (normalized(node.text)==label || normalized(node.contentDescription)==label))return node
        for(i in 0 until node.childCount) {
            val child=find(node.getChild(i),label)
            if(child!=null)return child
        }
        return null
    }
    private fun waitFor(label:String):AccessibilityNodeInfo {
        val until=SystemClock.elapsedRealtime()+20000
        while(SystemClock.elapsedRealtime()<until){
            val node=find(automation.rootInActiveWindow,label)
            if(node!=null)return node
            SystemClock.sleep(250)
        }
        throw AssertionError("Accessible visible node absent: "+label)
    }
    private fun activate(label:String){
        var n:AccessibilityNodeInfo?=waitFor(label)
        while(n!=null){
            val current=n
            if(current.isClickable && current.isEnabled){
                assertTrue("Cannot activate "+label,current.performAction(AccessibilityNodeInfo.ACTION_CLICK))
                return
            }
            n=current.parent
        }
        throw AssertionError("No accessible activation for "+label)
    }
    @Test fun navigationAt200PercentThroughAccessibilityTree(){
        val original=shell("settings get system font_scale")
        val ctx=instrumentation.targetContext
        // Isolated test APK/emulator: no account or production data.
        try{
            shell("settings put system font_scale 2.0")
            assertEquals(2.0f,shell("settings get system font_scale").toFloat(),0.01f)
            val activity=instrumentation.startActivitySync(Intent(ctx,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK))
            try{
                val limit=SystemClock.elapsedRealtime()+10000
                while(activity.resources.configuration.fontScale<1.99f && SystemClock.elapsedRealtime()<limit)SystemClock.sleep(200)
                assertTrue("Activity did not receive 200% font setting",activity.resources.configuration.fontScale>=1.99f)
                waitFor("Onglet Accueil")
                waitFor("Onglet Exploitation")
                waitFor("Onglet Marché")
                waitFor("Onglet Assistant")
                activate("Onglet Exploitation");waitFor("Mon exploitation")
                activate("Onglet Marché");waitFor("Marché agricole")
                activate("Onglet Assistant");waitFor("Assistant agricole")
                activate("Onglet Accueil");waitFor("Mon agriculture, mon avenir.")
            }finally{instrumentation.runOnMainSync{activity.finish()}}
        }finally{
            val scale=original.toFloatOrNull()
            if(scale!=null && scale.isFinite() && scale>0f)shell("settings put system font_scale "+scale)
            else shell("settings delete system font_scale")
        }
    }
    private fun screenshot(name:String){
        val bitmap=automation.takeScreenshot()?:throw AssertionError("Screenshot unavailable")
        val ctx=instrumentation.targetContext
        File(ctx.filesDir,name+".png").outputStream().use{assertTrue(bitmap.compress(Bitmap.CompressFormat.PNG,100,it))}
        bitmap.recycle()
    }
    @Test fun visualMenusAndBackNavigation(){
        val original=shell("settings get system font_scale")
        val ctx=instrumentation.targetContext
        try{
            shell("settings put system font_scale 1.0")
            val activity=instrumentation.startActivitySync(Intent(ctx,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK))
            try{
                waitFor("Mon agriculture, mon avenir.")
                // The packaged asset must be decodable, not a decorative placeholder.
                ctx.assets.open("agricolte_hero.jpg").use{input->
                    val o=android.graphics.BitmapFactory.Options().apply{inJustDecodeBounds=true}
                    android.graphics.BitmapFactory.decodeStream(input,null,o)
                    assertTrue("HD hero required",o.outWidth>=1280&&o.outHeight>=720)
                }
                waitFor("Photo agricole")
                screenshot("agricolte-home")
                activate("Onglet Assistant");waitFor("Assistant agricole")
                activate("Ouvrir Doctor IA");waitFor("Ouvrir Observations")
                screenshot("agricolte-doctor-menu")
                activate("Ouvrir Observations");waitFor("Choisir le cycle")
                activate("Retour");waitFor("Ouvrir Observations")
                activate("Retour");waitFor("Assistant agricole")
                activate("Onglet Exploitation");waitFor("Mon exploitation")
                activate("Ouvrir Parcelles & cultures");waitFor("Créer une exploitation")
                activate("Retour");waitFor("Mon exploitation")
                activate("Onglet Marché");waitFor("Marché agricole")
                activate("Ouvrir Vendre");waitFor("Lots disponibles")
                activate("Retour");waitFor("Marché agricole")
                activate("Onglet Accueil");waitFor("Mon agriculture, mon avenir.")
            }finally{instrumentation.runOnMainSync{activity.finish()}}
        }finally{
            val scale=original.toFloatOrNull()
            if(scale!=null&&scale.isFinite()&&scale>0f)shell("settings put system font_scale "+scale)
            else shell("settings delete system font_scale")
        }
    }

}
