import java.util.Base64

plugins { id("com.android.application"); id("org.jetbrains.kotlin.android"); id("org.jetbrains.kotlin.plugin.compose"); id("org.jetbrains.kotlin.kapt") }
val isolatedNavigation3 = rootProject.name == "LoyableNavigation3"
fun configString(value:String):String = "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\""
// Firebase configuration is injected by CI; never commit the service-account JSON.
// Keep Firebase on a compatibility baseline for Kotlin 2.0.20 / Room KAPT 2.6.1.
// The configured build and all non-regression gates must pass before accepting this candidate.
val loyableFirebase = listOf("PROJECT", "SENDER", "APP_ID", "API_KEY")
    .associateWith { providers.environmentVariable("LOYABLE_FIREBASE_" + it).orElse("").get() }
val loyableFirebaseConfigured = loyableFirebase.values.any { it.isNotBlank() }
if (loyableFirebaseConfigured) {
    require(loyableFirebase.values.all { it.isNotBlank() }) { "Incomplete LOYABLE Firebase configuration" }
    require(loyableFirebase["PROJECT"] == "loyable-5a66e" &&
        loyableFirebase["SENDER"] == "389109647265" &&
        loyableFirebase["APP_ID"] == "1:389109647265:android:fb43e02c37dcf0f3042de0" &&
        loyableFirebase.getValue("API_KEY").matches(Regex("AIza[0-9A-Za-z_-]{35}"))) {
        "Invalid LOYABLE Firebase client configuration"
    }
}

// Permanent release signing is opt-in; debug CI continues to use its isolated certificate.
val loyableSigning = listOf("STORE_FILE", "STORE_PASSWORD", "KEY_ALIAS", "KEY_PASSWORD")
    .associateWith { providers.environmentVariable("LOYABLE_SIGNING_" + it).orElse("").get() }
val loyableSigningConfigured = loyableSigning.values.any { it.isNotBlank() }
if (loyableSigningConfigured) {
    require(loyableSigning.values.all { it.isNotBlank() }) { "Incomplete LOYABLE release signing configuration" }
    require(file(loyableSigning.getValue("STORE_FILE")).isFile) { "LOYABLE release keystore unavailable" }
}
// Explicit hosted build and permanently signed delivery must have the real public client config.
// Debug/isolated CI remains offline by default. No secret or endpoint fallback is committed.
val loyableHostedBuild = providers.environmentVariable("LOYABLE_HOSTED_BUILD").orElse("false").get() == "true"
if (loyableHostedBuild || loyableSigningConfigured) {
    val endpoint = providers.environmentVariable("LOYABLE_AUTH_URL").orElse("").get()
    val publicKey = providers.environmentVariable("LOYABLE_PUBLIC_KEY").orElse("").get()
    val market = providers.environmentVariable("LOYABLE_MARKETPLACE_URL").orElse("").get()
    require(endpoint == "https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth") { "LOYABLE hosted endpoint required" }
    val claims = runCatching {
        val parts = publicKey.split(".")
        require(parts.size == 3)
        val payload = String(Base64.getUrlDecoder().decode(parts[1]), Charsets.UTF_8)
        groovy.json.JsonSlurper().parseText(payload) as Map<*, *>
    }.getOrNull()
    require(claims?.get("role") == "anon" && claims?.get("ref") == "idupfjbkwjcavyisxteo") { "LOYABLE public anon key required; never use service_role" }
    require(market == "https://loyable.naxa.cm/marketplace" || (!loyableSigningConfigured && market == "https://loyable-r0g.pages.dev/marketplace")) { "LOYABLE hosted Marketplace URL must include /marketplace; permanent signing requires the canonical domain" }
}

android {
    if (loyableSigningConfigured) {
        val permanent = signingConfigs.create("loyablePermanent") {
            storeFile = file(loyableSigning.getValue("STORE_FILE"))
            storePassword = loyableSigning.getValue("STORE_PASSWORD")
            keyAlias = loyableSigning.getValue("KEY_ALIAS")
            keyPassword = loyableSigning.getValue("KEY_PASSWORD")
        }
        buildTypes.getByName("release").signingConfig = permanent
    }
    sourceSets.getByName("main").assets.srcDir("../../web/loyable/public")
    sourceSets.getByName("main").java.srcDir(if(isolatedNavigation3) "src/nav3/java" else "src/legacyNavigation/java")
    namespace="cm.naxa.loyable"; compileSdk=if(isolatedNavigation3)36 else 35; defaultConfig { if (loyableFirebaseConfigured) { resValue("string", "google_app_id", loyableFirebase.getValue("APP_ID")); resValue("string", "gcm_defaultSenderId", loyableFirebase.getValue("SENDER")); resValue("string", "project_id", loyableFirebase.getValue("PROJECT")); resValue("string", "google_api_key", loyableFirebase.getValue("API_KEY")) }; applicationId="cm.naxa.loyable"; buildConfigField("String","LOYABLE_GOOGLE_DRIVE_ANDROID_CLIENT_ID",configString("389109647265-9cajoevk8g5jqm4n7mac8bq5doq2huqd.apps.googleusercontent.com")); minSdk=26; targetSdk=35; versionCode=1; versionName="0.1.0"; testInstrumentationRunner="androidx.test.runner.AndroidJUnitRunner"; buildConfigField("String","LOYABLE_AUTH_URL",configString(System.getenv("LOYABLE_AUTH_URL") ?: "")); buildConfigField("String","LOYABLE_PUBLIC_KEY",configString(System.getenv("LOYABLE_PUBLIC_KEY") ?: "")); buildConfigField("String","LOYABLE_MARKETPLACE_URL",configString(System.getenv("LOYABLE_MARKETPLACE_URL") ?: "")) }; compileOptions { sourceCompatibility=JavaVersion.VERSION_17; targetCompatibility=JavaVersion.VERSION_17 }; kotlinOptions { jvmTarget="17" }; buildFeatures { compose=true; buildConfig=true } }
dependencies { implementation("com.google.android.gms:play-services-auth:22.0.0"); implementation("io.github.webrtc-sdk:android:150.7871.08"); implementation("androidx.media3:media3-exoplayer:1.5.1"); implementation("androidx.media3:media3-exoplayer-hls:1.5.1"); implementation("androidx.media3:media3-ui:1.5.1"); implementation(platform("com.google.firebase:firebase-bom:33.7.0")); implementation("com.google.firebase:firebase-messaging"); androidTestImplementation("androidx.test.ext:junit:1.2.1"); androidTestImplementation("androidx.test:runner:1.6.2"); androidTestImplementation("androidx.test:core:1.6.1"); androidTestImplementation(platform(if(isolatedNavigation3) "androidx.compose:compose-bom:2025.11.01" else "androidx.compose:compose-bom:2024.10.01")); androidTestImplementation("androidx.compose.ui:ui-test-junit4"); debugImplementation("androidx.compose.ui:ui-test-manifest"); implementation("com.google.zxing:core:3.5.3"); implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1"); testImplementation("junit:junit:4.13.2"); implementation(platform(if(isolatedNavigation3) "androidx.compose:compose-bom:2025.11.01" else "androidx.compose:compose-bom:2024.10.01")); implementation(if(isolatedNavigation3) "androidx.activity:activity-compose:1.12.0" else "androidx.activity:activity-compose:1.9.3"); implementation("androidx.compose.ui:ui"); implementation("androidx.compose.animation:animation"); implementation("androidx.compose.material3:material3"); implementation(project(":core-android")); val roomVersion=if(isolatedNavigation3)"2.8.5" else "2.6.1"; implementation("androidx.room:room-runtime:$roomVersion"); implementation("androidx.room:room-ktx:$roomVersion"); kapt("androidx.room:room-compiler:$roomVersion") }
// Stable CameraX baseline compatible with both SDK 35 and 36; profile-only capture.
dependencies {
    implementation("androidx.camera:camera-camera2:1.4.2")
    implementation("androidx.camera:camera-lifecycle:1.4.2")
    implementation("androidx.camera:camera-view:1.4.2")
}
if(isolatedNavigation3) dependencies {
    implementation("androidx.navigation3:navigation3-runtime:1.0.1")
    implementation("androidx.navigation3:navigation3-ui:1.0.1")
}
