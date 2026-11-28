package bo.elvalle.security;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

/**
 * Limita los intentos fallidos de inicio de sesión por usuario y dirección IP
 * para dificultar ataques de fuerza bruta. En memoria: se reinicia con el servidor.
 */
@Service
public class LoginAttemptService {
    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);
    static final Duration LOCK = Duration.ofMinutes(5);

    private final Map<String, Attempts> attempts = new ConcurrentHashMap<>();

    /** Segundos restantes de bloqueo, o 0 si puede intentar. */
    public long secondsBlocked(String username, String ip) {
        Attempts a = attempts.get(key(username, ip));
        if (a == null || a.lockedUntil == null) {
            return 0;
        }
        long seconds = Duration.between(Instant.now(), a.lockedUntil).toSeconds();
        return Math.max(0, seconds);
    }

    public void failed(String username, String ip) {
        Instant now = Instant.now();
        attempts.compute(key(username, ip), (k, a) -> {
            Attempts next = (a == null || a.windowStart.plus(WINDOW).isBefore(now)) ? new Attempts(now) : a;
            next.count++;
            if (next.count >= MAX_FAILURES) {
                next.lockedUntil = now.plus(LOCK);
                next.count = 0;
                next.windowStart = now;
            }
            return next;
        });
    }

    public void succeeded(String username, String ip) {
        attempts.remove(key(username, ip));
    }

    private static String key(String username, String ip) {
        return username + "|" + ip;
    }

    private static final class Attempts {
        Instant windowStart;
        int count;
        Instant lockedUntil;

        Attempts(Instant windowStart) {
            this.windowStart = windowStart;
        }
    }
}
