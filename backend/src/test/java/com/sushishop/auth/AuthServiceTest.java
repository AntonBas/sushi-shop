package com.sushishop.auth;

import com.sushishop.auth.dto.LoginRequest;
import com.sushishop.mail.MailService;
import com.sushishop.security.jwt.JwtBlacklistService;
import com.sushishop.security.jwt.JwtUtil;
import com.sushishop.security.oauth2.OAuth2ExchangeCodeService;
import com.sushishop.shared.exception.core.BadRequestException;
import com.sushishop.token.TokenService;
import com.sushishop.user.User;
import com.sushishop.user.UserMapper;
import com.sushishop.user.UserRepository;
import com.sushishop.user.UserRole;
import com.sushishop.user.UserService;
import com.sushishop.user.dto.RegisterRequest;
import com.sushishop.user.dto.UserResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.time.Duration;
import java.util.Date;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private JwtUtil jwtUtil;

    @Mock
    private UserService userService;

    @Mock
    private UserMapper userMapper;

    @Mock
    private Authentication authentication;

    @Mock
    private UserRepository userRepository;

    @Mock
    private TokenService tokenService;

    @Mock
    private OAuth2ExchangeCodeService oAuth2ExchangeCodeService;

    @Mock
    private JwtBlacklistService jwtBlacklistService;

    @Mock
    private ResendCooldownService resendCooldownService;

    @Mock
    private MailService mailService;

    @InjectMocks
    private AuthService authService;

    @Test
    void shouldLogin() {
        var request = new LoginRequest("anton@example.com", "password123");
        var user = User.builder()
                .email("anton@example.com")
                .password("encoded-password")
                .emailVerified(true)
                .tokenVersion(0)
                .build();
        var userResponse = new UserResponse(1L, "Anton", "anton@example.com", null, "+380961791111", UserRole.CUSTOMER, null, true);
        var authority = new SimpleGrantedAuthority("ROLE_CUSTOMER");

        when(userRepository.findByEmail("anton@example.com")).thenReturn(Optional.of(user));
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class))).thenReturn(authentication);
        when(authentication.getAuthorities()).thenAnswer(inv -> List.of(authority));
        when(jwtUtil.generateToken("anton@example.com", "CUSTOMER", 0)).thenReturn("jwt-token");
        when(userMapper.toResponse(user)).thenReturn(userResponse);

        var result = authService.login(request);

        assertThat(result.token()).isEqualTo("jwt-token");
    }

    @Test
    void shouldThrowWhenEmailNotVerified() {
        var request = new LoginRequest("anton@example.com", "password123");
        var user = User.builder()
                .email("anton@example.com")
                .password("encoded-password")
                .emailVerified(false)
                .build();

        when(userRepository.findByEmail("anton@example.com")).thenReturn(Optional.of(user));
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class))).thenReturn(authentication);

        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Please verify your email before login")
                .extracting("code").isEqualTo("EMAIL_NOT_VERIFIED");
    }

    @Test
    void shouldCheckPasswordBeforeRevealingThatEmailIsNotVerified() {
        var request = new LoginRequest("anton@example.com", "wrong-password");
        var user = User.builder()
                .email("anton@example.com")
                .password("encoded-password")
                .emailVerified(false)
                .build();

        when(userRepository.findByEmail("anton@example.com")).thenReturn(Optional.of(user));
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void shouldThrowBadCredentialsForUnknownEmail() {
        var request = new LoginRequest("ghost@example.com", "password123");

        when(userRepository.findByEmail("ghost@example.com")).thenReturn(Optional.empty());
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(BadCredentialsException.class);
        verifyNoInteractions(mailService);
    }

    @Test
    void shouldAnswerPasswordlessAccountLikeWrongPasswordAndEmailHint() {
        var request = new LoginRequest("anton@example.com", "password123");
        var user = User.builder()
                .email("anton@example.com")
                .emailVerified(true)
                .password(null)
                .build();

        when(userRepository.findByEmail("anton@example.com")).thenReturn(Optional.of(user));
        when(resendCooldownService.acquire("passwordless-hint:anton@example.com", Duration.ofHours(1))).thenReturn(0L);
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(BadCredentialsException.class);
        verify(mailService).sendPasswordlessSignInHint("anton@example.com");
    }

    @Test
    void shouldNotRepeatPasswordlessHintWithinCooldown() {
        var request = new LoginRequest("anton@example.com", "password123");
        var user = User.builder()
                .email("anton@example.com")
                .password(null)
                .build();

        when(userRepository.findByEmail("anton@example.com")).thenReturn(Optional.of(user));
        when(resendCooldownService.acquire("passwordless-hint:anton@example.com", Duration.ofHours(1))).thenReturn(1800L);
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(BadCredentialsException.class);
        verifyNoInteractions(mailService);
    }

    @Test
    void shouldRegister() {
        var request = new RegisterRequest(
                "Anton",
                "anton@example.com",
                "password123",
                "password123",
                "+380961791111",
                null
        );
        var user = User.builder()
                .email("anton@example.com")
                .userRole(UserRole.CUSTOMER)
                .tokenVersion(0)
                .build();
        var userResponse = new UserResponse(1L, "Anton", "anton@example.com", null, "+380961791111", UserRole.CUSTOMER, null, true);

        when(userService.create(request)).thenReturn(user);
        when(userMapper.toResponse(user)).thenReturn(userResponse);

        var result = authService.register(request);

        assertThat(result).isEqualTo(userResponse);
        verifyNoInteractions(jwtUtil);
        verify(tokenService).createVerificationToken(user);
    }

    @Test
    void shouldExchangeOAuth2Code() {
        var user = User.builder()
                .email("anton@example.com")
                .userRole(UserRole.CUSTOMER)
                .tokenVersion(0)
                .build();
        var userResponse = new UserResponse(1L, "Anton", "anton@example.com", null, "+380961791111", UserRole.CUSTOMER, null, true);

        when(oAuth2ExchangeCodeService.consume("valid-code")).thenReturn(Optional.of("anton@example.com"));
        when(userRepository.findByEmail("anton@example.com")).thenReturn(Optional.of(user));
        when(jwtUtil.generateToken("anton@example.com", "CUSTOMER", 0)).thenReturn("jwt-token");
        when(userMapper.toResponse(user)).thenReturn(userResponse);

        var result = authService.exchangeOAuth2Code("valid-code");

        assertThat(result.token()).isEqualTo("jwt-token");
    }

    @Test
    void shouldThrowWhenExchangeCodeInvalidOrExpired() {
        when(oAuth2ExchangeCodeService.consume("bad-code")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.exchangeOAuth2Code("bad-code"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Invalid or expired code");
    }

    @Test
    void shouldBlacklistTokenOnLogout() {
        var expiration = new Date(System.currentTimeMillis() + 60_000);
        var payload = new JwtUtil.JwtPayload("anton@example.com", 0, "jti-123", expiration);
        when(jwtUtil.parseToken("token123")).thenReturn(payload);

        authService.logout("token123");

        verify(jwtBlacklistService).blacklist(eq("jti-123"), any(Duration.class));
    }

    @Test
    void shouldDoNothingOnLogoutWhenTokenIsNull() {
        authService.logout(null);

        verifyNoInteractions(jwtBlacklistService);
    }

    @Test
    void shouldDoNothingOnLogoutWhenTokenIsInvalid() {
        when(jwtUtil.parseToken("bad-token")).thenReturn(null);

        authService.logout("bad-token");

        verifyNoInteractions(jwtBlacklistService);
    }
}