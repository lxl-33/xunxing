// Run with -ea and the debug Kotlin classes, android.jar and kotlin-stdlib on the classpath.
import org.xunxing.app.SkyAlerts;
import java.util.Map;

class CalendarAlertsTest {
    public static void main(String[] args) {
        long day = 86_400_000L, start = 10 * day;
        var alerts = SkyAlerts.Companion;
        assert alerts.upcoming(start, 0, true).equals(Map.of(7, 3*day, 3, 7*day, 1, 9*day));
        assert alerts.upcoming(start, 0, false).equals(Map.of(1, 9*day));
        assert alerts.upcoming(start, 5*day, true).equals(Map.of(3, 7*day, 1, 9*day));
        assert alerts.upcoming(start, 9*day, true).isEmpty();
        assert alerts.currentLead(start, 0) == null;
        assert alerts.currentLead(start, 3*day) == 7;
        assert alerts.currentLead(start, 7*day) == 3;
        assert alerts.currentLead(start, 9*day) == 1;
        assert alerts.currentLead(start, start) == null;
        System.out.println("Major, minor, late opt-in, stale reminders and expiry passed");
    }
}
