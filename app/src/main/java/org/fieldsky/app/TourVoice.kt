package org.fieldsky.app

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener

/** All requests and engine callbacks are serialized on the activity's main thread. */
internal class TourVoice(private val context: Context, private val reply: (Int, Boolean) -> Unit) :
    UtteranceProgressListener() {
    private data class Reading(val id: Int, val text: String, val zh: Boolean)
    private val main = Handler(Looper.getMainLooper())
    private var engine: TextToSpeech? = null
    private var ready = false
    private var current: Reading? = null

    fun speak(id: Int, text: String, zh: Boolean) {
        stop()
        current = Reading(id, text, zh)
        if (ready) return read()
        if (engine != null) return
        try {
            // A missing engine can report failure before the constructor returns.
            engine = TextToSpeech(context.applicationContext) { status ->
                main.post {
                    val tts = engine ?: return@post
                    if (status == TextToSpeech.SUCCESS) {
                        tts.setOnUtteranceProgressListener(this)
                        ready = true
                        read()
                    } else {
                        finish(false)
                        shutdown()
                    }
                }
            }
        } catch (_: RuntimeException) { finish(false) }
    }

    private fun read() {
        val item = current ?: return
        val tts = engine ?: return
        try {
            // Selecting a voice flagged as not installed can trigger a download.
            val voice = tts.voices.orEmpty().filter {
                !it.isNetworkConnectionRequired && TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features &&
                    (if (item.zh) it.locale.language in listOf("zh", "cmn") else it.locale.language == "en")
            }.maxByOrNull { if (it.locale.country == (if (item.zh) "CN" else "US")) 1 else 0 }
            if (voice != null && tts.setVoice(voice) == TextToSpeech.SUCCESS &&
                tts.speak(item.text, TextToSpeech.QUEUE_FLUSH, null, item.id.toString()) == TextToSpeech.SUCCESS) return
        } catch (_: RuntimeException) { /* The configured voice service may have gone away. */ }
        finish(false)
    }

    private fun finish(ok: Boolean) {
        val item = current ?: return
        current = null
        reply(item.id, ok)
    }

    private fun ended(id: String?, ok: Boolean) {
        main.post { if (id == current?.id?.toString()) finish(ok) }
    }
    override fun onStart(utteranceId: String?) {}
    override fun onDone(utteranceId: String?) = ended(utteranceId, true)
    override fun onStop(utteranceId: String?, interrupted: Boolean) = ended(utteranceId, true)
    @Deprecated("Required by UtteranceProgressListener")
    override fun onError(utteranceId: String?) = ended(utteranceId, false)

    fun stop() {
        if (current == null) return
        if (ready) engine?.stop()
        finish(true)
    }

    fun shutdown() {
        current = null
        ready = false
        engine?.shutdown()
        engine = null
    }
}
