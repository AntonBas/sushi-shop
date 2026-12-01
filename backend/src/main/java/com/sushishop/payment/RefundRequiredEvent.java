package com.sushishop.payment;

public record RefundRequiredEvent(Long paymentId, String stripeSessionId) {
}
