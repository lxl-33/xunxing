package org.xunxing.app

import android.content.Context
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.io.File
import java.net.HttpURLConnection
import java.net.Proxy
import java.net.URL
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.MessageDigest
import java.security.SecureRandom
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import org.json.JSONObject

private const val chatAlias = "xunxing-chat-v1"
private const val domainUrl = "https://xunxing.space/v1/sky"
private const val testUrl = "https://121.43.146.151/v1/sky"
private val random = SecureRandom()
private val chatErrors = setOf("daily_limit", "rate_limit", "service_limit", "busy", "clock_skew", "unauthorized")

private fun ByteArray.hex() = joinToString("") { "%02x".format(it) }
private fun ByteArray.base64() = Base64.encodeToString(this, Base64.NO_WRAP)

// A key identifies this installation. Only its public half leaves Android Keystore.
@Synchronized
private fun signingKey(): KeyPair {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    val entry = (store.getEntry(chatAlias, null) ?: store.getEntry("fieldsky-chat-v1", null))
        as? KeyStore.PrivateKeyEntry
    if (entry != null) return KeyPair(entry.certificate.publicKey, entry.privateKey)
    val spec = KeyGenParameterSpec.Builder(chatAlias, KeyProperties.PURPOSE_SIGN)
        .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
        .setDigests(KeyProperties.DIGEST_SHA256)
        .build()
    return KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore").run {
        initialize(spec)
        generateKeyPair()
    }
}

// This app-scoped pseudonym lets a reinstall keep its quota. Never send the raw ID.
@Synchronized
private fun deviceHash(context: Context): String {
    val id = Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID)
        ?.takeIf { it.matches(Regex("[a-fA-F0-9]{1,16}")) && it.any { digit -> digit != '0' } }
        ?: context.getSharedPreferences("xunxing-ai", Context.MODE_PRIVATE).run {
            getString("fallback", null) ?: context.getSharedPreferences("fieldsky-ai", Context.MODE_PRIVATE)
                .getString("fallback", null) ?: ByteArray(16).also(random::nextBytes).hex().also {
                check(edit().putString("fallback", it).commit())
            }
        }
    return MessageDigest.getInstance("SHA-256").digest("org.xunxing.app:$id".toByteArray()).hex()
}

private fun HttpURLConnection.signChat(context: Context, payload: ByteArray) {
    val key = signingKey()
    val device = deviceHash(context)
    val timestamp = (System.currentTimeMillis() / 1000).toString()
    val nonce = ByteArray(16).also(random::nextBytes).hex()
    val signature = Signature.getInstance("SHA256withECDSA").run {
        initSign(key.private)
        update("POST\n/v1/sky\n$timestamp\n$nonce\n$device\n".toByteArray())
        update(payload)
        sign()
    }
    setRequestProperty("X-Sky-Key", key.public.encoded.base64())
    setRequestProperty("X-Sky-Signature", signature.base64())
    setRequestProperty("X-Sky-Time", timestamp)
    setRequestProperty("X-Sky-Nonce", nonce)
    setRequestProperty("X-Sky-Device", device)
}

internal fun localChatStep(context: Context, body: String, debug: Boolean, debugAiIp: Boolean): JSONObject {
    val chatUrl = if (debug && debugAiIp) testUrl else domainUrl
    val payload = body.toByteArray()
    if (payload.size > 32768) return JSONObject().put("status", 413)
    // Reject retired pairings before opening a connection. Never forward their
    // bearer tokens to the current service. ./dev ai remote clears the override.
    val file = File(context.filesDir, "sky-token")
    val pairing = if (debug && file.isFile) file.readText().trim() else ""
    val url = when {
        pairing.isEmpty() || pairing.startsWith("xunxing:") -> chatUrl
        pairing.startsWith("xunxing-tunnel:") -> "http://127.0.0.1:48788/v1/sky"
        ':' !in pairing -> "http://127.0.0.1:8787/v1/sky"
        else -> return JSONObject().put("status", 401)
    }
    val connection = URL(url).openConnection(Proxy.NO_PROXY) as HttpURLConnection
    try {
        connection.instanceFollowRedirects = false
        connection.connectTimeout = if (url.startsWith("https://")) 12000 else 4000
        connection.readTimeout = 105000
        connection.requestMethod = "POST"
        connection.doOutput = true
        connection.setFixedLengthStreamingMode(payload.size)
        connection.setRequestProperty("Content-Type", "application/json")
        if (url == chatUrl) connection.signChat(context, payload)
        else connection.setRequestProperty("Authorization", "Bearer " + pairing.substringAfter(':'))
        connection.outputStream.use { it.write(payload) }
        val status = connection.responseCode
        val result = JSONObject().put("status", status)
        if (status == 200) {
            val data = connection.inputStream.bufferedReader().use { it.readText() }
            result.put("step", JSONObject(data))
        } else {
            connection.getHeaderField("Retry-After")?.toIntOrNull()?.takeIf { it > 0 }?.let {
                result.put("retryAfter", it)
            }
            val error = runCatching {
                connection.errorStream?.bufferedReader()?.use { JSONObject(it.readText()).optString("error") }
            }.getOrNull()
            if (error != null && error in chatErrors) result.put("error", error)
        }
        return result
    } finally {
        connection.disconnect()
    }
}
