package com.wooriduri.couple;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.wooriduri.common.CurrentUser;
import com.wooriduri.common.ErrorResponses;
import com.wooriduri.couple.dto.CreateInviteRequest;
import com.wooriduri.couple.dto.InvitePreview;
import com.wooriduri.couple.dto.InviteResponse;

@RestController
@RequestMapping(path = "/invites", produces = "application/json")
class InviteController {

    private final InviteService inviteService;

    InviteController(InviteService inviteService) {
        this.inviteService = inviteService;
    }

    /** 계정 AC-8, 9 */
    @PostMapping(consumes = "application/json")
    @ResponseStatus(HttpStatus.CREATED)
    @ErrorResponses.BadRequest
    @ErrorResponses.Unauthorized
    @ErrorResponses.Conflict
    InviteResponse create(@AuthenticationPrincipal Jwt jwt, @RequestBody CreateInviteRequest request) {
        return inviteService.create(CurrentUser.id(jwt), request.timezone());
    }

    @GetMapping("/current")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    @ErrorResponses.NotFound
    InviteResponse current(@AuthenticationPrincipal Jwt jwt) {
        return inviteService.current(CurrentUser.id(jwt));
    }

    /** 계정 AC-11, 11-1 */
    @GetMapping("/by-link/{linkToken}")
    @ResponseStatus(HttpStatus.OK)
    @ErrorResponses.Unauthorized
    @ErrorResponses.NotFound
    @ErrorResponses.Gone
    InvitePreview byLink(@AuthenticationPrincipal Jwt jwt, @PathVariable String linkToken) {
        CurrentUser.id(jwt);
        return inviteService.preview(linkToken);
    }
}
