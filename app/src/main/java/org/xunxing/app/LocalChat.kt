package org.xunxing.app

import java.io.File
import java.net.HttpURLConnection
import java.net.Proxy
import java.net.URL
import org.json.JSONObject

// Only a debug build can use the loopback exception and receive the app-private token.
internal fun localChatStep(directory: File, body: String): JSONObject {
    val file = File(directory, "sky-token")
    if (!file.exists()) return JSONObject().put("status", 401)
    // Bind the destination to the paired token. Never send it to a URL from WebView.
    val pairing = file.readText().trim()
    val token = pairing.substringAfter(':')
    val url = when {
        pairing.startsWith("xunxing:") -> "https://xunxing.space/v1/sky"
        pairing.startsWith("remote:") -> "https://i-love-ai-api.top/v1/sky"
        pairing.startsWith("xunxing-tunnel:") -> "http://127.0.0.1:48788/v1/sky"
        pairing.startsWith("tunnel:") -> "http://127.0.0.1:48787/v1/sky"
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
        connection.setRequestProperty("Content-Type", "application/json")
        connection.setRequestProperty("Authorization", "Bearer " + token)
        connection.outputStream.use { it.write(body.toByteArray()) }
        val result = JSONObject().put("status", connection.responseCode)
        if (connection.responseCode == 200) {
            val data = connection.inputStream.bufferedReader().use { it.readText() }
            result.put("step", JSONObject(data))
        }
        return result
    } finally {
        connection.disconnect()
    }
}
