package org.xunxing.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import android.util.Base64
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileNotFoundException
import java.net.Proxy
import java.net.URI
import java.net.URL
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.net.ssl.HttpsURLConnection

private const val keyAlias = "xunxing-custom-ai-v1"
private const val maxPayload = 512 * 1024
private val fileLock = Any()

private fun endpoint(url: String): URL? = runCatching {
    require(url.length in 1..2048)
    val uri = URI(url)
    require(uri.scheme.equals("https", true) && !uri.host.isNullOrEmpty())
    require(uri.rawUserInfo == null && uri.rawQuery == null && uri.rawFragment == null)
    require(!uri.rawAuthority.endsWith(':') && (uri.port == -1 || uri.port in 1..65535))
    val base = uri.toASCIIString().trimEnd('/')
    URL(if (uri.rawPath.trimEnd('/').endsWith("/chat/completions")) base else "$base/chat/completions")
}.getOrNull()

private fun encryptionKey(): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    ((store.getKey(keyAlias, null) ?: store.getKey("fieldsky-custom-ai-v1", null)) as? SecretKey)?.let { return it }
    val spec = KeyGenParameterSpec.Builder(keyAlias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .build()
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
        init(spec)
        generateKey()
    }
}

// Bind the secret to its destination. Editing metadata must never redirect an existing key.
private fun JSONObject.binding() = (getString("url") + "\n" + getString("model")).toByteArray()
private fun JSONObject.secret(): String {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, encryptionKey(), GCMParameterSpec(128, Base64.decode(getString("iv"), Base64.NO_WRAP)))
    cipher.updateAAD(binding())
    return String(cipher.doFinal(Base64.decode(getString("encrypted"), Base64.NO_WRAP)), Charsets.UTF_8)
}

internal class CustomAi(context: Context) {
    // This file is separate from the exportable TOML and the USB pairing token.
    private val file = AtomicFile(File(context.noBackupFilesDir, "custom-ai.json"))

    private fun read(): JSONObject? = synchronized(fileLock) {
        try {
            JSONObject(String(file.readFully(), Charsets.UTF_8))
        } catch (missing: FileNotFoundException) {
            // A corrupt or unreadable profile must never select the default service.
            if (file.baseFile.exists() || File(file.baseFile.path + ".bak").exists()) throw missing
            null
        }
    }

    fun status(): JSONObject = try {
        val saved = read()
        val info = JSONObject().put("enabled", saved != null)
        if (saved != null) {
            require(endpoint(saved.getString("url")) != null && saved.getString("model").isNotBlank())
            require(saved.getString("iv").isNotEmpty() && saved.getString("encrypted").isNotEmpty())
            info.put("url", saved.getString("url")).put("model", saved.getString("model"))
        } else info.put("url", "").put("model", "")
    } catch (_: Exception) {
        JSONObject().put("enabled", true).put("error", "storage")
    }

    fun save(data: String): JSONObject {
        fun invalid(field: String) = JSONObject().put("error", field)
        try {
            val input = JSONObject(data)
            if (input.opt("reset") == true) {
                synchronized(fileLock) { file.delete() }
                return if (read() == null) status() else invalid("storage")
            }
            val url = (input.opt("url") as? String)?.trim() ?: return invalid("url")
            if (endpoint(url) == null) return invalid("url")
            val model = (input.opt("model") as? String)?.trim() ?: return invalid("model")
            if (model.length !in 1..160 || model.any { it.isISOControl() }) return invalid("model")
            val supplied = (input.opt("key") as? String)?.trim() ?: return invalid("key")
            val key = supplied.ifEmpty {
                val old = read() ?: return invalid("key")
                if (old.getString("url") != url) return invalid("key")
                old.secret()
            }
            if (key.length !in 1..4096 || key.any { it !in '!'..'~' }) return invalid("key")
            val record = JSONObject().put("url", url).put("model", model)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, encryptionKey())
            cipher.updateAAD(record.binding())
            record.put("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            record.put("encrypted", Base64.encodeToString(cipher.doFinal(key.toByteArray()), Base64.NO_WRAP))
            val bytes = record.toString().toByteArray()
            synchronized(fileLock) {
                val output = file.startWrite()
                try {
                    output.write(bytes)
                    file.finishWrite(output)
                } catch (e: Exception) {
                    file.failWrite(output)
                    throw e
                }
                // Some Android versions log a failed rename without throwing.
                if (!file.readFully().contentEquals(bytes)) return invalid("storage")
            }
            return status()
        } catch (_: Exception) {
            return invalid("storage")
        }
    }

    fun request(body: String): JSONObject {
        fun failure(status: Int, error: String? = null): JSONObject =
            JSONObject().put("status", status).put("error", error)
        val saved: JSONObject
        val url: URL
        val key: String
        try {
            saved = read() ?: return failure(409, "changed")
            url = endpoint(saved.getString("url")) ?: return failure(0, "storage")
            key = saved.secret()
        } catch (_: Exception) {
            return failure(0, "storage")
        }
        if (body.length > maxPayload) return failure(413)
        val bytes = try {
            JSONObject(body).put("model", saved.getString("model")).put("stream", false).toString().toByteArray()
        } catch (_: Exception) {
            return failure(400)
        }
        if (bytes.size > maxPayload) return failure(413)
        try {
            val connection = url.openConnection(Proxy.NO_PROXY) as HttpsURLConnection
            try {
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 12000
                connection.readTimeout = 90000
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setFixedLengthStreamingMode(bytes.size)
                connection.setRequestProperty("Content-Type", "application/json")
                connection.setRequestProperty("Authorization", "Bearer $key")
                connection.outputStream.use { it.write(bytes) }
                val status = connection.responseCode
                if (status !in 200..299) return failure(status)
                val response = ByteArrayOutputStream()
                connection.inputStream.use { stream ->
                    val buffer = ByteArray(8192)
                    while (true) {
                        val count = stream.read(buffer)
                        if (count < 0) break
                        if (response.size() + count > maxPayload) return failure(413)
                        response.write(buffer, 0, count)
                    }
                }
                // Never forward arbitrary response metadata, error bodies or echoed credentials.
                val choices = JSONObject(response.toString("UTF-8")).getJSONArray("choices")
                val encoded = choices.toString()
                val quoted = JSONObject.quote(key)
                val escaped = quoted.removeSurrounding("\"")
                // Short placeholders can occur inside ordinary words and JSON field names.
                if (quoted in encoded || "Bearer $escaped" in encoded || (key.length >= 8 && escaped in encoded))
                    return failure(502, "invalid_response")
                return JSONObject().put("status", 200).put("reply", JSONObject().put("choices", choices))
            } finally {
                connection.disconnect()
            }
        } catch (_: org.json.JSONException) {
            return failure(502, "invalid_response")
        } catch (_: Exception) {
            return failure(0, "network")
        }
    }
}
