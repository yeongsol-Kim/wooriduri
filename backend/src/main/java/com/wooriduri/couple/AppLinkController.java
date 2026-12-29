package com.wooriduri.couple;

import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.wooriduri.common.ApiException;
import com.wooriduri.common.ErrorResponses;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;

/**
 * 초대 링크가 앱을 바로 열게 하는 파일 (계정 AC-11, 아키텍처 7장). 휴대폰이 앱을 설치할 때 읽어, 이 도메인과 앱의 주인이 같은지 본다.
 *
 * <p>앱 쪽 짝은 {@code app/app.json}의 {@code associatedDomains}(iOS)와 {@code intentFilters}(Android)다.
 * 서명 값이 설정되지 않았으면 404로 답한다. 틀린 파일을 주면 휴대폰과 Apple이 그 내용을 한동안 기억한다.
 */
@RestController
class AppLinkController {

    /** app.json의 {@code bundleIdentifier}, {@code package}와 같아야 한다. */
    private static final String APP_ID = "com.wooriduri.app";

    private final String appleTeamId;
    private final List<String> androidCertFingerprints;

    AppLinkController(@Value("${wooriduri.app-link.apple-team-id:}") String appleTeamId,
            @Value("${wooriduri.app-link.android-cert-fingerprints:}") String androidCertFingerprints) {
        this.appleTeamId = appleTeamId.strip();
        this.androidCertFingerprints = Stream.of(androidCertFingerprints.split(","))
                .map(String::strip)
                .filter(fingerprint -> !fingerprint.isEmpty())
                .toList();
    }

    /** 초대 링크({@code /i/*})만 앱으로 연다. 약관 같은 웹 페이지는 브라우저로 열린다. */
    @GetMapping(path = "/.well-known/apple-app-site-association", produces = MediaType.APPLICATION_JSON_VALUE)
    @ApiResponse(responseCode = "200", description = "앱과 도메인을 잇는 정보. 모양은 Apple이 정한다",
            content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE, schema = @Schema(type = "object")))
    @ErrorResponses.NotFound
    Map<String, Object> appleAppSiteAssociation() {
        if (appleTeamId.isEmpty()) {
            throw ApiException.notFound();
        }
        return Map.of("applinks", Map.of("details", List.of(Map.of(
                "appIDs", List.of(appleTeamId + "." + APP_ID),
                "components", List.of(Map.of("/", "/i/*"))))));
    }

    @GetMapping(path = "/.well-known/assetlinks.json", produces = MediaType.APPLICATION_JSON_VALUE)
    @ApiResponse(responseCode = "200", description = "앱과 도메인을 잇는 정보. 모양은 Google이 정한다",
            content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                    array = @ArraySchema(schema = @Schema(type = "object"))))
    @ErrorResponses.NotFound
    List<Map<String, Object>> assetLinks() {
        if (androidCertFingerprints.isEmpty()) {
            throw ApiException.notFound();
        }
        return List.of(Map.of(
                "relation", List.of("delegate_permission/common.handle_all_urls"),
                "target", Map.of(
                        "namespace", "android_app",
                        "package_name", APP_ID,
                        "sha256_cert_fingerprints", androidCertFingerprints)));
    }
}
