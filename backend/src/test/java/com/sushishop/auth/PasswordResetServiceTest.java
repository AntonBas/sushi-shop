package com.sushishop.auth;

import com.sushishop.mail.MailService;
import com.sushishop.user.UserSessionsInvalidatedEvent;
import com.sushishop.shared.exception.core.BadRequestException;
import com.sushishop.token.Token;
import com.sushishop.token.TokenService;
import com.sushishop.token.TokenType;
import com.sushishop.user.User;
import com.sushishop.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    @Mock
    private TokenService tokenService;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private MailService mailService;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @Mock
    private EmailVerificationService emailVerificationService;

    @InjectMocks
    private PasswordResetService passwordResetService;

    @Test
    void shouldForgotPassword() {
        var user = User.builder()
                .id(1L)
                .email("anton@example.com")
                .emailVerified(true)
                .build();

        when(userRepository.findByEmailForUpdate("anton@example.com")).thenReturn(Optional.of(user));

        passwordResetService.forgotPassword("anton@example.com");

        verify(tokenService).createPasswordResetToken(user);
        assertThat(user.getLastPasswordResetSentAt()).isNotNull();
        verify(userRepository).save(user);
    }

    @Test
    void shouldSendVerificationInsteadOfResetForUnverifiedUser() {
        var user = User.builder()
                .email("anton@example.com")
                .emailVerified(false)
                .build();

        when(userRepository.findByEmailForUpdate("anton@example.com")).thenReturn(Optional.of(user));

        passwordResetService.forgotPassword("anton@example.com");

        verify(tokenService, never()).createPasswordResetToken(user);
        verify(emailVerificationService).resendIfCooldownElapsed(user);
    }

    @Test
    void shouldSilentlyIgnoreForgotPasswordForNonExistentUser() {
        when(userRepository.findByEmailForUpdate("anton@example.com")).thenReturn(Optional.empty());

        passwordResetService.forgotPassword("anton@example.com");

        verify(tokenService, never()).createPasswordResetToken(any());
    }

    @Test
    void shouldSilentlyIgnoreForgotPasswordWithinCooldown() {
        var user = User.builder()
                .id(1L)
                .email("anton@example.com")
                .emailVerified(true)
                .lastPasswordResetSentAt(LocalDateTime.now().minusSeconds(10))
                .build();

        when(userRepository.findByEmailForUpdate("anton@example.com")).thenReturn(Optional.of(user));

        passwordResetService.forgotPassword("anton@example.com");

        verify(tokenService, never()).createPasswordResetToken(any());
        verify(userRepository, never()).save(any());
    }

    @Test
    void shouldSendForgotPasswordAgainAfterCooldownElapsed() {
        var user = User.builder()
                .id(1L)
                .email("anton@example.com")
                .emailVerified(true)
                .lastPasswordResetSentAt(LocalDateTime.now().minusSeconds(61))
                .build();

        when(userRepository.findByEmailForUpdate("anton@example.com")).thenReturn(Optional.of(user));

        passwordResetService.forgotPassword("anton@example.com");

        verify(tokenService).createPasswordResetToken(user);
        verify(userRepository).save(user);
    }

    @Test
    void shouldResetPassword() {
        var user = User.builder()
                .id(1L)
                .email("anton@example.com")
                .password("oldHashed")
                .pendingEmail("attacker@example.com")
                .tokenVersion(0)
                .build();

        var token = Token.builder()
                .token("token123")
                .tokenType(TokenType.PASSWORD_RESET)
                .user(user)
                .build();

        when(tokenService.consumeToken("token123", TokenType.PASSWORD_RESET))
                .thenReturn(token);
        when(passwordEncoder.matches("newPass123", "oldHashed")).thenReturn(false);
        when(passwordEncoder.encode("newPass123")).thenReturn("hashed");

        passwordResetService.resetPassword("token123", "newPass123");

        assertThat(user.getPassword()).isEqualTo("hashed");
        assertThat(user.getTokenVersion()).isEqualTo(1);
        verify(userRepository).save(user);
        verify(tokenService).invalidateAccountRecoveryTokens(1L);
        assertThat(user.getPendingEmail()).isNull();
        verify(mailService).sendPasswordChangedNotification("anton@example.com");

        var eventCaptor = ArgumentCaptor.forClass(UserSessionsInvalidatedEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().getEmail()).isEqualTo("anton@example.com");
        assertThat(eventCaptor.getValue().getPreviousTokenVersion()).isEqualTo(0);
    }

    @Test
    void shouldThrowWhenResetPasswordSameAsOld() {
        var user = User.builder()
                .id(1L)
                .email("anton@example.com")
                .password("oldHashed")
                .tokenVersion(0)
                .build();

        var token = Token.builder()
                .token("token123")
                .tokenType(TokenType.PASSWORD_RESET)
                .user(user)
                .build();

        when(tokenService.consumeToken("token123", TokenType.PASSWORD_RESET))
                .thenReturn(token);
        when(passwordEncoder.matches("newPass123", "oldHashed")).thenReturn(true);

        assertThatThrownBy(() -> passwordResetService.resetPassword("token123", "newPass123"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("New password must be different from old password");
    }
}