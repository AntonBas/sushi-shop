package com.sushishop.token;

import com.sushishop.user.PasswordChangedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class RecoveryTokenRevocationListener {

    private final TokenService tokenService;

    @EventListener
    public void onPasswordChanged(PasswordChangedEvent event) {
        tokenService.invalidateAccountRecoveryTokens(event.userId());
    }
}
