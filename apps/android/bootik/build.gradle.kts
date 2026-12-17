plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.kapt")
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
    implementation(platform("androidx.compose:compose-bom:2025.02.00"))
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.ui:ui")
    implementation("com.google.zxing:core:3.5.3")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation(project(":core-android"))
    implementation("androidx.work:work-runtime-ktx:2.9.1")
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    kapt("androidx.room:room-compiler:2.6.1")

    testImplementation("junit:junit:4.13.2")
    androidTestImplementation(platform("androidx.compose:compose-bom:2025.02.00"))
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.uiautomator:uiautomator:2.3.0")
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}
