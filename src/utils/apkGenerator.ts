import { BOOTSTRAP_COMMAND } from '../data/packages';

export interface ApkConfig {
  appName: string;
  applicationId: string;
  versionName: string;
  versionCode: number;
  autoRunOnLaunch: boolean;
  scriptPreview: string;
  scriptBytes: Uint8Array;
}

export interface GeneratedApkFile {
  path: string;
  language: 'bash' | 'kotlin' | 'xml' | 'gradle' | 'yaml' | 'markdown';
  description: string;
  content: string;
  binaryContent?: Uint8Array;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateApkProjectFiles(config: ApkConfig): GeneratedApkFile[] {
  const pkgPath = config.applicationId.replace(/\./g, '/');
  const safeAppNameXml = escapeXml(config.appName || 'Termux Glory');
  const safeArtifactName =
    (config.appName || 'termux-glory')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'termux-glory';

  const initEnvScript = `#!/data/data/${config.applicationId}/files/usr/bin/bash
set -e

HOME_DIR="/data/data/${config.applicationId}/files/home"
MARKER="$HOME_DIR/.pc5_bootstrap_complete"

mkdir -p "$HOME_DIR"
cp -f "$1/PC5-GLORY-BOT.sh" "$HOME_DIR/PC5-GLORY-BOT.sh"
chmod 700 "$HOME_DIR/PC5-GLORY-BOT.sh"

if [ ! -f "$MARKER" ]; then
  echo "[+] Updating Termux repositories and installing toolchain..."
  ${BOOTSTRAP_COMMAND}
  touch "$MARKER"
  echo "[+] Toolchain installation complete."
fi

${config.autoRunOnLaunch ? 'exec bash "$HOME_DIR/PC5-GLORY-BOT.sh"' : 'echo "[+] Ready. Run ./PC5-GLORY-BOT.sh to start."'}
`;

  const mainActivityKt = `package ${config.applicationId}

import android.os.Bundle
import android.view.KeyEvent
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.ScrollView
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import kotlin.concurrent.thread

class MainActivity : AppCompatActivity() {

    private lateinit var terminalOutput: TextView
    private lateinit var terminalScroll: ScrollView
    private lateinit var commandInput: EditText
    private lateinit var runBotButton: Button
    private lateinit var homeDir: File
    private lateinit var assetBundleDir: File

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        terminalOutput = findViewById(R.id.terminalOutput)
        terminalScroll = findViewById(R.id.terminalScroll)
        commandInput = findViewById(R.id.commandInput)
        runBotButton = findViewById(R.id.runBotButton)

        homeDir = File(filesDir, "home").apply { mkdirs() }
        assetBundleDir = File(filesDir, "bootstrap").apply { mkdirs() }

        extractHardcodedAssets()
        appendLine("Termux environment initialized at \${homeDir.absolutePath}")
        appendLine("Embedded script: PC5-GLORY-BOT.sh")

        ${
          config.autoRunOnLaunch
            ? 'executeShell(File(assetBundleDir, "init-env.sh").absolutePath + " " + assetBundleDir.absolutePath)'
            : '// Tap Run PC5-GLORY-BOT.sh or type ./PC5-GLORY-BOT.sh below'
        }

        runBotButton.setOnClickListener {
            val botFile = File(homeDir, "PC5-GLORY-BOT.sh")
            executeShell(botFile.absolutePath)
        }

        commandInput.setOnEditorActionListener { _, actionId, event ->
            if (actionId == EditorInfo.IME_ACTION_DONE ||
                (event?.keyCode == KeyEvent.KEYCODE_ENTER && event.action == KeyEvent.ACTION_DOWN)
            ) {
                val cmd = commandInput.text.toString().trim()
                commandInput.setText("")
                if (cmd.isNotEmpty()) {
                    appendLine("$ $cmd")
                    executeShell(cmd)
                }
                true
            } else {
                false
            }
        }
    }

    private fun extractHardcodedAssets() {
        val bundledFiles = listOf("PC5-GLORY-BOT.sh", "init-env.sh")
        for (name in bundledFiles) {
            val outFile = File(assetBundleDir, name)
            assets.open("bootstrap/$name").use { input ->
                outFile.outputStream().use { output -> input.copyTo(output) }
            }
            outFile.setExecutable(true, true)
        }
        val homeScript = File(homeDir, "PC5-GLORY-BOT.sh")
        File(assetBundleDir, "PC5-GLORY-BOT.sh").copyTo(homeScript, overwrite = true)
        homeScript.setExecutable(true, true)
    }

    private fun executeShell(command: String) {
        thread(start = true) {
            try {
                val prefixBin = File(filesDir, "usr/bin")
                val env = arrayOf(
                    "HOME=\${homeDir.absolutePath}",
                    "PREFIX=\${File(filesDir, "usr").absolutePath}",
                    "PATH=\${prefixBin.absolutePath}:/system/bin:/system/xbin",
                    "TERM=xterm-256color"
                )
                val shellBin = if (File(prefixBin, "bash").exists()) {
                    File(prefixBin, "bash").absolutePath
                } else {
                    "/system/bin/sh"
                }
                val process = Runtime.getRuntime().exec(arrayOf(shellBin, "-c", command), env, homeDir)
                val reader = BufferedReader(InputStreamReader(process.inputStream))
                val errReader = BufferedReader(InputStreamReader(process.errorStream))

                var line: String?
                while (reader.readLine().also { line = it } != null) {
                    line?.let { appendLine(it) }
                }
                while (errReader.readLine().also { line = it } != null) {
                    line?.let { appendLine("[stderr] $it") }
                }
                val code = process.waitFor()
                appendLine("[exit $code]")
            } catch (ex: Exception) {
                appendLine("[error] \${ex.message}")
            }
        }
    }

    private fun appendLine(text: String) {
        runOnUiThread {
            terminalOutput.append("$text\\n")
            terminalScroll.post { terminalScroll.fullScroll(ScrollView.FOCUS_DOWN) }
        }
    }
}
`;

  const layoutXml = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:background="#0B0E11"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:paddingBottom="8dp">

        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="${safeAppNameXml}"
            android:textColor="#F1F5F9"
            android:textSize="16sp"
            android:textStyle="bold" />

        <Button
            android:id="@+id/runBotButton"
            android:layout_width="wrap_content"
            android:layout_height="40dp"
            android:backgroundTint="#10B981"
            android:text="Run PC5-GLORY-BOT.sh"
            android:textColor="#06281E"
            android:textAllCaps="false"
            android:textSize="12sp" />
    </LinearLayout>

    <ScrollView
        android:id="@+id/terminalScroll"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="#12161B"
        android:padding="10dp">

        <TextView
            android:id="@+id/terminalOutput"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:fontFamily="monospace"
            android:textColor="#E2E8F0"
            android:textSize="12sp" />
    </ScrollView>

    <EditText
        android:id="@+id/commandInput"
        android:layout_width="match_parent"
        android:layout_height="48dp"
        android:layout_marginTop="8dp"
        android:background="#181E25"
        android:fontFamily="monospace"
        android:hint="$ enter command (e.g. ./PC5-GLORY-BOT.sh)"
        android:imeOptions="actionDone"
        android:inputType="textNoSuggestions"
        android:paddingHorizontal="12dp"
        android:textColor="#F8FAFC"
        android:textColorHint="#64748B"
        android:textSize="13sp" />

</LinearLayout>
`;

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" />

    <application
        android:allowBackup="false"
        android:label="${safeAppNameXml}"
        android:supportsRtl="true"
        android:theme="@style/Theme.AppCompat.NoActionBar"
        android:extractNativeLibs="true">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
`;

  const appGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${config.applicationId}"
    compileSdk = 34

    defaultConfig {
        applicationId = "${config.applicationId}"
        minSdk = 24
        targetSdk = 28 // Required for executing binaries/scripts in app_HOME on modern Android
        versionCode = ${config.versionCode}
        versionName = "${config.versionName}"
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
`;

  const rootGradle = `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`;

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "TermuxGloryApp"
include(":app")
`;

  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`;

  const gradleWrapperProperties = `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.7-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`;

  const githubAction = `name: Build Android APK

on:
  push:
  workflow_dispatch:

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4

      - name: Embed src/file/script.sh into APK Assets
        run: |
          if [ -f "src/file/script.sh" ]; then
            mkdir -p app/src/main/assets/bootstrap
            cp -f src/file/script.sh app/src/main/assets/bootstrap/PC5-GLORY-BOT.sh
            chmod +x app/src/main/assets/bootstrap/PC5-GLORY-BOT.sh
          fi

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'

      - name: Accept Android SDK Licenses
        run: |
          if [ -n "$ANDROID_HOME" ] && [ -x "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" ]; then
            yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null 2>&1 || true
          fi

      - name: Setup Gradle 8.7
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon --stacktrace

      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${safeArtifactName}-debug-apk
          path: app/build/outputs/apk/debug/*.apk
          if-no-files-found: error
`;

  const readmeMd = `# ${config.appName} — Hardcoded Termux APK Source

This Android project embeds **PC5-GLORY-BOT.sh** and **init-env.sh** directly inside \`app/src/main/assets/bootstrap/\` so they ship inside the compiled APK.

## Embedded Toolchain
\`\`\`bash
${BOOTSTRAP_COMMAND}
\`\`\`

## Build APK on GitHub Actions (Recommended)
1. Extract the downloaded \`.zip\` file completely — make sure the hidden \`.github/workflows/build-apk.yml\` folder is included.
2. Push all extracted files to a GitHub repository on \`main\` or \`master\`:
   \`\`\`bash
   git init
   git add .
   git commit -m "Initial APK project"
   git branch -M main
   git remote add origin https://github.com/<your-user>/<your-repo>.git
   git push -u origin main
   \`\`\`
3. Open your repository's **Actions** tab on GitHub, click the **Build Android APK** workflow run, and download **${config.appName.replace(/\s+/g, '-')}-debug-apk** from **Artifacts**.
`;

  return [
    {
      path: 'app/src/main/assets/bootstrap/PC5-GLORY-BOT.sh',
      language: 'bash',
      description: `Hardcoded self-extracting script (${config.scriptBytes.length.toLocaleString()} bytes) packaged inside APK assets`,
      content: config.scriptPreview,
      binaryContent: config.scriptBytes,
    },
    {
      path: 'app/src/main/assets/bootstrap/init-env.sh',
      language: 'bash',
      description: 'First-boot Termux pkg + pip installer script packaged inside APK assets',
      content: initEnvScript,
    },
    {
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      language: 'kotlin',
      description: 'Android terminal activity that unpacks hardcoded assets and executes PC5-GLORY-BOT.sh',
      content: mainActivityKt,
    },
    {
      path: 'app/src/main/res/layout/activity_main.xml',
      language: 'xml',
      description: 'Android terminal layout with output scrollback, input prompt, and launch button',
      content: layoutXml,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      description: 'Android manifest declaring network, storage, wake lock, and foreground permissions',
      content: manifestXml,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      description: 'Module Gradle build configuration targeting Termux-compatible SDK 28 runtime execution',
      content: appGradle,
    },
    {
      path: 'build.gradle.kts',
      language: 'gradle',
      description: 'Root Gradle plugin declarations',
      content: rootGradle,
    },
    {
      path: 'settings.gradle.kts',
      language: 'gradle',
      description: 'Gradle repository and module settings',
      content: settingsGradle,
    },
    {
      path: 'gradle.properties',
      language: 'gradle',
      description: 'Required AndroidX and Gradle JVM build flags for CI compilation',
      content: gradleProperties,
    },
    {
      path: 'gradle/wrapper/gradle-wrapper.properties',
      language: 'gradle',
      description: 'Gradle 8.7 distribution wrapper properties for GitHub Actions & Android Studio',
      content: gradleWrapperProperties,
    },
    {
      path: '.github/workflows/build-apk.yml',
      language: 'yaml',
      description: 'GitHub Actions workflow to compile and upload the debug APK automatically',
      content: githubAction,
    },
    {
      path: 'README.md',
      language: 'markdown',
      description: 'Step-by-step GitHub Actions and Android Studio APK build instructions',
      content: readmeMd,
    },
  ];
}
