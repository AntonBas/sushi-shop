package com.sushishop.auth;

import com.sushishop.auth.dto.LoginRequest;
import com.sushishop.mail.MailService;
import com.sushishop.shared.exception.core.BadRequestException;
import com.sushishop.user.UserService;
import com.sushishop.user.dto.ChangeEmailRequest;
import com.sushishop.user.dto.ChangePasswordRequest;
import com.sushishop.user.dto.RegisterRequest;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.BadCredentialsException;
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
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

@SpringBootTest
@Testcontainers
@ActiveProfiles("testcontainers")
class AccountSecurityIntegrationTest {

    private static final String PASSWORD = "password123";

    @Container
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @MockitoBean
    private MailService mailService;

    @MockitoBean
    private ResendCooldownService resendCooldownService;

    @Autowired
    private AuthService authService;

    @Autowired
    private UserService userService;

    @Autowired
    private EmailChangeService emailChangeService;

    @Autowired
    private PasswordResetService passwordResetService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void shouldRejectEmailChangeRequestedBeforePasswordReset() {
        var email = createVerifiedUser();
        var emailChangeToken = requestEmailChange(email);
        passwordResetService.forgotPassword(email);

        var resetToken = ArgumentCaptor.forClass(String.class);
        verify(mailService).sendPasswordResetEmail(eq(email), resetToken.capture());
        passwordResetService.resetPassword(resetToken.getValue(), "newPassword123");

        assertThatThrownBy(() -> emailChangeService.confirmEmailChange(emailChangeToken))
                .isInstanceOf(BadRequestException.class);
        assertThat(pendingEmail(email)).isNull();
    }

    @Test
    void shouldRejectEmailChangeRequestedBeforePasswordChange() {
        var email = createVerifiedUser();
        var emailChangeToken = requestEmailChange(email);

        userService.changePassword(email, new ChangePasswordRequest(PASSWORD, "newPassword123"));

        assertThatThrownBy(() -> emailChangeService.confirmEmailChange(emailChangeToken))
                .isInstanceOf(BadRequestException.class);
        assertThat(pendingEmail(email)).isNull();
    }

    @Test
    void shouldLetOnlyOneOfTwoParallelRequestsUseResetToken() throws Exception {
        var email = createVerifiedUser();
        passwordResetService.forgotPassword(email);
        var resetToken = ArgumentCaptor.forClass(String.class);
        verify(mailService).sendPasswordResetEmail(eq(email), resetToken.capture());

        var barrier = new CyclicBarrier(2);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var attempts = List.of("firstPassword123", "secondPassword123").stream()
                    .map(password -> CompletableFuture.supplyAsync(() -> {
                        try {
                            barrier.await(5, TimeUnit.SECONDS);
                            passwordResetService.resetPassword(resetToken.getValue(), password);
                            return true;
                        } catch (RuntimeException e) {
                            return false;
                        } catch (Exception e) {
                            throw new IllegalStateException(e);
                        }
                    }, executor))
                    .toList();

            assertThat(attempts.stream().map(CompletableFuture::join)).containsExactlyInAnyOrder(true, false);
        }
    }

    @Test
    void shouldAnswerLoginTheSameForUnknownPasswordlessAndWrongPassword() {
        var wrongPassword = createVerifiedUser();
        var passwordless = createVerifiedUser();
        jdbcTemplate.update("UPDATE users SET password = NULL WHERE email = ?", passwordless);

        for (String email : List.of("ghost@example.com", passwordless, wrongPassword)) {
            assertThatThrownBy(() -> authService.login(new LoginRequest(email, "incorrect123")))
                    .isInstanceOf(BadCredentialsException.class);
        }

        verify(mailService).sendPasswordlessSignInHint(passwordless);
    }

    private String createVerifiedUser() {
        var email = UUID.randomUUID() + "@example.com";
        userService.create(new RegisterRequest("Anton", email, PASSWORD, PASSWORD, "+380961791111", null));
        jdbcTemplate.update("UPDATE users SET email_verified = TRUE WHERE email = ?", email);
        return email;
    }

    private String requestEmailChange(String email) {
        var newEmail = "new-" + email;
        emailChangeService.requestEmailChange(email, new ChangeEmailRequest(newEmail, PASSWORD));
        var token = ArgumentCaptor.forClass(String.class);
        verify(mailService).sendEmailChangeVerification(eq(newEmail), token.capture());
        assertThat(token.getValue()).isNotBlank();
        return token.getValue();
    }

    private String pendingEmail(String email) {
        return jdbcTemplate.queryForObject("SELECT pending_email FROM users WHERE email = ?", String.class, email);
    }
}
