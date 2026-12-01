package com.sushishop.payment;

import com.sushishop.shared.exception.core.ConflictException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StripeWebhookServiceTest {

    @Mock
    private StripeService stripeService;
    @Mock
    private PaymentService paymentService;
    @Mock
    private WebhookIdempotencyService webhookIdempotencyService;

    @InjectMocks
    private StripeWebhookService stripeWebhookService;

    @BeforeEach
    void setUp() {
        when(stripeService.parseCheckoutCompletedEvent("{}", "sig_123"))
                .thenReturn(new StripeService.WebhookEvent("evt_123", "sess_123"));
    }

    @Test
    void shouldMarkEventCompletedOnlyAfterPaymentIsConfirmed() {
        when(webhookIdempotencyService.claim("evt_123")).thenReturn(WebhookIdempotencyService.Claim.ACQUIRED);

        stripeWebhookService.handle("{}", "sig_123");

        var order = inOrder(paymentService, webhookIdempotencyService);
        order.verify(paymentService).confirmPayment("sess_123");
        order.verify(webhookIdempotencyService).complete("evt_123");
        verify(webhookIdempotencyService, never()).release(anyString());
    }

    @Test
    void shouldAcknowledgeCompletedEventWithoutProcessingItAgain() {
        when(webhookIdempotencyService.claim("evt_123")).thenReturn(WebhookIdempotencyService.Claim.COMPLETED);

        stripeWebhookService.handle("{}", "sig_123");

        verify(paymentService, never()).confirmPayment(anyString());
    }

    @Test
    void shouldAskStripeToRetryWhileEventIsStillBeingProcessed() {
        when(webhookIdempotencyService.claim("evt_123")).thenReturn(WebhookIdempotencyService.Claim.IN_PROGRESS);

        assertThatThrownBy(() -> stripeWebhookService.handle("{}", "sig_123"))
                .isInstanceOf(ConflictException.class);

        verify(paymentService, never()).confirmPayment(anyString());
        verify(webhookIdempotencyService, never()).complete(anyString());
    }

    @Test
    void shouldReleaseEventAndRethrowWhenConfirmPaymentFails() {
        when(webhookIdempotencyService.claim("evt_123")).thenReturn(WebhookIdempotencyService.Claim.ACQUIRED);
        doThrow(new RuntimeException("transient DB error")).when(paymentService).confirmPayment("sess_123");

        assertThatThrownBy(() -> stripeWebhookService.handle("{}", "sig_123"))
                .isInstanceOf(RuntimeException.class)
                .hasMessage("transient DB error");

        verify(webhookIdempotencyService).release("evt_123");
        verify(webhookIdempotencyService, never()).complete(anyString());
    }

    @Test
    void shouldNotMarkEventCompletedWhenProcessingDiesWithAnError() {
        when(webhookIdempotencyService.claim("evt_123")).thenReturn(WebhookIdempotencyService.Claim.ACQUIRED);
        doThrow(new OutOfMemoryError("process died")).when(paymentService).confirmPayment("sess_123");

        assertThatThrownBy(() -> stripeWebhookService.handle("{}", "sig_123"))
                .isInstanceOf(OutOfMemoryError.class);

        verify(webhookIdempotencyService, never()).complete(anyString());
    }
}
