plugins { id("com.android.application") }

// Игра — один HTML-файл в корне репозитория (../ludus.html). Перед сборкой он копируется в assets.
val copyGame by tasks.registering(Copy::class) {
    from(rootProject.file("../ludus.html")) { rename { "index.html" } }
    into(layout.projectDirectory.dir("src/main/assets"))
}
tasks.named("preBuild") { dependsOn(copyGame) }

android {
    namespace = "ru.peski.slava"
    compileSdk = 35
    defaultConfig {
        applicationId = "ru.peski.slava"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }
    signingConfigs {
        create("project") {
            storeFile = rootProject.file("keystore/pesok-i-slava.jks")
            storePassword = "pesokslava"; keyAlias = "pesok"; keyPassword = "pesokslava"
        }
    }
    buildTypes {
        debug { signingConfig = signingConfigs.getByName("project") }
        release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName("project") }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    androidResources { noCompress += listOf("html") }
}
