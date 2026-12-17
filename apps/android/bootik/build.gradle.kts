import java.net.URI

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.kapt")
}

val bootikFcmPilot = providers.gradleProperty("bootikFirebasePilot").orNull == "true"
val bootikFcmOrders = providers.gradleProperty("bootikFirebaseOrders").orNull == "true"
val bootikPushUrl = if (bootikFcmOrders) providers.environmentVariable("BOOTIK_PUSH_URL").orElse("").get() else ""
require(!bootikFcmOrders || Regex("https://[a-z0-9]+[.]supabase[.]co/functions/v1/bootik-order-push").matches(bootikPushUrl)) {
    "BOOTIK_PUSH_URL absent ou invalide"
}
val bootikFcmPatterns = mapOf(
    "BOOTIK_FIREBASE_PROJECT" to Regex("bootik-819ae"),
    "BOOTIK_FIREBASE_SENDER" to Regex("446470673837"),
    "BOOTIK_FIREBASE_APP_ID" to Regex("1:446470673837:android:cab909507baf9a054cbd24"),
    "BOOTIK_FIREBASE_API_KEY" to Regex("AIza[A-Za-z0-9_-]{20,80}")
)
val bootikFcmConfig = bootikFcmPatterns.mapValues { (name, expected) ->
    if (!bootikFcmPilot && !bootikFcmOrders) "" else {
        val value = providers.environmentVariable(name).orElse("").get()
        require(expected.matches(value)) { "Configuration Firebase BootiK absente ou incohérente : " + name }
        value
    }
}

android {
    namespace = "cm.naxa.bootik"
    compileSdk = 35

    defaultConfig {
        applicationId = "cm.naxa.bootik"
        minSdk = 26
        targetSdk = 35
        val apiUrl = providers.gradleProperty("bootikApiUrl").orElse("https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/bootik-gateway").get()
        require(apiUrl.isEmpty() || (apiUrl.startsWith("https://") && apiUrl.none { it == '\"' || it == '\\' || it.isWhitespace() }))
        buildConfigField("String", "BOOTIK_API_URL", "\"$apiUrl\"")
        buildConfigField("boolean", "BOOTIK_B2B_DOCUMENT_PREVIEW", (providers.gradleProperty("bootikB2bDocumentPreview").orNull == "true").toString())
        buildConfigField("boolean", "BOOTIK_FIREBASE_PILOT", bootikFcmPilot.toString())
        buildConfigField("boolean", "BOOTIK_FIREBASE_ORDERS", bootikFcmOrders.toString())
        buildConfigField("String", "BOOTIK_PUSH_URL", "\"$bootikPushUrl\"")
        require(!bootikFcmOrders || URI(apiUrl).host == URI(bootikPushUrl).host) {
            "Le push doit utiliser le même projet Supabase que le serveur BOOTIK"
        }
        bootikFcmConfig.forEach { (name, value) -> buildConfigField("String", name, "\"$value\"") }
        versionCode = 1
        versionName = "0.1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions { jvmTarget = "17" }
    buildFeatures { compose = true; buildConfig = true }
}

dependencies {
    implementation(platform("com.google.firebase:firebase-bom:35.2.0"))
    implementation("com.google.firebase:firebase-messaging")
    implementation(platform("androidx.compose:compose-bom:2024.10.01"))
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.ui:ui")
    implementation("com.google.zxing:core:3.5.3")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation(project(":core-android"))
    implementation("androidx.work:work-runtime-ktx:2.9.1")
    implementation("androidx.room:room-runtime:2.7.2")
    implementation("androidx.room:room-ktx:2.7.2")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    kapt("androidx.room:room-compiler:2.7.2")

    testImplementation("junit:junit:4.13.2")
    androidTestImplementation(platform("androidx.compose:compose-bom:2024.10.01"))
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}
