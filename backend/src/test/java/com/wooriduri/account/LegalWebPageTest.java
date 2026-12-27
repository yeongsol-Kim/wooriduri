package com.wooriduri.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.wooriduri.support.IntegrationTest;

/**
 * 약관 웹 페이지 P-07 (계정 AC-29). 앱 설정(AC-30), 닉네임 화면 안내(AC-31), 스토어가 이 주소를 연다.
 */
class LegalWebPageTest extends IntegrationTest {

    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    @DisplayName("[account-couple AC-29] 로그인 없이 /terms를 열면 이용약관 HTML 페이지가 보이고, 만 14세 이상만 쓸 수 있다고 적혀 있다")
    void termsPageWithoutLogin() {
        HttpResponse<String> page = open("/terms");

        assertThat(page.statusCode()).isEqualTo(200);
        assertThat(page.headers().firstValue("Content-Type").orElse("")).startsWith("text/html").contains("UTF-8");
        assertThat(page.body())
                .contains("<title>우리두리 이용약관</title>")
                .contains("만 14세 이상")
                .contains("href=\"/privacy\"");
    }

    @Test
    @DisplayName("[account-couple AC-29] 로그인 없이 /privacy를 열면 개인정보처리방침 HTML 페이지가 보인다")
    void privacyPageWithoutLogin() {
        HttpResponse<String> page = open("/privacy");

        assertThat(page.statusCode()).isEqualTo(200);
        assertThat(page.headers().firstValue("Content-Type").orElse("")).startsWith("text/html").contains("UTF-8");
        assertThat(page.body())
                .contains("<title>우리두리 개인정보처리방침</title>")
                .contains("개인정보 보호책임자")
                .contains("href=\"/terms\"");
    }

    private HttpResponse<String> open(String path) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                    .header("Accept", "text/html")
                    .GET()
                    .build();
            return http.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (Exception e) {
            throw new IllegalStateException("GET " + path + " 요청 실패", e);
        }
    }
}
