package org.xunxing.app

import android.app.*
import android.content.*
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.*

class SkyAlerts : BroadcastReceiver() {
    companion object {
        private const val CHANNEL = "sky_events"
        private const val DAY = 24 * 60 * 60 * 1000L
        private val leads = listOf(7, 3, 1)
        private fun prefs(c: Context) = c.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE)
        fun saved(c: Context) = prefs(c).getString("events", "").orEmpty()
        fun allowed(c: Context): Boolean {
            val manager = c.getSystemService(NotificationManager::class.java)
            return manager.areNotificationsEnabled() &&
                manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
        }
        private fun alarm(c: Context, start: Long, days: Int): PendingIntent {
            // Older installations used just the start timestamp for the two-hour alert.
            val action = if (days == 0) start.toString() else "$start:$days"
            return PendingIntent.getBroadcast(c, 0,
                Intent(c, SkyAlerts::class.java).setAction(action), PendingIntent.FLAG_IMMUTABLE)
        }

        @Synchronized fun save(c: Context, data: String, restore: Boolean = false) {
            val old = saved(c)
            val migrated = prefs(c).getBoolean("dayAlerts", false)
            if (!restore && old == data && migrated) return
            val manager = c.getSystemService(AlarmManager::class.java)
            val previous = JSONArray(old.ifEmpty { "[]" })
            val next = JSONArray(data.ifEmpty { "[]" })
            val starts = (0 until next.length()).associate {
                val event = next.getJSONObject(it)
                // Before tiers, the catalogue contained only the three major showers and eclipses.
                event.getLong("start") to event.optBoolean("major", !event.getBoolean("solar"))
            }
            for (i in 0 until previous.length()) {
                val start = previous.getJSONObject(i).getLong("start")
                if (!migrated) manager.cancel(alarm(c, start, 0))
                if (starts[start] != previous.getJSONObject(i).optBoolean("major", true)) {
                    for (days in leads) manager.cancel(alarm(c, start, days))
                    c.getSystemService(NotificationManager::class.java).cancel(start.hashCode())
                }
            }
            val now = System.currentTimeMillis()
            for ((start, major) in starts) {
                for ((days, trigger) in upcoming(start, now, major))
                    manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, alarm(c, start, days))
            }
            prefs(c).edit().putString("events", data).putBoolean("dayAlerts", true).apply()
        }

        fun upcoming(start: Long, now: Long, major: Boolean) =
            (if (major) leads else listOf(1)).associateWith { start - it * DAY }.filterValues { it > now }

        fun currentLead(start: Long, now: Long): Int? {
            if (now >= start) return null
            return leads.lastOrNull { start - it * DAY <= now }
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        val data = saved(context)
        if (data.isEmpty()) return
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            save(context, data, restore = true)
            return
        }
        val parts = intent.action?.split(':') ?: return
        if (parts.size != 2) return
        val start = parts[0].toLongOrNull() ?: return
        val days = parts[1].toIntOrNull() ?: return
        // A delayed alarm must not repeat a newer reminder.
        if (days != currentLead(start, System.currentTimeMillis())) return
        val events = JSONArray(data)
        val event = (0 until events.length()).map { events.getJSONObject(it) }
            .firstOrNull { it.getLong("start") == start } ?: return
        if (days != 1 && !event.optBoolean("major", !event.getBoolean("solar"))) return
        if (!allowed(context)) return
        val zh = event.getBoolean("zh")
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel(CHANNEL,
            if (zh) "天文日历" else "Sky calendar", NotificationManager.IMPORTANCE_DEFAULT))
        val open = PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE)
        val time = SimpleDateFormat("MM-dd HH:mm", Locale.ROOT).format(Date(start))
        val tip = if (event.getBoolean("solar")) event.getString("safety")
            else if (zh) "建议到开阔暗处裸眼观测，出发前请查看天气。" else "Check the forecast and find a dark, open sky."
        val countdown = if (zh) "${days} 天后" else if (days == 1) "In 1 day" else "In $days days"
        val notification = Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.stargazer_mono).setContentIntent(open).setAutoCancel(true)
            .setContentTitle("$countdown · " + event.getString("title") + " · " + time)
            .setContentText(tip).setStyle(Notification.BigTextStyle().bigText(tip))
            .setTimeoutAfter(event.getLong("end") - System.currentTimeMillis()).build()
        manager.notify(start.hashCode(), notification)
    }
}
