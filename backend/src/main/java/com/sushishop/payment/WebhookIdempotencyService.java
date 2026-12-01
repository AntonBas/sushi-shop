package com.sushishop.payment;

import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;

@Service
@RequiredArgsConstructor
public class WebhookIdempotencyService {

    private static final String KEY_PREFIX = "stripe:webhook:";
    private static final String PROCESSING = "processing";
    private static final String COMPLETED = "completed";
    private static final Duration PROCESSING_TTL = Duration.ofMinutes(2);
    private static final Duration COMPLETED_TTL = Duration.ofHours(24);

    private final StringRedisTemplate redisTemplate;

    public enum Claim {
        ACQUIRED,
        IN_PROGRESS,
        COMPLETED
    }

    public Claim claim(String eventId) {
        var key = KEY_PREFIX + eventId;
        if (Boolean.TRUE.equals(redisTemplate.opsForValue().setIfAbsent(key, PROCESSING, PROCESSING_TTL))) {
            return Claim.ACQUIRED;
        }
        return COMPLETED.equals(redisTemplate.opsForValue().get(key)) ? Claim.COMPLETED : Claim.IN_PROGRESS;
    }

    public void complete(String eventId) {
        redisTemplate.opsForValue().set(KEY_PREFIX + eventId, COMPLETED, COMPLETED_TTL);
    }

    public void release(String eventId) {
        redisTemplate.delete(KEY_PREFIX + eventId);
    }
}
