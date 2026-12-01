package com.sushishop.payment;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Component
@RequiredArgsConstructor
public class RefundProcessor {

    private static final long RETRY_DELAY_MS = 5 * 60 * 1000L;

    private final PaymentService paymentService;
    private final StripeService stripeService;

    @TransactionalEventListener
    public void onRefundRequired(RefundRequiredEvent event) {
        refund(event.paymentId(), event.stripeSessionId());
    }

    @Scheduled(initialDelay = RETRY_DELAY_MS, fixedDelay = RETRY_DELAY_MS)
    public void retryPendingRefunds() {
        paymentService.findPendingRefunds()
                .forEach(payment -> refund(payment.getId(), payment.getStripeSessionId()));
    }

    private void refund(Long paymentId, String stripeSessionId) {
        try {
            stripeService.refundCheckoutSession(stripeSessionId, "refund-payment-" + paymentId);
            paymentService.markRefunded(paymentId);
            log.info("Payment {} refunded", paymentId);
        } catch (RuntimeException e) {
            log.error("Refund of payment {} failed, it will be retried", paymentId, e);
        }
    }
}
