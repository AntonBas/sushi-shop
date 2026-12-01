package com.sushishop.payment;

import com.sushishop.mail.MailService;
import com.sushishop.shared.exception.core.InternalServerException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

@SpringBootTest
@Testcontainers
@ActiveProfiles("testcontainers")
class PaymentRefundIntegrationTest {

    @Container
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @MockitoBean
    private StripeService stripeService;

    @MockitoBean
    private MailService mailService;

    @Autowired
    private PaymentService paymentService;

    @Autowired
    private RefundProcessor refundProcessor;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void shouldRefundPaymentThatArrivesAfterCancellation() {
        var orderId = insertOrder("CANCELLED");
        var session = insertPayment(orderId, "EXPIRED");

        paymentService.confirmPayment(session);

        assertThat(paymentStatus(session)).isEqualTo("REFUNDED");
        assertThat(orderColumn(orderId, "refund_status")).isEqualTo("REFUNDED");
        assertThat(orderColumn(orderId, "status")).isEqualTo("CANCELLED");
        verify(stripeService).refundCheckoutSession(eq(session), anyString());
    }

    @Test
    void shouldRefundSecondPaymentForTheSameOrder() {
        var orderId = insertOrder("NEW");
        var first = insertPayment(orderId, "EXPIRED");
        var second = insertPayment(orderId, "PENDING");

        paymentService.confirmPayment(second);
        paymentService.confirmPayment(first);

        assertThat(paymentStatus(second)).isEqualTo("PAID");
        assertThat(paymentStatus(first)).isEqualTo("REFUNDED");
        assertThat(orderColumn(orderId, "status")).isEqualTo("CONFIRMED");
        verify(stripeService).refundCheckoutSession(eq(first), anyString());
        verify(stripeService, never()).refundCheckoutSession(eq(second), anyString());
    }

    @Test
    void shouldKeepRefundPendingUntilRetrySucceeds() {
        var orderId = insertOrder("CANCELLED");
        var session = insertPayment(orderId, "EXPIRED");
        doThrow(new InternalServerException("Stripe down"))
                .doNothing()
                .when(stripeService).refundCheckoutSession(eq(session), anyString());

        paymentService.confirmPayment(session);

        assertThat(paymentStatus(session)).isEqualTo("REFUND_PENDING");
        assertThat(orderColumn(orderId, "refund_status")).isEqualTo("PENDING");

        refundProcessor.retryPendingRefunds();

        assertThat(paymentStatus(session)).isEqualTo("REFUNDED");
        assertThat(orderColumn(orderId, "refund_status")).isEqualTo("REFUNDED");
        verify(stripeService, times(2)).refundCheckoutSession(eq(session), anyString());
    }

    @Test
    void shouldApplyConcurrentConfirmationsOfOneSessionOnce() throws Exception {
        var orderId = insertOrder("NEW");
        var session = insertPayment(orderId, "PENDING");

        confirmConcurrently(session, session);

        assertThat(paymentStatus(session)).isEqualTo("PAID");
        assertThat(orderColumn(orderId, "status")).isEqualTo("CONFIRMED");
        verify(stripeService, never()).refundCheckoutSession(any(), any());
    }

    @Test
    void shouldAcceptOnlyOneOfTwoConcurrentPaymentsForTheSameOrder() throws Exception {
        var orderId = insertOrder("NEW");
        var first = insertPayment(orderId, "PENDING");
        var second = insertPayment(orderId, "PENDING");

        var failed = confirmConcurrently(first, second);
        failed.forEach(paymentService::confirmPayment);

        assertThat(List.of(paymentStatus(first), paymentStatus(second)))
                .containsExactlyInAnyOrder("PAID", "REFUNDED");
        assertThat(orderColumn(orderId, "status")).isEqualTo("CONFIRMED");
    }

    private List<String> confirmConcurrently(String first, String second) throws Exception {
        var barrier = new CyclicBarrier(2);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var attempts = List.of(first, second).stream()
                    .map(session -> CompletableFuture.supplyAsync(() -> {
                        try {
                            barrier.await(5, TimeUnit.SECONDS);
                            paymentService.confirmPayment(session);
                            return "";
                        } catch (RuntimeException e) {
                            return session;
                        } catch (Exception e) {
                            throw new IllegalStateException(e);
                        }
                    }, executor))
                    .toList();
            return attempts.stream()
                    .map(CompletableFuture::join)
                    .filter(session -> !session.isEmpty())
                    .toList();
        }
    }

    private Long insertOrder(String status) {
        var userId = jdbcTemplate.queryForObject("SELECT id FROM users WHERE email = 'user@test.com'", Long.class);
        return jdbcTemplate.queryForObject("""
                INSERT INTO orders (user_id, customer_name, phone, status, payment_method, delivery_method,
                                    total_amount, created_at)
                VALUES (?, 'Anton', '+380961791111', ?, 'ONLINE', 'PICKUP', 100, NOW())
                RETURNING id
                """, Long.class, userId, status);
    }

    private String insertPayment(Long orderId, String status) {
        var session = "cs_" + UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO payments (stripe_session_id, order_id, amount, status, created_at)
                VALUES (?, ?, 100, ?, NOW())
                """, session, orderId, status);
        return session;
    }

    private String paymentStatus(String session) {
        return jdbcTemplate.queryForObject(
                "SELECT status FROM payments WHERE stripe_session_id = ?", String.class, session);
    }

    private String orderColumn(Long orderId, String column) {
        return jdbcTemplate.queryForObject("SELECT " + column + " FROM orders WHERE id = ?", String.class, orderId);
    }
}
