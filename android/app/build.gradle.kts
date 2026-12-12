plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.termux.glory"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.termux.glory"
        minSdk = 24
        targetSdk = 28 // Required for executing binaries/scripts in app_HOME on modern Android
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    androidResources {
        noCompress += listOf("sh", "gz", "zip")
    }

    lint {
        abortOnError = false
        checkReleaseBuilds = false
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
}

tasks.matching { it.name == "preBuild" }.configureEach {
    doFirst {
        val customScript = rootProject.file("../src/file/script.sh")
        val altScript = rootProject.file("src/file/script.sh")
        val sourceFile = when {
            customScript.exists() -> customScript
            altScript.exists() -> altScript
            else -> null
        }
        if (sourceFile != null) {
            val dest = file("src/main/assets/bootstrap/PC5-GLORY-BOT.sh")
            dest.parentFile.mkdirs()
            sourceFile.copyTo(dest, overwrite = true)
            dest.setExecutable(true, true)
        }
    }
}

