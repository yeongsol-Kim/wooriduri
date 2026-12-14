package com.wooriduri.couple;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.wooriduri.account.dto.CoupleResponse;
import com.wooriduri.common.CurrentUser;
import com.wooriduri.common.ErrorResponses;
import com.wooriduri.couple.dto.ConnectRequest;

@RestController
@RequestMapping(path = "/couple", produces = "application/json")
class CoupleController {

    private final CoupleService coupleService;

    CoupleController(CoupleService coupleService) {
        this.coupleService = coupleService;
    }

    /** 계정 AC-23: 커플이 아니면 409 COUPLE_REQUIRED */
    @GetMapping
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    CoupleResponse get(@AuthenticationPrincipal Jwt jwt) {
        return coupleService.getCouple(CurrentUser.id(jwt));
    }

    /** 계정 AC-19: 둘 다 즉시 커플이 아니게 되고, 커플 데이터는 30일 보관 */
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    void dissolve(@AuthenticationPrincipal Jwt jwt) {
        coupleService.dissolve(CurrentUser.id(jwt));
    }

    /** 계정 AC-10~18, 20 */
    @PostMapping(path = "/connect", consumes = "application/json")
    @ResponseStatus(HttpStatus.CREATED)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.NotFound
    @ErrorResponses.Conflict
    @ErrorResponses.Gone
    @ErrorResponses.TooManyRequests
    CoupleResponse connect(@AuthenticationPrincipal Jwt jwt, @RequestBody ConnectRequest request) {
        return coupleService.connect(CurrentUser.id(jwt), request.code(), request.linkToken());
    }
}
