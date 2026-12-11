plugins { id("com.android.application"); id("org.jetbrains.kotlin.android"); id("org.jetbrains.kotlin.plugin.compose"); id("org.jetbrains.kotlin.kapt") }
android { namespace="cm.naxa.campus237"; compileSdk=35; defaultConfig { applicationId="cm.naxa.campus237"; minSdk=26; targetSdk=35; versionCode=1; versionName="0.1.0"; testInstrumentationRunner="androidx.test.runner.AndroidJUnitRunner" }; compileOptions { sourceCompatibility=JavaVersion.VERSION_17; targetCompatibility=JavaVersion.VERSION_17 }; kotlinOptions { jvmTarget="17" }; buildFeatures { compose=true } }
dependencies { implementation(platform("androidx.compose:compose-bom:2024.10.01")); implementation("androidx.activity:activity-compose:1.9.3"); implementation("androidx.compose.ui:ui"); implementation("androidx.compose.material3:material3"); implementation(project(":core-android")); implementation("androidx.room:room-runtime:2.6.1"); implementation("androidx.room:room-ktx:2.6.1"); kapt("androidx.room:room-compiler:2.6.1") }
// Shared BOOTIK-derived metadata outbox; source compiled only into the two active apps.
android.sourceSets.getByName("main").java.srcDir(rootProject.file("packages/duo-android/src/main/java"))
android.sourceSets.getByName("test").java.srcDir(rootProject.file("packages/duo-android/src/test/java"))
dependencies { testImplementation("junit:junit:4.13.2") }

android.sourceSets.getByName("androidTest").java.srcDir(rootProject.file("packages/duo-android/src/androidTest/java"))
dependencies { androidTestImplementation("androidx.test.ext:junit:1.2.1"); androidTestImplementation("androidx.test:runner:1.6.2") }

// Interactive UI qualification on the existing disposable Android emulator.
dependencies { androidTestImplementation(platform("androidx.compose:compose-bom:2024.10.01")); androidTestImplementation("androidx.compose.ui:ui-test-junit4"); debugImplementation("androidx.compose.ui:ui-test-manifest") }
