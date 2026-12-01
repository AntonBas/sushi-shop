package com.sushishop.payment;

import com.sushishop.shared.exception.core.ConflictException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class StripeWebhookService {

    private final StripeService stripeService;
    private final PaymentService paymentService;
    private final WebhookIdempotencyService webhookIdempotencyService;

    public void handle(String payload, String sigHeader) {
        var event = stripeService.parseCheckoutCompletedEvent(payload, sigHeader);

        var claim = webhookIdempotencyService.claim(event.eventId());
        if (claim == WebhookIdempotencyService.Claim.COMPLETED) {
            log.info("Duplicate Stripe webhook event ignored: {}", event.eventId());
            return;
        }
        if (claim == WebhookIdempotencyService.Claim.IN_PROGRESS) {
            throw new ConflictException("Webhook event is already being processed");
        }

        Compensation.run(
                () -> {
                    if (event.sessionId() != null) {
                        paymentService.confirmPayment(event.sessionId());
                    }
                },
                () -> webhookIdempotencyService.release(event.eventId())
        );
        webhookIdempotencyService.complete(event.eventId());
    }
}
