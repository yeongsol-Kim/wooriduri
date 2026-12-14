package com.wooriduri.couple;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorCode;

import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;

/**
 * 초대 안내 웹 페이지 W-01 (계정 AC-12). 초대 링크를 브라우저로 열면 HTML로 답한다. 로그인 없이 연다.
 * 에러도 JSON Problem이 아니라 안내 페이지다(만료 410, 쓸 수 없음 404).
 */
@RestController
class InviteWebController {

    private static final MediaType HTML = new MediaType(MediaType.TEXT_HTML, StandardCharsets.UTF_8);
    private static final String CLOSED_PAGE_POLICY =
            "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

    private final InviteService inviteService;
    private final InviteWebPage page;
    private final SecureRandom random = new SecureRandom();

    InviteWebController(InviteService inviteService, InviteWebPage page) {
        this.inviteService = inviteService;
        this.page = page;
    }

    @GetMapping(path = "/i/{linkToken}", produces = MediaType.TEXT_HTML_VALUE)
    @ApiResponse(responseCode = "200", description = "초대 안내 페이지",
            content = @Content(mediaType = MediaType.TEXT_HTML_VALUE, schema = @Schema(type = "string")))
    @ApiResponse(responseCode = "404", description = "쓸 수 없는 초대라는 안내 페이지",
            content = @Content(mediaType = MediaType.TEXT_HTML_VALUE, schema = @Schema(type = "string")))
    @ApiResponse(responseCode = "410", description = "만료된 초대라는 안내 페이지",
            content = @Content(mediaType = MediaType.TEXT_HTML_VALUE, schema = @Schema(type = "string")))
    ResponseEntity<String> invitePage(@PathVariable String linkToken) {
        InviteWebView view;
        try {
            view = inviteService.webView(linkToken);
        } catch (ApiException e) {
            boolean expired = e.code() == ErrorCode.INVITE_EXPIRED;
            return respond(expired ? HttpStatus.GONE : HttpStatus.NOT_FOUND, CLOSED_PAGE_POLICY,
                    expired ? page.expired() : page.invalid());
        }
        String nonce = nonce();
        String policy = "default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-" + nonce + "'; "
                + "base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
        return respond(HttpStatus.OK, policy, page.invite(view, nonce));
    }

    private static ResponseEntity<String> respond(HttpStatus status, String policy, String html) {
        return ResponseEntity.status(status)
                .contentType(HTML)
                .cacheControl(CacheControl.noStore())
                .header("X-Robots-Tag", "noindex, nofollow")
                .header("Referrer-Policy", "no-referrer")
                .header("Content-Security-Policy", policy)
                .body(html);
    }

    private String nonce() {
        byte[] bytes = new byte[16];
        random.nextBytes(bytes);
        return Base64.getEncoder().encodeToString(bytes);
    }
}
