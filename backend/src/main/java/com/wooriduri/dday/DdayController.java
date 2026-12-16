package com.wooriduri.dday;

import com.wooriduri.common.CurrentUser;
import com.wooriduri.common.ErrorResponses;
import com.wooriduri.dday.dto.Dday;
import com.wooriduri.dday.dto.SetStartedOnRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(produces = "application/json")
class DdayController {

    private final DdayService ddayService;

    DdayController(DdayService ddayService) {
        this.ddayService = ddayService;
    }

    /** D-day AC-1, 8, 9, 11 */
    @PutMapping(path = "/couple/started-on", consumes = "application/json")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    Dday setStartedOn(@AuthenticationPrincipal Jwt jwt, @RequestBody SetStartedOnRequest request) {
        return ddayService.setStartedOn(CurrentUser.id(jwt), request.startedOn());
    }

    /** D-day AC-2~7, 10, 11 */
    @GetMapping("/dday")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    Dday get(@AuthenticationPrincipal Jwt jwt) {
        return ddayService.get(CurrentUser.id(jwt));
    }
}
