plugins { id("com.android.application") }

// Игра — один HTML-файл. Перед сборкой ../build.py собирает его из исходников, и он копируется в assets.
val web = rootProject.file("..")
val buildWeb by tasks.registering(Exec::class) { workingDir = web; commandLine("python3", "build.py") }
val copyGame by tasks.registering(Copy::class) {
    dependsOn(buildWeb)
    from(web) { include("app_index.html"); rename { "index.html" } }
    into(layout.projectDirectory.dir("src/main/assets"))
}
tasks.named("preBuild") { dependsOn(copyGame) }

android {
    namespace = "ru.fan.portret"
    compileSdk = 35
    defaultConfig { applicationId = "ru.fan.portret"; minSdk = 24; targetSdk = 35; versionCode = 10; versionName = "4.2" }
    signingConfigs { create("project") { storeFile = rootProject.file("keystore/portret.jks"); storePassword = "portret"; keyAlias = "portret"; keyPassword = "portret" } }
    buildTypes {
        debug { signingConfig = signingConfigs.getByName("project") }
        release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName("project") }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    androidResources { noCompress += listOf("html") }
}
