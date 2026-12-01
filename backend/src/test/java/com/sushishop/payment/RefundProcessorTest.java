package com.sushishop.payment;

import com.sushishop.shared.exception.core.InternalServerException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RefundProcessorTest {

    @Mock
    private PaymentService paymentService;

    @Mock
    private StripeService stripeService;

    @InjectMocks
    private RefundProcessor refundProcessor;

    @Test
    void shouldRefundWithIdempotencyKeyBoundToPayment() {
        refundProcessor.onRefundRequired(new RefundRequiredEvent(7L, "sess_7"));

        verify(stripeService).refundCheckoutSession("sess_7", "refund-payment-7");
        verify(paymentService).markRefunded(7L);
    }

    @Test
    void shouldKeepRefundPendingWhenStripeFails() {
        doThrow(new InternalServerException("Stripe down"))
                .when(stripeService).refundCheckoutSession("sess_7", "refund-payment-7");

        assertThatCode(() -> refundProcessor.onRefundRequired(new RefundRequiredEvent(7L, "sess_7")))
                .doesNotThrowAnyException();

        verify(paymentService, never()).markRefunded(7L);
    }

    @Test
    void shouldRetryEveryPendingRefund() {
        var first = Payment.builder().id(1L).stripeSessionId("sess_1").build();
        var second = Payment.builder().id(2L).stripeSessionId("sess_2").build();
        when(paymentService.findPendingRefunds()).thenReturn(List.of(first, second));

        refundProcessor.retryPendingRefunds();

        verify(stripeService).refundCheckoutSession("sess_1", "refund-payment-1");
        verify(stripeService).refundCheckoutSession("sess_2", "refund-payment-2");
        verify(paymentService).markRefunded(1L);
        verify(paymentService).markRefunded(2L);
    }
}
