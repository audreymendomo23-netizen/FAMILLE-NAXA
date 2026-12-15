import java.util.Base64 as PublicKeyBase64
plugins { id("com.android.application"); id("org.jetbrains.kotlin.android"); id("org.jetbrains.kotlin.plugin.compose"); id("com.google.devtools.ksp") version "2.0.20-1.0.25" }
val isolatedNavigation3=rootProject.name=="GrilladNavigation3"
val grilladLocalRecipe=providers.environmentVariable("GRILLAD_LOCAL_RECIPE").orElse("").get()=="1"
if(grilladLocalRecipe) require(System.getenv("GITHUB_ACTIONS")=="true" && System.getenv("GITHUB_REPOSITORY")=="audreymendomo23-netizen/FAMILLE-NAXA" && System.getenv("GITHUB_REF")=="refs/heads/work/grillad-foundation-20261127" && System.getenv("GRILLAD_CI_LOCAL")=="1")
val grilladUrl=providers.environmentVariable("GRILLAD_API_URL").orElse("").get()
val grilladKey=providers.environmentVariable("GRILLAD_PUBLIC_KEY").orElse("").get()
val grilladFirstUse=providers.environmentVariable("GRILLAD_FIRST_USE").orElse("").get()=="true"
val grilladReadableLogin=providers.environmentVariable("GRILLAD_READABLE_LOGIN").orElse("").get()=="true"
val grilladDistribution=providers.environmentVariable("GRILLAD_DISTRIBUTION").orElse("").get()=="1"
if(grilladDistribution) require(!grilladLocalRecipe && grilladUrl.isNotBlank() && grilladKey.isNotBlank()) {"GRILLAD_DISTRIBUTION_REQUIRES_CONNECTED_CLIENT"}
require(grilladUrl.isEmpty()||Regex("https://[a-z0-9-]+\\.supabase\\.co/functions/v1/grillad").matches(grilladUrl))
require(grilladKey.isEmpty()||Regex("sb_publishable_[A-Za-z0-9_-]+").matches(grilladKey)||runCatching{val claims=String(PublicKeyBase64.getUrlDecoder().decode(grilladKey.split(".")[1]));Regex("\\\"role\\\"\\s*:\\s*\\\"anon\\\"").containsMatchIn(claims)&&Regex("[A-Za-z0-9_.-]+").matches(grilladKey)}.getOrDefault(false))
val fcmProject=providers.environmentVariable("GRILLAD_FIREBASE_PROJECT").orElse("").get()
val fcmSender=providers.environmentVariable("GRILLAD_FIREBASE_SENDER").orElse("").get()
val fcmApp=providers.environmentVariable("GRILLAD_FIREBASE_APP_ID").orElse("").get()
val fcmKey=providers.environmentVariable("GRILLAD_FIREBASE_API_KEY").orElse("").get()
require(listOf(fcmProject,fcmSender,fcmApp,fcmKey).all{it.isEmpty()}||(Regex("[a-z][a-z0-9-]{4,28}[a-z0-9]").matches(fcmProject)&&fcmProject!="naxatechnologie"&&Regex("[0-9]+").matches(fcmSender)&&Regex("1:"+fcmSender+":android:[a-zA-Z0-9]+").matches(fcmApp)&&Regex("AIza[A-Za-z0-9_-]{20,}").matches(fcmKey)))
android { sourceSets.getByName("main").java.srcDir(if(isolatedNavigation3) "src/nav3/java" else "src/legacyNavigation/java"); namespace="cm.naxa.grillad"; compileSdk=if(isolatedNavigation3)36 else 35; defaultConfig { testInstrumentationRunner="androidx.test.runner.AndroidJUnitRunner"; buildConfigField("boolean","GRILLAD_LOCAL_RECIPE","false"); buildConfigField("boolean","GRILLAD_FIRST_USE",grilladFirstUse.toString()); buildConfigField("boolean","GRILLAD_READABLE_LOGIN",grilladReadableLogin.toString()); applicationId="cm.naxa.grillad"; minSdk=26; targetSdk=35; versionCode=1; versionName="0.1.0"; buildConfigField("String","GRILLAD_FIREBASE_PROJECT","\""+fcmProject+"\""); buildConfigField("String","GRILLAD_FIREBASE_SENDER","\""+fcmSender+"\""); buildConfigField("String","GRILLAD_FIREBASE_APP_ID","\""+fcmApp+"\""); buildConfigField("String","GRILLAD_FIREBASE_API_KEY","\""+fcmKey+"\""); buildConfigField("String","GRILLAD_API_URL","\""+grilladUrl+"\""); buildConfigField("String","GRILLAD_PUBLIC_KEY","\""+grilladKey+"\"") }; buildTypes { getByName("debug") { if(grilladLocalRecipe){buildConfigField("boolean","GRILLAD_LOCAL_RECIPE","true");buildConfigField("String","GRILLAD_API_URL","\"http://127.0.0.1:4182/functions/v1/grillad\"")} } }; compileOptions { sourceCompatibility=JavaVersion.VERSION_17; targetCompatibility=JavaVersion.VERSION_17 }; kotlinOptions { jvmTarget="17" }; buildFeatures { compose=true; buildConfig=true } }
dependencies { implementation("com.google.zxing:core:3.5.3"); implementation("io.github.webrtc-sdk:android:125.6422.07"); implementation(platform("com.google.firebase:firebase-bom:35.2.0")); implementation("com.google.firebase:firebase-messaging"); implementation(platform(if(isolatedNavigation3) "androidx.compose:compose-bom:2026.04.01" else "androidx.compose:compose-bom:2024.10.01")); implementation(if(isolatedNavigation3) "androidx.activity:activity-compose:1.12.0" else "androidx.activity:activity-compose:1.9.3"); implementation("androidx.fragment:fragment-ktx:1.8.5"); implementation("androidx.compose.ui:ui"); implementation("androidx.compose.animation:animation"); implementation("androidx.compose.material3:material3"); implementation(project(":core-android")); implementation("androidx.room:room-runtime:2.8.5"); implementation("androidx.room:room-ktx:2.8.5"); ksp("androidx.room:room-compiler:2.8.5"); testImplementation("junit:junit:4.13.2"); androidTestImplementation("androidx.test.ext:junit:1.2.1"); androidTestImplementation("androidx.test:runner:1.6.2"); androidTestImplementation(platform(if(isolatedNavigation3) "androidx.compose:compose-bom:2026.04.01" else "androidx.compose:compose-bom:2024.10.01")); androidTestImplementation("androidx.compose.ui:ui-test-junit4") }
// Commercial signing is isolated from debug and requires an exact qualified CI revision.
val commercialRelease=providers.environmentVariable("GRILLAD_COMMERCIAL_RELEASE").orElse("").get()=="1"
if(commercialRelease){
 require(System.getenv("GITHUB_ACTIONS")=="true"&&System.getenv("GITHUB_REPOSITORY")=="audreymendomo23-netizen/FAMILLE-NAXA"&&System.getenv("GITHUB_REF")=="refs/heads/work/grillad-foundation-20261127"){"GRILLAD_RELEASE_CI_ONLY"}
 val sha=providers.exec{commandLine("git","rev-parse","HEAD")}.standardOutput.asText.get().trim()
 require(Regex("[a-f0-9]{40}").matches(sha)&&System.getenv("GRILLAD_QUALIFIED_SHA")==sha){"GRILLAD_RELEASE_SHA_NOT_QUALIFIED"}
 require(grilladDistribution&&!grilladLocalRecipe&&grilladUrl.isNotBlank()&&grilladKey.isNotBlank()&&listOf(fcmProject,fcmSender,fcmApp,fcmKey).all{it.isNotBlank()}){"GRILLAD_RELEASE_CONNECTED_CONFIG_REQUIRED"}
 val code=System.getenv("GRILLAD_RELEASE_VERSION_CODE")?.toIntOrNull()
 val version=System.getenv("GRILLAD_RELEASE_VERSION_NAME").orEmpty()
 require(code!=null&&code>1&&Regex("[0-9]+[.][0-9]+[.][0-9]+").matches(version)){"GRILLAD_RELEASE_VERSION_REQUIRED"}
 val store=System.getenv("GRILLAD_SIGNING_STORE_FILE").orEmpty()
 val storePasswordValue=System.getenv("GRILLAD_SIGNING_STORE_PASSWORD").orEmpty()
 val alias=System.getenv("GRILLAD_SIGNING_KEY_ALIAS").orEmpty()
 val keyPasswordValue=System.getenv("GRILLAD_SIGNING_KEY_PASSWORD").orEmpty()
 require(store.isNotBlank()&&file(store).isFile&&listOf(storePasswordValue,alias,keyPasswordValue).all{it.isNotBlank()}){"GRILLAD_RELEASE_SIGNING_REQUIRED"}
 android {
  defaultConfig{versionCode=code;versionName=version}
  val commercial=signingConfigs.create("grilladCommercial"){
   storeFile=file(store);storePassword=storePasswordValue;keyAlias=alias;keyPassword=keyPasswordValue
  }
  buildTypes.getByName("release"){isDebuggable=false;signingConfig=commercial}
 }
}
// Local or unsigned release builds are still forbidden.
tasks.matching { it.name == "assembleRelease" || it.name == "bundleRelease" || it.name == "packageRelease" || it.name == "packageReleaseBundle" }.configureEach {
 doFirst { check(commercialRelease){"GRILLAD_RELEASE_NOT_QUALIFIED"} }
}

if(isolatedNavigation3) dependencies {
 // R02: stable runtime patch, isolated from legacy and other apps; keep SDK and Nav3 unchanged.
 implementation("androidx.compose.runtime:runtime:1.11.4")
 androidTestImplementation("androidx.compose.runtime:runtime:1.11.4")
 implementation("androidx.navigation3:navigation3-runtime:1.2.2")
 implementation("androidx.navigation3:navigation3-ui:1.2.2")
}
