pluginManagement {
 repositories { google(); mavenCentral(); gradlePluginPortal() }
 resolutionStrategy.eachPlugin { if(requested.id.id=="com.google.devtools.ksp") useVersion("2.2.21-2.0.4") }
}
dependencyResolutionManagement { repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS); repositories { google(); mavenCentral() } }
rootProject.name="GrilladNavigation3"
include(":grillad",":core-android")
project(":grillad").projectDir=file("../grillad")
project(":core-android").projectDir=file("../../../packages/core-android")
