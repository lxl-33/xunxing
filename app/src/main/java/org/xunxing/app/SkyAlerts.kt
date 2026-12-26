package org.xunxing.app

import android.app.*
import android.content.*
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.*

class SkyAlerts : BroadcastReceiver() {
    companion object {
        private const val CHANNEL = "sky_events"
        private const val LEAD = 2 * 60 * 60 * 1000L
        private fun prefs(c: Context) = c.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE)
        fun saved(c: Context) = prefs(c).getString("events", "").orEmpty()
        fun allowed(c: Context): Boolean {
            val manager = c.getSystemService(NotificationManager::class.java)
            return manager.areNotificationsEnabled() &&
                manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
        }
        private fun alarm(c: Context, start: Long) = PendingIntent.getBroadcast(c, 0,
            Intent(c, SkyAlerts::class.java).setAction(start.toString()), PendingIntent.FLAG_IMMUTABLE)

        @Synchronized fun save(c: Context, data: String, restore: Boolean = false) {
            val old = saved(c)
            if (!restore && old == data) return
            val manager = c.getSystemService(AlarmManager::class.java)
            val previous = JSONArray(old.ifEmpty { "[]" })
            val next = JSONArray(data.ifEmpty { "[]" })
            val starts = (0 until next.length()).map { next.getJSONObject(it).getLong("start") }
            for (i in 0 until previous.length()) {
                val start = previous.getJSONObject(i).getLong("start")
                if (start !in starts) manager.cancel(alarm(c, start))
            }
            prefs(c).edit().putString("events", data).apply()
            for (start in starts) {
                if (start - LEAD > System.currentTimeMillis())
                    manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, start - LEAD, alarm(c, start))
            }
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        val data = saved(context)
        if (data.isEmpty()) return
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            save(context, data, restore = true)
            return
        }
        val start = intent.action?.toLongOrNull() ?: return
        val events = JSONArray(data)
        val event = (0 until events.length()).map { events.getJSONObject(it) }
            .firstOrNull { it.getLong("start") == start } ?: return
        if (!allowed(context) || System.currentTimeMillis() >= start) return
        val zh = event.getBoolean("zh")
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel(CHANNEL,
            if (zh) "天文日历" else "Sky calendar", NotificationManager.IMPORTANCE_DEFAULT))
        val open = PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE)
        val time = SimpleDateFormat("MM-dd HH:mm", Locale.ROOT).format(Date(start))
        val tip = if (event.getBoolean("solar")) event.getString("safety")
            else if (zh) "建议到开阔暗处裸眼观测，出发前请查看天气。" else "Check the forecast and find a dark, open sky."
        val notification = Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.stargazer_mono).setContentIntent(open).setAutoCancel(true)
            .setContentTitle(event.getString("title") + " · " + time)
            .setContentText(tip).setStyle(Notification.BigTextStyle().bigText(tip))
            .setTimeoutAfter(event.getLong("end") - System.currentTimeMillis()).build()
        manager.notify(start.hashCode(), notification)
    }
}
