package cm.naxa.loyable

import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith

/** Synthetic-only visual contract: not a replacement for full dashboard or physical-camera acceptance. */
@RunWith(AndroidJUnit4::class)
class LivingDesignAcceptanceTest {
 @get:Rule val rule=createAndroidComposeRule<ComponentActivity>()

 private fun evidence(name:String){
  rule.waitForIdle()
  val output=InstrumentationRegistry.getArguments().getString("additionalTestOutputDir")
  val dir=if(!output.isNullOrBlank())java.io.File(output) else requireNotNull(rule.activity.getExternalFilesDir("living-b2-evidence"))
  assertTrue(dir.isDirectory||dir.mkdirs())
  // Compose pixel capture is synchronized to the tested root. Fail rather than publish a blank screenshot.
  val png=rule.onRoot().captureToImage().asAndroidBitmap()
  try{
   assertTrue("Component capture must have positive dimensions",png.width>0&&png.height>0)
   val colors=mutableSetOf<Int>()
   for(y in 0 until png.height step 4)for(x in 0 until png.width step 4)colors.add(png.getPixel(x,y))
   assertTrue("Component proof is blank: "+name,colors.size>4)
   java.io.File(dir,name).outputStream().use{assertTrue(png.compress(android.graphics.Bitmap.CompressFormat.PNG,100,it))}
  }finally{png.recycle()}
 }
 @Test fun designStatesAndAccessibility(){
  var chosen=0
  rule.setContent{MaterialTheme{
   Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(8.dp)){
    LivingSectionTitle("Synthetic heading")
    LivingMetricGroup(listOf(LivingMetric("Unknown",null,progress=.5f),LivingMetric("Zero","0",progress=0f),LivingMetric("Confirmed","42",progress=.42f)),"—")
    LivingChoice("Unavailable choice",false,false,{chosen++},Modifier.testTag("b2-disabled-choice"))
    LivingChoice("Available choice",true,true,{chosen++},Modifier.testTag("b2-enabled-choice"))
    LivingStatePanel(LivingPanelState.ERROR,"Synthetic error","No operation confirmed",actionLabel="Retry disabled",onAction={chosen++},actionEnabled=false)
   }
  }}
  rule.onNodeWithText("Synthetic heading").assert(SemanticsMatcher.keyIsDefined(SemanticsProperties.Heading))
  rule.onNodeWithText("—",substring=false).assertExists()
  rule.onNodeWithText("0",substring=false).assertExists()
  rule.onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo,ProgressBarRangeInfo(.42f,0f..1f))).assertCountEquals(1)
  rule.onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo,ProgressBarRangeInfo(.5f,0f..1f))).assertCountEquals(0)
  rule.onNodeWithTag("b2-disabled-choice").assertIsNotEnabled()
  rule.onNodeWithTag("b2-enabled-choice").performScrollTo().assertIsSelected().assertIsEnabled().performClick()
  rule.onNodeWithText("Retry disabled").performScrollTo().assertIsNotEnabled()
  rule.runOnIdle{assertEquals(1,chosen)}
  evidence("b2-p1-states.png")
 }
 @Test fun businessReadoutsLargeFontRtl(){
  val lines=listOf("Loyers encaissés : 125000 FCFA","Cautions détenues : 50000 FCFA","Solde actuel : 0 FCFA")
  rule.setContent{
   val base=LocalDensity.current
   CompositionLocalProvider(LocalDensity provides Density(base.density,2f),LocalLayoutDirection provides LayoutDirection.Rtl){
    MaterialTheme(colorScheme=darkColorScheme()){
     Surface(Modifier.fillMaxSize()){
      Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(8.dp)){
       LivingSectionTitle("Synthèse")
       LivingReadoutGroup(lines,Modifier.testTag("b2-readouts"))
      }
     }
    }
   }
  }
  val bounds=lines.map{line->rule.onNodeWithText(line,substring=false).assertExists().fetchSemanticsNode().boundsInRoot}
  for(i in 1 until bounds.size)assertTrue("Large-font records must not overlap vertically",bounds[i].top>=bounds[i-1].bottom-1f)
  lines.forEach{rule.onNodeWithText(it,substring=false).performScrollTo().assertIsDisplayed()}
  rule.onNodeWithText(lines.first(),substring=false).performScrollTo()
  evidence("b2-p2-rtl-large-font.png")
 }
 @Test fun detailRevealSingleActionAndReturn(){
  var opened by mutableStateOf(false)
  var actions=0
  rule.setContent{MaterialTheme{
   Column(Modifier.fillMaxWidth().padding(12.dp)){
    if(!opened)Button(onClick={opened=true}){Text("Open synthetic detail")}
    else LivingDetailReveal{
     Column{
      Text("Synthetic detail")
      Button(onClick={actions++}){Text("Detail action")}
      TextButton(onClick={opened=false}){Text("Return to list")}
     }
    }
   }
  }}
  rule.onNodeWithText("Open synthetic detail").performClick()
  rule.onAllNodesWithText("Detail action").assertCountEquals(1)
  rule.onNodeWithText("Detail action").assertIsDisplayed().performClick()
  rule.runOnIdle{assertEquals(1,actions)}
  evidence("b2-p3-detail.png")
  rule.onNodeWithText("Return to list").performClick()
  rule.onNodeWithText("Synthetic detail",substring=false).assertDoesNotExist()
  rule.onNodeWithText("Open synthetic detail").assertIsDisplayed()
 }
}
