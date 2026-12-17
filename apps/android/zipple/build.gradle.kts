plugins { id("com.android.application"); id("org.jetbrains.kotlin.android"); id("org.jetbrains.kotlin.plugin.compose"); id("org.jetbrains.kotlin.kapt") }
val zippleFcmPilot = providers.gradleProperty("zippleFirebasePilot").orNull == "true"
val zippleFcmPatterns = mapOf(
    "ZIPPLE_FIREBASE_PROJECT" to Regex("zipple-44457"),
    "ZIPPLE_FIREBASE_SENDER" to Regex("471616469375"),
    "ZIPPLE_FIREBASE_APP_ID" to Regex("1:471616469375:android:34c85dd16432f8bba7424a"),
    "ZIPPLE_FIREBASE_API_KEY" to Regex("AIza[A-Za-z0-9_-]{20,80}")
)
val zippleFcmConfig = zippleFcmPatterns.mapValues { (name, regex) ->
    if (!zippleFcmPilot) "" else providers.environmentVariable(name).orElse("").get().also {
        require(regex.matches(it)) { "Configuration Firebase ZippLe absente ou incohérente: " + name }
    }
}
android { namespace="cm.naxa.zipple"; compileSdk=35; defaultConfig { applicationId="cm.naxa.zipple"; minSdk=26; testInstrumentationRunner="androidx.test.runner.AndroidJUnitRunner"; targetSdk=35; versionCode=1; versionName="0.1.0"; buildConfigField("boolean","ZIPPLE_FIREBASE_PILOT",zippleFcmPilot.toString()); zippleFcmConfig.forEach { (name,value) -> buildConfigField("String",name,"\"$value\"") }; buildConfigField("String","ZIPPLE_API_URL","\""+(providers.gradleProperty("ZIPPLE_API_URL").orNull ?: "")+"\""); buildConfigField("String","ZIPPLE_BUSINESS_API_URL","\""+(providers.gradleProperty("ZIPPLE_BUSINESS_API_URL").orNull ?: "")+"\""); buildConfigField("boolean","ZIPPLE_EXPERIENCE_CANDIDATE",(providers.gradleProperty("ZIPPLE_EXPERIENCE_CANDIDATE").orNull=="true").toString()) }; compileOptions { sourceCompatibility=JavaVersion.VERSION_17; targetCompatibility=JavaVersion.VERSION_17 }; kotlinOptions { jvmTarget="17" }; buildFeatures { compose=true; buildConfig=true } }
dependencies { implementation(platform("com.google.firebase:firebase-bom:35.2.0")); implementation("com.google.firebase:firebase-messaging"); implementation(platform("androidx.compose:compose-bom:2025.02.00")); implementation("androidx.activity:activity-compose:1.9.3"); implementation("androidx.compose.ui:ui"); implementation("androidx.compose.material3:material3"); implementation(project(":core-android")); implementation("com.google.zxing:core:3.5.3"); implementation("androidx.room:room-runtime:2.7.2"); implementation("androidx.room:room-ktx:2.7.2"); kapt("androidx.room:room-compiler:2.7.2") }
dependencies { testImplementation("junit:junit:4.13.2"); implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1") }

dependencies { implementation("androidx.fragment:fragment-ktx:1.8.5") }

dependencies { implementation("androidx.work:work-runtime-ktx:2.9.1") }

dependencies { androidTestImplementation(platform("androidx.compose:compose-bom:2025.02.00")); androidTestImplementation("androidx.compose.ui:ui-test-junit4"); androidTestImplementation("androidx.test.ext:junit:1.2.1"); androidTestImplementation("androidx.test:runner:1.6.2"); debugImplementation("androidx.compose.ui:ui-test-manifest") }

dependencies { implementation("com.google.mlkit:text-recognition:16.0.1"); implementation("com.google.android.gms:play-services-auth:22.0.0") }
