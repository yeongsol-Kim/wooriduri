package com.wooriduri.account;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.wooriduri.account.dto.MeResponse;
import com.wooriduri.account.dto.SetCharacterRequest;
import com.wooriduri.account.dto.UpdateMeRequest;
import com.wooriduri.common.CurrentUser;
import com.wooriduri.common.ErrorResponses;

@RestController
@RequestMapping(path = "/me", produces = "application/json")
class MeController {

    private final AccountService accountService;

    MeController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    MeResponse getMe(@AuthenticationPrincipal Jwt jwt) {
        return accountService.getMe(CurrentUser.id(jwt));
    }

    /** 계정 AC-7, 7-1 */
    @PatchMapping(consumes = "application/json")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    MeResponse updateMe(@AuthenticationPrincipal Jwt jwt, @RequestBody UpdateMeRequest request) {
        return accountService.rename(CurrentUser.id(jwt), request.nickname());
    }

    /** 계정 AC-34, 35 */
    @PutMapping(path = "/character", consumes = "application/json")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    MeResponse setCharacter(@AuthenticationPrincipal Jwt jwt, @RequestBody SetCharacterRequest request) {
        return accountService.changeHairStyle(CurrentUser.id(jwt), request.hairStyle());
    }

    /** 계정 AC-27 */
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @ErrorResponses.Unauthorized
    void withdraw(@AuthenticationPrincipal Jwt jwt) {
        accountService.withdraw(CurrentUser.id(jwt));
    }
}
