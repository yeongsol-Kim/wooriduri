package com.wooriduri.couple;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.wooriduri.support.IntegrationTest;

import tools.jackson.databind.JsonNode;

/**
 * 초대 링크가 앱을 바로 열게 하는 파일(계정 AC-11, 아키텍처 7장).
 * 값이 설정되지 않았을 때는 {@link AppLinkFilesNotConfiguredTest}가 본다.
 */
@TestPropertySource(properties = {
        "wooriduri.app-link.apple-team-id= ABCDE12345 ",
        "wooriduri.app-link.android-cert-fingerprints=" + AppLinkFilesTest.UPLOAD_KEY + ", " + AppLinkFilesTest.PLAY_KEY
})
class AppLinkFilesTest extends IntegrationTest {

    static final String UPLOAD_KEY =
            "00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF";
    static final String PLAY_KEY =
            "FF:EE:DD:CC:BB:AA:99:88:77:66:55:44:33:22:11:00:FF:EE:DD:CC:BB:AA:99:88:77:66:55:44:33:22:11:00";

    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    @DisplayName("[account-couple AC-11] iOS가 읽는 파일은 로그인 없이 열리고, 우리 앱으로 초대 링크만 열게 한다")
    void appleFileOpensOnlyInviteLinks() throws Exception {
        HttpResponse<String> response = get("/.well-known/apple-app-site-association");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(contentType(response)).startsWith("application/json");
        JsonNode details = jsonMapper.readTree(response.body()).path("applinks").path("details");
        assertThat(details.size()).isEqualTo(1);
        assertThat(texts(details.get(0).path("appIDs"))).containsExactly("ABCDE12345.com.wooriduri.app");
        assertThat(details.get(0).path("components").size()).isEqualTo(1);
        assertThat(details.get(0).path("components").get(0).path("/").asString()).isEqualTo("/i/*");
    }

    @Test
    @DisplayName("[account-couple AC-11] Android가 읽는 파일은 로그인 없이 열리고, 설정한 서명 지문을 모두 담는다")
    void androidFileHasEveryFingerprint() throws Exception {
        HttpResponse<String> response = get("/.well-known/assetlinks.json");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(contentType(response)).startsWith("application/json");
        JsonNode statements = jsonMapper.readTree(response.body());
        assertThat(statements.size()).isEqualTo(1);
        assertThat(texts(statements.get(0).path("relation")))
                .containsExactly("delegate_permission/common.handle_all_urls");
        JsonNode target = statements.get(0).path("target");
        assertThat(target.path("namespace").asString()).isEqualTo("android_app");
        assertThat(target.path("package_name").asString()).isEqualTo("com.wooriduri.app");
        assertThat(texts(target.path("sha256_cert_fingerprints"))).containsExactly(UPLOAD_KEY, PLAY_KEY);
    }

    private static List<String> texts(JsonNode array) {
        return array.valueStream().map(JsonNode::asString).toList();
    }

    private static String contentType(HttpResponse<String> response) {
        return response.headers().firstValue("Content-Type").orElse("");
    }

    private HttpResponse<String> get(String path) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET().build(),
                HttpResponse.BodyHandlers.ofString());
    }
}
