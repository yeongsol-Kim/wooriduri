package com.wooriduri.account;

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
    AuthResponse createGuest(@RequestBody CreateGuestRequest request) {
        return accountService.createGuest(request.nickname());
    }

    /** 계정 AC-5, 6 */
    @PostMapping(path = "/refresh", consumes = "application/json")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    TokenPair refresh(@RequestBody RefreshRequest request) {
        return tokenService.refresh(request.refreshToken());
    }
}
