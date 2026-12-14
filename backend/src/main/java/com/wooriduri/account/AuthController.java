package com.wooriduri.account;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.wooriduri.account.dto.AuthResponse;
import com.wooriduri.account.dto.CreateGuestRequest;
import com.wooriduri.account.dto.RefreshRequest;
import com.wooriduri.account.dto.TokenPair;
import com.wooriduri.common.ErrorResponses;

@RestController
@RequestMapping(path = "/auth", produces = "application/json")
class AuthController {

    private final AccountService accountService;
    private final TokenService tokenService;

    AuthController(AccountService accountService, TokenService tokenService) {
        this.accountService = accountService;
        this.tokenService = tokenService;
    }

    /** 계정 AC-1~4 */
    @PostMapping(path = "/guest", consumes = "application/json")
    @ResponseStatus(HttpStatus.CREATED)
    @ErrorResponses.BadRequest
    @ErrorResponses.TooManyRequests
    AuthResponse createGuest(@RequestBody CreateGuestRequest request, HttpServletRequest httpRequest) {
        // Caddy 뒤에서 실제 클라이언트 IP는 server.forward-headers-strategy가 getRemoteAddr()로 넘겨준다(ADR-0007).
        // X-Forwarded-For를 직접 읽지 않는다. 그러면 IP를 속여 제한을 피할 수 있다.
        return accountService.createGuest(request.nickname(), httpRequest.getRemoteAddr());
    }

    /** 계정 AC-5, 6 */
    @PostMapping(path = "/refresh", consumes = "application/json")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    TokenPair refresh(@RequestBody RefreshRequest request) {
        return tokenService.refresh(request.refreshToken());
    }
}
