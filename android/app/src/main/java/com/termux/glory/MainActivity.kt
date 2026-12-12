package com.termux.glory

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
        appendLine("Termux environment initialized at ${homeDir.absolutePath}")
        appendLine("Embedded script: PC5-GLORY-BOT.sh")

        executeShell(File(assetBundleDir, "init-env.sh").absolutePath + " " + assetBundleDir.absolutePath)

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
                    "HOME=${homeDir.absolutePath}",
                    "PREFIX=${File(filesDir, "usr").absolutePath}",
                    "PATH=${prefixBin.absolutePath}:/system/bin:/system/xbin",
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
                appendLine("[error] ${ex.message}")
            }
        }
    }

    private fun appendLine(text: String) {
        runOnUiThread {
            terminalOutput.append("$text\n")
            terminalScroll.post { terminalScroll.fullScroll(ScrollView.FOCUS_DOWN) }
        }
    }
}
