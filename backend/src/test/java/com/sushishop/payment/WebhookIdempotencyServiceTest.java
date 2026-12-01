package com.sushishop.payment;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WebhookIdempotencyServiceTest {

    private static final String KEY = "stripe:webhook:evt_123";

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private ValueOperations<String, String> valueOperations;

    @InjectMocks
    private WebhookIdempotencyService webhookIdempotencyService;

    @Test
    void shouldClaimNewEventWithShortProcessingTtl() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(KEY, "processing", Duration.ofMinutes(2))).thenReturn(true);

        assertThat(webhookIdempotencyService.claim("evt_123")).isEqualTo(WebhookIdempotencyService.Claim.ACQUIRED);
    }

    @Test
    void shouldReportEventThatIsStillBeingProcessed() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(KEY, "processing", Duration.ofMinutes(2))).thenReturn(false);
        when(valueOperations.get(KEY)).thenReturn("processing");

        assertThat(webhookIdempotencyService.claim("evt_123")).isEqualTo(WebhookIdempotencyService.Claim.IN_PROGRESS);
    }

    @Test
    void shouldReportCompletedEvent() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(KEY, "processing", Duration.ofMinutes(2))).thenReturn(false);
        when(valueOperations.get(KEY)).thenReturn("completed");

        assertThat(webhookIdempotencyService.claim("evt_123")).isEqualTo(WebhookIdempotencyService.Claim.COMPLETED);
    }

    @Test
    void shouldKeepCompletedEventForOneDay() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);

        webhookIdempotencyService.complete("evt_123");

        verify(valueOperations).set(KEY, "completed", Duration.ofHours(24));
    }
}
