package com.wooriduri.couple;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.CoupleFixture.Invite;
import com.wooriduri.support.IntegrationTest;

/**
 * 초대 안내 웹 페이지 W-01 (계정 AC-12). 초대 링크를 브라우저로 열면 서버가 HTML로 답한다.
 * 스토어 주소는 테스트 설정에서 비어 있다. 스토어 주소가 있을 때는 {@link InviteWebPageTemplateTest}가 본다.
 */
class InviteWebPageTest extends IntegrationTest {

    private final HttpClient http = HttpClient.newHttpClient();

    private CoupleFixture fixture;

    @BeforeEach
    void setUpFixture() {
        fixture = new CoupleFixture(api, jdbc);
    }

    @Test
    @DisplayName("[account-couple AC-12] 로그인 없이 초대 링크를 열면 초대한 사람과 초대 코드가 보이는 HTML 페이지다")
    void showsInviterAndCodeWithoutLogin() {
        Guest minji = fixture.guest("민지");
        Invite invite = fixture.invite(minji);

        Page page = open("/i/" + invite.linkToken());

        assertThat(page.status()).isEqualTo(200);
        assertThat(page.contentType()).startsWith("text/html").contains("UTF-8");
        assertThat(page.body())
                .contains("민지#" + minji.tag())
                .contains(invite.code());
    }

    @Test
    @DisplayName("[account-couple AC-12] 만료 시각은 초대를 만들 때 받은 시간대로 보인다")
    void showsExpiryInInviteTimezone() {
        Invite seoul = fixture.invite(fixture.guest("민지"));
        Response newYork = fixture.createInvite(fixture.guest("수진"), "America/New_York");
        String newYorkLink = newYork.text("link");

        // 지금은 2026-12-14T03:00Z, 초대는 24시간 뒤 2026-12-15T03:00Z에 만료된다
        assertThat(open("/i/" + seoul.linkToken()).body()).contains("12월 15일 오후 12:00까지 쓸 수 있어요");
        assertThat(open("/i/" + newYorkLink.substring(newYorkLink.lastIndexOf('/') + 1)).body())
                .contains("12월 14일 오후 10:00까지 쓸 수 있어요");
    }

    @Test
    @DisplayName("[account-couple AC-12] 앱이 있는 사람을 위해 앱에서 여는 링크가 있다")
    void hasOpenInAppLink() {
        Invite invite = fixture.invite(fixture.guest("민지"));

        Page page = open("/i/" + invite.linkToken());

        assertThat(page.body()).contains("href=\"wooriduri://i/" + invite.linkToken() + "\"");
    }

    @Test
    @DisplayName("[account-couple AC-12] 스토어 주소가 설정되지 않았으면 곧 스토어에 올라온다고 보인다")
    void showsComingSoonWithoutStoreUrls() {
        Invite invite = fixture.invite(fixture.guest("민지"));

        Page page = open("/i/" + invite.linkToken());

        assertThat(page.body())
                .contains("곧 스토어에 올라와요")
                .doesNotContain("Google Play에서 받기")
                .doesNotContain("App Store에서 받기");
    }

    @Test
    @DisplayName("[account-couple AC-12] 카카오톡 미리보기 정보에는 닉네임과 코드를 넣지 않는다")
    void previewMetaHasNoPersonalData() {
        Guest minji = fixture.guest("민지");
        Invite invite = fixture.invite(minji);

        String body = open("/i/" + invite.linkToken()).body();

        assertThat(body).contains("<meta property=\"og:title\" content=\"우리두리 초대장\">");
        String head = body.substring(0, body.indexOf("</head>"));
        assertThat(head).doesNotContain(invite.code()).doesNotContain("민지");
    }

    @Test
    @DisplayName("[account-couple AC-12] 페이지는 검색 엔진과 캐시에 남지 않고, 링크 값을 다른 사이트로 보내지 않는다")
    void protectiveHeaders() {
        Invite invite = fixture.invite(fixture.guest("민지"));

        Page page = open("/i/" + invite.linkToken());

        assertThat(page.header("Cache-Control")).contains("no-store");
        assertThat(page.header("X-Robots-Tag")).contains("noindex");
        assertThat(page.header("Referrer-Policy")).isEqualTo("no-referrer");
        assertThat(page.header("Content-Security-Policy")).contains("default-src 'none'");
    }

    @Test
    @DisplayName("[account-couple AC-13] 만료된 초대 링크를 열면 410이고 코드 없이 만료 안내를 보인다")
    void expiredInvitePage() {
        Invite invite = fixture.invite(fixture.guest("민지"));
        clock.advance(Duration.ofHours(24).plusSeconds(1));

        Page page = open("/i/" + invite.linkToken());

        assertThat(page.status()).isEqualTo(410);
        assertThat(page.contentType()).startsWith("text/html");
        assertThat(page.body())
                .contains("만료된 초대예요")
                .contains("새 초대를 부탁해 주세요")
                .doesNotContain(invite.code());
    }

    @Test
    @DisplayName("[account-couple AC-14] 이미 쓰였거나 무효가 됐거나 없는 초대 링크를 열면 404이고 코드 없이 안내를 보인다")
    void usedRevokedOrUnknownInvitePage() {
        Guest minji = fixture.guest("민지");
        Invite used = fixture.invite(minji);
        assertThat(fixture.connectWithCode(fixture.guest("준호"), used.code()).status()).isEqualTo(201);
        Guest suji = fixture.guest("수지");
        Invite revoked = fixture.invite(suji);
        fixture.invite(suji);

        for (String linkToken : new String[] {used.linkToken(), revoked.linkToken(), "no-such-link-token"}) {
            Page page = open("/i/" + linkToken);

            assertThat(page.status()).as(linkToken).isEqualTo(404);
            assertThat(page.contentType()).as(linkToken).startsWith("text/html");
            assertThat(page.body()).as(linkToken)
                    .contains("쓸 수 없는 초대예요")
                    .doesNotContain(used.code())
                    .doesNotContain(revoked.code());
        }
    }

    private Page open(String path) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                    .header("Accept", "text/html")
                    .GET()
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            return new Page(response);
        } catch (Exception e) {
            throw new IllegalStateException("GET " + path + " 요청 실패", e);
        }
    }

    private record Page(HttpResponse<String> response) {

        int status() {
            return response.statusCode();
        }

        String body() {
            return response.body();
        }

        String contentType() {
            return header("Content-Type");
        }

        String header(String name) {
            return response.headers().firstValue(name).orElse("");
        }
    }
}
