pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS); repositories { google(); mavenCentral() } }
rootProject.name = "LoyableNavigation3"
include(":loyable", ":core-android")
project(":loyable").projectDir = file("../loyable")
project(":core-android").projectDir = file("../../../packages/core-android")
