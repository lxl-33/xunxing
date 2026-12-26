package org.xunxing.app

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.hardware.*
import android.location.*
import android.os.*
import android.view.Surface
import android.webkit.*
import org.json.JSONObject
import kotlin.math.*

class MainActivity : Activity(), SensorEventListener, LocationListener {
    private lateinit var web: WebView
    private val sensors by lazy { getSystemService(SENSOR_SERVICE) as SensorManager }
    private val locations by lazy { getSystemService(LOCATION_SERVICE) as LocationManager }
    private val timer = Handler(Looper.getMainLooper())
    private val timeout = Runnable { stopGps(); message("gpsTimeout") }
    private lateinit var nativeSettings: JSONObject
    private val configFile by lazy { java.io.File(filesDir, "xunxing.config.toml") }
    private val stateFile by lazy { android.util.AtomicFile(java.io.File(filesDir, "xunxing.state.toml")) }
    private var tracking = false
    private var foreground = false
    private var gpsPending = false
    private var declination = 0.0
    private var lastSample = 0L
    private val matrix = FloatArray(9)
    private val rotation = FloatArray(9)
    private val origin = "https://appassets.androidplatform.net/"

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        // Keep the existing installation's settings, including AtomicFile recovery files.
        for (suffix in listOf("config.toml", "state.toml")) {
            val target = java.io.File(filesDir, "xunxing.$suffix")
            val previous = android.util.AtomicFile(java.io.File(filesDir, "fieldsky.$suffix"))
            if (!target.exists() && !java.io.File("$target.bak").exists() &&
                (previous.baseFile.exists() || java.io.File("${previous.baseFile}.bak").exists())) {
                val temp = java.io.File(filesDir, "migrate-$suffix")
                temp.writeBytes(previous.readFully())
                android.system.Os.rename(temp.path, target.path)
            }
        }
        // Upgrade installations still using unedited earlier TOML defaults.
        val oldDefaults = configFile.exists() && java.security.MessageDigest.getInstance("SHA-256")
            .digest(configFile.readBytes()).joinToString("") { "%02x".format(it) } in setOf(
            "b1fd54ca489aa0ee31ae007922b1e3a133bf11d550ff49e9b4381ca914073aad",
            "adf7ad8e7416a776efec89fabb99f750e877aad8c7f39ba94671435d1545ba59",
            "5541c74476087edeefe9684d002f5ac5a492118c0dba83e2b58e101c2d406da6",
            "bad3be90577f1a5fd886128b83fa1a4fe35f1e385496468e89f4e7867d19c0a7",
            "440c66b5ea9620ed7a3db34f7d4d979de4296fda84d181e78bdbd5fe19e5b9e9",
            "5d2d2f5df1ccd1f68a534fbd37d7c9a8c32d8a74766818d9604099fa5721827b"
        )
        if (!configFile.exists() || oldDefaults) {
            val updated = java.io.File(filesDir, "default-config.tmp")
            val defaults = assets.open(configFile.name).bufferedReader().use { it.readText() }
            // Route an existing installation through the one-time legacy state import.
            updated.writeText(if (oldDefaults) defaults.replaceFirst("version = 2", "version = 1") else defaults)
            android.system.Os.rename(updated.path, configFile.path)
        }
        web = WebView(this)
        web.setBackgroundColor(android.graphics.Color.BLACK)
        web.settings.apply {
            javaScriptEnabled = true
            mediaPlaybackRequiresUserGesture = false
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
            override fun onPageFinished(view: WebView, url: String) {
                // The first insets callback can arrive before the document exists.
                if (Build.VERSION.SDK_INT >= 35) view.requestApplyInsets()
            }
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val uri = request.url
                if (uri.scheme == "https" && uri.authority == "api.open-meteo.com" &&
                    uri.path == "/v1/forecast" && request.method == "GET" && !request.isForMainFrame) return null
                if (uri.scheme == "https" && uri.authority == "xunxing.space" &&
                    uri.path == "/v1/verse-feedback" && request.method == "POST" && !request.isForMainFrame) return null
                val path = uri.path.orEmpty().removePrefix("/")
                if (uri.scheme == "https" && uri.authority == "appassets.androidplatform.net" &&
                    path.split("/").none { it == ".." }) {
                    if (path == configFile.name) {
                        val source = if (uri.query == "bundled") assets.open(path) else configFile.inputStream()
                        return WebResourceResponse("text/plain", "UTF-8", source)
                    }
                    val mime = when (path.substringAfterLast('.')) {
                        "html" -> "text/html"
                        "js" -> "application/javascript"
                        "css" -> "text/css"
                        "woff2" -> "font/woff2"
                        "svg" -> "image/svg+xml"
                        "webp" -> "image/webp"
                        "jpg", "jpeg" -> "image/jpeg"
                        "mp3" -> "audio/mpeg"
                        "gif" -> "image/gif"
                        "json" -> "application/json"
                        "wasm" -> "application/wasm"
                        else -> "application/octet-stream"
                    }
                    try { return WebResourceResponse(mime, null, assets.open(path)) }
                    catch (_: java.io.IOException) {}
                }
                return WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), null)
            }
        }
        web.addJavascriptInterface(Bridge(), "Xunxing")
        setContentView(web)
        if (Build.VERSION.SDK_INT >= 30) web.setOnApplyWindowInsetsListener { v, insets ->
            val bars = insets.getInsets(android.view.WindowInsets.Type.systemBars() or android.view.WindowInsets.Type.displayCutout())
            if (Build.VERSION.SDK_INT >= 35) {
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                // Edge-to-edge WebView can report zero CSS safe areas even under the status bar.
                val padding = listOf(bars.top, bars.right, bars.bottom, bars.left)
                    .joinToString(" ") { "${it / resources.displayMetrics.density}px" }
                web.evaluateJavascript("document.documentElement?.style.setProperty('--system-insets','$padding')", null)
            }
            val ime = insets.getInsets(android.view.WindowInsets.Type.ime())
            val bottom = if (ime.bottom > 0) v.rootView.height - ime.bottom - bars.top else 0
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('keyboardTop',{detail:$bottom}))", null)
            insets
        }
        web.loadUrl(origin + "index.html")
    }

    private var reading = false
    private fun returnToCard() {
        web.evaluateJavascript("window.dispatchEvent(new Event('xunxingDetailsBack'))", null)
    }

    @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
    override fun onBackPressed() {
        if (reading) returnToCard() else super.onBackPressed()
    }

    @get:android.annotation.TargetApi(33)
    private val readerBack by lazy { android.window.OnBackInvokedCallback { returnToCard() } }

    private val chatWorker = java.util.concurrent.Executors.newSingleThreadExecutor()
    private val chatDebug get() = (applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
    private val customAi by lazy { CustomAi(applicationContext) }

    private fun chatTask(id: Int, event: String, task: () -> JSONObject) {
        chatWorker.execute {
            val reply = try { task() } catch (_: Exception) { JSONObject().put("status", 0).put("error", "storage") }
            runOnUiThread {
                if (!isDestroyed && !isFinishing) emit(event, reply.put("id", id))
            }
        }
    }

    private val tourVoice = TourVoice(this) { id, ok ->
        emit("tourVoiceEnd", JSONObject().put("id", id).put("ok", ok))
    }

    inner class Bridge {
        @JavascriptInterface fun speakTour(id: Int, text: String, zh: Boolean) = runOnUiThread {
            if (foreground) tourVoice.speak(id, text, zh)
        }
        @JavascriptInterface fun stopTourVoice() = runOnUiThread { tourVoice.stop() }

        @JavascriptInterface fun setReading(active: Boolean) = runOnUiThread {
            if (isDestroyed || reading == active) return@runOnUiThread
            reading = active
            if (Build.VERSION.SDK_INT >= 33) {
                if (active) onBackInvokedDispatcher.registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, readerBack)
                else onBackInvokedDispatcher.unregisterOnBackInvokedCallback(readerBack)
            }
        }
        @JavascriptInterface fun alertsOn(): Boolean = SkyAlerts.saved(this@MainActivity).isNotEmpty()
        @JavascriptInterface fun alertsAllowed(): Boolean = SkyAlerts.allowed(this@MainActivity)
        @JavascriptInterface fun saveAlerts(data: String, ask: Boolean) {
            SkyAlerts.save(this@MainActivity, data)
            if (ask && data.isNotEmpty() && Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                runOnUiThread { requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 2) }
        }

        @JavascriptInterface fun supportsChat(): Boolean = true
        @JavascriptInterface fun customAiStatus(): String = customAi.status().toString()
        @JavascriptInterface fun saveCustomAi(id: Int, data: String) = chatTask(id, "customAiSaved") {
            customAi.save(data)
        }
        @JavascriptInterface fun customAiRequest(id: Int, body: String) = chatTask(id, "customAiReply") {
            customAi.request(body)
        }
        @JavascriptInterface fun chatStep(id: Int, body: String) {
            if (body.length > 32768) return
            chatTask(id, "skyChatReply") {
                if (customAi.status().getBoolean("enabled")) JSONObject().put("status", 409)
                else localChatStep(applicationContext, body, chatDebug, nativeSettings.optBoolean("debugAiIp", true))
            }
        }

        @JavascriptInterface fun requestMainPss() {
            // Reading /proc may take several milliseconds. Keep it off the render path.
            java.util.concurrent.ForkJoinPool.commonPool().execute {
                val kib = runCatching { Debug.getPss() }.getOrDefault(0L)
                runOnUiThread {
                    if (!isDestroyed && !isFinishing && foreground)
                        emit("xunxingMainPss", JSONObject().put("kib", kib))
                }
            }
        }

        @JavascriptInterface fun configure(settings: String) { nativeSettings = JSONObject(settings) }
        @JavascriptInterface fun readState(): String = try { stateFile.readFully().toString(Charsets.UTF_8) }
            catch (_: java.io.FileNotFoundException) { "" }
        @JavascriptInterface fun writeConfig(value: String) {
            val file = android.util.AtomicFile(configFile)
            val stream = file.startWrite()
            try { stream.write(value.toByteArray()); file.finishWrite(stream); if (stateFile.baseFile.exists()) stateFile.delete() }
            catch (e: java.io.IOException) { file.failWrite(stream); throw e }
        }
        @JavascriptInterface fun setNightMode(enabled: Boolean) = runOnUiThread {
            val params = window.attributes
            val systemBrightness = android.provider.Settings.System.getInt(
                contentResolver, android.provider.Settings.System.SCREEN_BRIGHTNESS, 255
            ) / 255f
            params.screenBrightness = if (enabled) minOf(nativeSettings.getDouble("nightBrightnessCap").toFloat().coerceIn(0f,1f), systemBrightness.coerceIn(0f, 1f))
                else android.view.WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
            window.attributes = params
        }
        @JavascriptInterface fun languages(): String = resources.configuration.locales.toLanguageTags()
        @JavascriptInterface fun setObserver(lat: Double, lon: Double) = runOnUiThread {
            if (lat in -90.0..90.0 && lon in -180.0..180.0)
                declination = GeomagneticField(lat.toFloat(), lon.toFloat(), 0f, System.currentTimeMillis()).declination.toDouble()
        }
        @JavascriptInterface fun follow(enabled: Boolean) = runOnUiThread {
            tracking = enabled
            updateSensor()
        }
        @JavascriptInterface fun gps() = runOnUiThread {
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED)
                startGps()
            else requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), 1)
        }
    }

    private fun emit(type: String, detail: JSONObject) {
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('$type',{detail:$detail}))", null)
    }
    private fun message(text: String) = emit("gpsStatus", JSONObject().put("key", text))
    private fun updateSensor() {
        sensors.unregisterListener(this)
        if (!tracking || !foreground) return
        val sensor = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        if (sensor == null || !sensors.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME)) {
            tracking = false
            emit("unavailable", JSONObject())
        }
    }
    override fun onSensorChanged(event: SensorEvent) {
        if (event.timestamp - lastSample < nativeSettings.getLong("sensorIntervalMs") * 1_000_000L) return
        lastSample = event.timestamp
        SensorManager.getRotationMatrixFromVector(matrix, event.values)
        val axes = when (windowManager.defaultDisplay.rotation) {
            Surface.ROTATION_90 -> SensorManager.AXIS_Y to SensorManager.AXIS_MINUS_X
            Surface.ROTATION_180 -> SensorManager.AXIS_MINUS_X to SensorManager.AXIS_MINUS_Y
            Surface.ROTATION_270 -> SensorManager.AXIS_MINUS_Y to SensorManager.AXIS_X
            else -> SensorManager.AXIS_X to SensorManager.AXIS_Y
        }
        SensorManager.remapCoordinateSystem(matrix, axes.first, axes.second, rotation)
        // The rear camera points down the negative device Z axis. Rows are east, north and up.
        val az = Math.toDegrees(atan2(-rotation[2].toDouble(), -rotation[5].toDouble())) + declination
        val alt = Math.toDegrees(asin((-rotation[8]).toDouble().coerceIn(-1.0, 1.0)))
        val roll = Math.toDegrees(atan2(rotation[6].toDouble(), rotation[7].toDouble()))
        emit("pose", JSONObject().put("az", (az + 360) % 360).put("alt", alt).put("roll", roll)
            .put("utcMs", System.currentTimeMillis()).put("lowAccuracy", event.accuracy <= SensorManager.SENSOR_STATUS_ACCURACY_LOW))
    }
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
    private fun startGps() {
        // The permission result can arrive before onResume.
        gpsPending = !foreground
        if (gpsPending) return
        stopGps()
        if (!locations.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
            message("gpsOff")
            return
        }
        try {
            locations.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0L, 0f, this)
            timer.postDelayed(timeout, nativeSettings.getLong("gpsTimeoutMs"))
            message("gpsWaiting")
        } catch (_: SecurityException) { message("gpsPermission") }
    }
    private fun stopGps() {
        timer.removeCallbacks(timeout)
        locations.removeUpdates(this)
    }
    override fun onLocationChanged(location: Location) {
        stopGps()
        emit("fix", JSONObject().put("lat", location.latitude).put("lon", location.longitude))
    }
    override fun onProviderDisabled(provider: String) { stopGps(); message("gpsOff") }
    override fun onProviderEnabled(provider: String) {}
    @Deprecated("Legacy location API")
    override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grants: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grants)
        if (requestCode == 2) emit("calendarPermission", JSONObject())
        if (requestCode != 1) return
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED)
            startGps()
        else message("gpsPermission")
    }
    // Some WebViews stay "visible" while this Activity is stopped. A permission
    // dialog only pauses the Activity and should keep the current observation.
    override fun onRestart() {
        super.onRestart()
        emit("xunxingReopen", JSONObject())
    }
    override fun onResume() {
        super.onResume()
        foreground = true
        web.onResume()
        updateSensor()
        if (gpsPending) startGps()
    }
    override fun onPause() { foreground = false; tourVoice.stop(); updateSensor(); stopGps(); web.onPause(); super.onPause() }
    override fun onDestroy() { tourVoice.shutdown(); chatWorker.shutdownNow(); web.removeJavascriptInterface("Xunxing"); web.destroy(); super.onDestroy() }
}
