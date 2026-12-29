package com.wooriduri.account;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;

import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;

/**
 * 약관 웹 페이지 P-07 (계정 AC-29)과 웹 탈퇴 안내 W-02 (계정 AC-32). 로그인 없이 연다. 앱 설정(AC-30), 닉네임 화면 안내(AC-31), 스토어가 이 주소를 쓴다.
 * 내용은 {@code resources/web}의 HTML 그대로다. 채우는 값이 없다.
 */
@RestController
class LegalWebController {

    private static final MediaType HTML = new MediaType(MediaType.TEXT_HTML, StandardCharsets.UTF_8);
    private static final String POLICY =
            "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

    private final String terms;
    private final String privacy;
    private final String deleteAccount;

    LegalWebController() {
        String style = read("web/legal.css");
        this.terms = read("web/terms.html").replace("{{style}}", style);
        this.privacy = read("web/privacy.html").replace("{{style}}", style);
        this.deleteAccount = read("web/delete-account.html").replace("{{style}}", style);
    }

    @GetMapping(path = "/terms", produces = MediaType.TEXT_HTML_VALUE)
    @ApiResponse(responseCode = "200", description = "이용약관",
            content = @Content(mediaType = MediaType.TEXT_HTML_VALUE, schema = @Schema(type = "string")))
    ResponseEntity<String> terms() {
        return respond(terms);
    }

    @GetMapping(path = "/privacy", produces = MediaType.TEXT_HTML_VALUE)
    @ApiResponse(responseCode = "200", description = "개인정보처리방침",
            content = @Content(mediaType = MediaType.TEXT_HTML_VALUE, schema = @Schema(type = "string")))
    ResponseEntity<String> privacy() {
        return respond(privacy);
    }

    @GetMapping(path = "/delete-account", produces = MediaType.TEXT_HTML_VALUE)
    @ApiResponse(responseCode = "200", description = "웹 탈퇴 안내",
            content = @Content(mediaType = MediaType.TEXT_HTML_VALUE, schema = @Schema(type = "string")))
    ResponseEntity<String> deleteAccount() {
        return respond(deleteAccount);
    }

    private static ResponseEntity<String> respond(String html) {
        return ResponseEntity.ok()
                .contentType(HTML)
                .header("Content-Security-Policy", POLICY)
                .body(html);
    }

    private static String read(String path) {
        try {
            return new ClassPathResource(path).getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(path + "를 읽지 못했습니다", e);
        }
    }
}
