package com.wooriduri.couple;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * 초대 안내 웹 페이지 W-01 (계정 AC-12)의 HTML을 서버 없이 본다.
 * 스토어 주소 설정과 HTML 이스케이프처럼 통합 테스트에서 바꾸기 어려운 경우를 다룬다.
 */
class InviteWebPageTemplateTest {

    private static final InviteWebView MINJI = new InviteWebView(
            "민지", "4821", "381204", Instant.parse("2026-12-15T14:34:00Z"), "Asia/Seoul", "Xk3pQ9");

    @Test
    @DisplayName("[account-couple AC-12] 스토어 주소가 있으면 스토어 링크가 보이고 '곧'은 보이지 않는다")
    void showsStoreLinks() {
        InviteWebPage page = new InviteWebPage("https://play.google.com/store/apps/details?id=app.wooriduri",
                "https://apps.apple.com/app/id123");

        String html = page.invite(MINJI, "nonce");

        assertThat(html)
                .contains("href=\"https://play.google.com/store/apps/details?id=app.wooriduri\"")
                .contains("href=\"https://apps.apple.com/app/id123\"")
                .contains("Google Play에서 받기")
                .contains("App Store에서 받기")
                .doesNotContain("곧 스토어에 올라와요");
    }

    @Test
    @DisplayName("[account-couple AC-12] 한쪽 스토어 주소만 있으면 그 스토어 링크만 보인다")
    void showsOnlyConfiguredStore() {
        InviteWebPage page = new InviteWebPage("https://play.google.com/apps/testing/app.wooriduri", "");

        String html = page.invite(MINJI, "nonce");

        assertThat(html)
                .contains("Google Play에서 받기")
                .doesNotContain("App Store에서 받기")
                .doesNotContain("곧 스토어에 올라와요");
    }

    @Test
    @DisplayName("[account-couple AC-12] 초대 페이지는 코드와 만료 시각, 초대한 사람을 보인다")
    void showsCodeExpiryAndInviter() {
        String html = new InviteWebPage("", "").invite(MINJI, "nonce");

        assertThat(html)
                .contains("민지#4821")
                .contains("381204")
                .contains("12월 15일 오후 11:34까지 쓸 수 있어요")
                .contains("<script nonce=\"nonce\">");
    }

    @Test
    @DisplayName("[account-couple AC-12] 닉네임과 스토어 주소는 HTML로 해석되지 않게 이스케이프한다")
    void escapesUserAndConfiguredValues() {
        InviteWebView attacker = new InviteWebView(
                "<img src=x onerror=alert(1)>", "0001", "381204", MINJI.expiresAt(), "Asia/Seoul", "Xk3pQ9");
        InviteWebPage page = new InviteWebPage("https://example.com/\"><script>alert(2)</script>", "");

        String html = page.invite(attacker, "nonce");

        assertThat(html)
                .doesNotContain("<img src=x onerror=alert(1)>")
                .contains("&lt;img src=x onerror=alert(1)&gt;")
                .doesNotContain("<script>alert(2)</script>");
    }

    @Test
    @DisplayName("[account-couple AC-13] 만료 안내 페이지에는 스크립트가 없다")
    void expiredPageHasNoScript() {
        assertThat(new InviteWebPage("", "").expired()).contains("만료된 초대예요").doesNotContain("<script");
    }

    @Test
    @DisplayName("[account-couple AC-14] 쓸 수 없는 초대 안내 페이지에는 스크립트가 없다")
    void invalidPageHasNoScript() {
        assertThat(new InviteWebPage("", "").invalid()).contains("쓸 수 없는 초대예요").doesNotContain("<script");
    }
}
