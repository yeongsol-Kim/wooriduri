package com.wooriduri.freetime;

import com.wooriduri.common.CurrentUser;
import com.wooriduri.common.ErrorResponses;
import com.wooriduri.freetime.dto.FreeTimeWeek;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(produces = "application/json")
class FreeTimeController {

    private final FreeTimeService freeTimeService;

    FreeTimeController(FreeTimeService freeTimeService) {
        this.freeTimeService = freeTimeService;
    }

    /**
     * 만날 시간 찾기 AC-1~15. weekOffset은 문자열로 받아 서비스에서 정수로 바꾼다. 정수가 아니어도 Problem 형식의 400이 되게 하기 위해서다.
     */
    @GetMapping("/free-time")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    FreeTimeWeek get(
            @AuthenticationPrincipal Jwt jwt,
            @Parameter(description = "0은 이번 주, 1은 다음 주, … 4까지",
                    schema = @Schema(type = "integer", defaultValue = "0"))
            @RequestParam(required = false) String weekOffset) {
        return freeTimeService.week(CurrentUser.id(jwt), weekOffset);
    }
}
