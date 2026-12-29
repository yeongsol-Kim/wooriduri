package com.wooriduri.account;

import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.IntegrationTest;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 웹 탈퇴 안내 W-02 (계정 AC-32). Google Play의 계정 삭제 주소로 넣는다. */
class DeleteAccountWebPageTest extends IntegrationTest {

    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    @DisplayName("[account-couple AC-32] 로그인 없이 /delete-account를 열면 앱에서 탈퇴하는 방법과 이메일로 요청하는 방법이 보인다")
    void howToDelete() throws Exception {
        HttpResponse<String> page = open();

        assertThat(page.statusCode()).isEqualTo(200);
        assertThat(page.headers().firstValue("Content-Type").orElse("")).startsWith("text/html").contains("UTF-8");
        assertThat(page.body())
                .contains("<title>울두리 회원 탈퇴와 데이터 삭제</title>")
                .contains("설정 &gt; 회원 탈퇴")
                .contains("href=\"mailto:")
                .contains("href=\"/privacy\"")
                .doesNotContain("{{");
    }

    @Test
    @DisplayName("[account-couple AC-32] 지워지는 데이터와 남는 기간, 본인 확인이 되어야 지운다는 것이 적혀 있다")
    void whatIsDeleted() throws Exception {
        assertThat(open().body())
                .contains("지워지는 것")
                .contains("7일 뒤")
                .contains("백업")
                .contains("본인만 아는 내용")
                .contains("확인되지 않으면 지우지 않습니다");
    }

    private HttpResponse<String> open() throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/delete-account"))
                .header("Accept", "text/html")
                .GET()
                .build();
        return http.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
