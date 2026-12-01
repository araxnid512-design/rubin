plugins { id("com.android.application") }

// Игра — папка ../.. (maestro/): index.html, js/, lib/, samples/. Перед сборкой она копируется в assets/www.
val web = rootProject.file("..")
val buildWeb by tasks.registering(Exec::class) { workingDir = web; commandLine("python3", "build.py") }
val copyWeb by tasks.registering(Copy::class) {
    dependsOn(buildWeb)
    from(web) { include("js/**", "lib/three.js", "lib/bp.js", "lib/model.js", "lib/sep.onnx", "lib/ort/*.js", "lib/ort/*.mjs", "lib/ort/*.wasm", "samples/**") }
    from(web) { include("app_index.html"); rename { "index.html" } }
    into(layout.projectDirectory.dir("src/main/assets/www"))
}
tasks.named("preBuild") { dependsOn(copyWeb) }

android {
    namespace = "ru.maestro.piano"
    compileSdk = 35
    defaultConfig { applicationId = "ru.maestro.piano"; minSdk = 24; targetSdk = 35; versionCode = 6; versionName = "3.3" }
    signingConfigs { create("project") { storeFile = rootProject.file("keystore/maestro.jks"); storePassword = "maestro"; keyAlias = "maestro"; keyPassword = "maestro" } }
    buildTypes {
        debug { signingConfig = signingConfigs.getByName("project") }
        release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName("project") }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    androidResources { noCompress += listOf("mp3", "html", "js", "mjs", "onnx", "wasm") }
}
