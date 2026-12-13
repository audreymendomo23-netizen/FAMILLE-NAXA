package cm.naxa.grillad

import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp

/** Shared photo between compact and expanded states, without duplicating authentication forms. */
@OptIn(ExperimentalSharedTransitionApi::class)
@Composable internal fun GrilladAuthPhoto(description:String,tr:(String)->String={it}){
 var expanded by remember{mutableStateOf(false)}
 val motion=grilladDecorativeMotion()
 val configuration=androidx.compose.ui.platform.LocalConfiguration.current
 val fontScale=androidx.compose.ui.platform.LocalDensity.current.fontScale
 val compactHeight=grilladAccessPhotoHeight(configuration.screenHeightDp,fontScale,configuration.screenWidthDp>configuration.screenHeightDp).dp
 val expandedHeight=grilladEditorialHeroHeight(detail=true)
 val compactLayout=fontScale>1.3f||configuration.screenHeightDp<600
 androidx.activity.compose.BackHandler(enabled=expanded){expanded=false}
 // Reduced motion and low-RAM devices need no transition tree or steam canvas.
 // Keep exactly the same semantics, dimensions and expand/collapse behavior.
 if(!motion){
  val detail=expanded
  Box(Modifier.fillMaxWidth().height(if(detail)maxOf(compactHeight,expandedHeight)else compactHeight).clip(MaterialTheme.shapes.medium)){
   Image(painterResource(R.drawable.grillad_auth_braise),description,
    Modifier.matchParentSize().clickable(onClickLabel=tr(if(detail)"Fermer la photo"else"Agrandir la photo")){expanded=!detail}
     .testTag(if(detail)"grillad.auth.photo.expanded"else"grillad.auth.photo.compact"),
    contentScale=if(detail||compactLayout)ContentScale.Fit else ContentScale.Crop)
  }
  return
 }
 SharedTransitionLayout(Modifier.fillMaxWidth()){
  AnimatedContent(targetState=expanded,transitionSpec={
   if(motion)fadeIn(tween(180)) togetherWith fadeOut(tween(120))
   else EnterTransition.None togetherWith ExitTransition.None
  },label="grillad-auth-photo"){detail->
   Box(Modifier.fillMaxWidth().height(if(detail)maxOf(compactHeight,expandedHeight)else compactHeight).clip(MaterialTheme.shapes.medium)){
    val photoModifier=Modifier.matchParentSize().then(if(motion)Modifier.sharedElement(rememberSharedContentState("grillad-braise"),animatedVisibilityScope=this@AnimatedContent)else Modifier)
    Image(painterResource(R.drawable.grillad_auth_braise),description,photoModifier.clickable(onClickLabel=tr(if(detail)"Fermer la photo"else"Agrandir la photo")){expanded=!detail}.testTag(if(detail)"grillad.auth.photo.expanded"else"grillad.auth.photo.compact"),contentScale=if(detail||compactLayout)ContentScale.Fit else ContentScale.Crop)
    // Steam uses the original photograph geometry; omit on compact adaptive crops.
    if(motion&&!detail&&!compactLayout&&configuration.screenWidthDp<configuration.screenHeightDp)GrilladAuthSteam(Modifier.matchParentSize())
   }
  }
 }
}
