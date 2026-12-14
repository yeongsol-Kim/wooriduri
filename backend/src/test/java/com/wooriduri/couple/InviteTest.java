package com.wooriduri.couple;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.CoupleFixture.Invite;
import com.wooriduri.support.IntegrationTest;

class InviteTest extends IntegrationTest {

    private CoupleFixture fixture;

    @BeforeEach
    void setUpFixture() {
        fixture = new CoupleFixture(api, jdbc);
    }

    @Test
    @DisplayName("[account-couple AC-8] 커플이 아닌 사람이 초대를 만들면 6자리 코드와 링크를 받고 24시간 유효하다")
    void createInvite() {
        Guest minji = fixture.guest("민지");

        Response response = fixture.createInvite(minji, CoupleFixture.SEOUL);

        assertThat(response.status()).isEqualTo(201);
        assertThat(response.text("code")).matches("^\\d{6}$");
        assertThat(response.text("link")).isNotBlank();
        assertThat(response.text("expiresAt")).isEqualTo(clock.instant().plus(Duration.ofHours(24)).toString());
    }

    @Test
    @DisplayName("[account-couple AC-8] 내가 만든 유효한 초대를 다시 볼 수 있다")
    void getCurrentInvite() {
        Guest minji = fixture.guest("민지");
        Invite invite = fixture.invite(minji);

        Response response = api.get("/invites/current", minji.token());

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.text("code")).isEqualTo(invite.code());
        assertThat(response.text("link")).isEqualTo(invite.link());
    }

    @Test
    @DisplayName("[account-couple AC-8] 유효한 초대가 없으면 내 초대 보기는 404다")
    void noCurrentInvite() {
        Guest minji = fixture.guest("민지");

        Response response = api.get("/invites/current", minji.token());

        assertThat(response.status()).isEqualTo(404);
        assertThat(response.text("code")).isEqualTo("NOT_FOUND");
    }

    @Test
    @DisplayName("[account-couple AC-8] 24시간이 지난 초대는 내 초대 보기에 나오지 않는다")
    void expiredInviteIsNotCurrent() {
        Guest minji = fixture.guest("민지");
        fixture.invite(minji);
        clock.advance(Duration.ofHours(24).plusSeconds(1));
        minji = fixture.refresh(minji);

        Response response = api.get("/invites/current", minji.token());

        assertThat(response.status()).isEqualTo(404);
    }

    @Test
    @DisplayName("[account-couple AC-8] 새 초대를 만들면 이전 초대는 무효가 된다")
    void newInviteRevokesPrevious() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite first = fixture.invite(minji);
        Invite second = fixture.invite(minji);

        assertThat(api.get("/invites/current", minji.token()).text("code")).isEqualTo(second.code());
        Response byOldCode = fixture.connectWithCode(junho, first.code());
        assertThat(byOldCode.status()).isEqualTo(404);
        assertThat(byOldCode.text("code")).isEqualTo("INVITE_INVALID");
        Response byOldLink = fixture.connectWithLink(junho, first.linkToken());
        assertThat(byOldLink.status()).isEqualTo(404);
        assertThat(byOldLink.text("code")).isEqualTo("INVITE_INVALID");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "Seoul", "Mars/Olympus", "+09:00"})
    @DisplayName("[account-couple AC-8] 초대의 시간대가 IANA 시간대 이름이 아니면 400이다")
    void invalidTimezoneIsRejected(String timezone) {
        Guest minji = fixture.guest("민지");

        Response response = fixture.createInvite(minji, timezone);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(response.node("fieldErrors").get(0).get("field").asString()).isEqualTo("timezone");
    }

    @Test
    @DisplayName("[account-couple AC-8] 시간대 없이 초대를 만들면 400이다")
    void missingTimezoneIsRejected() {
        Guest minji = fixture.guest("민지");

        Response response = api.post("/invites", Map.of(), minji.token());

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
    }

    @Test
    @DisplayName("[account-couple AC-9] 이미 커플인 사람이 초대를 만들면 409 ALREADY_IN_COUPLE이다")
    void coupleCannotCreateInvite() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);

        Response response = fixture.createInvite(minji, CoupleFixture.SEOUL);

        assertThat(response.status()).isEqualTo(409);
        assertThat(response.text("code")).isEqualTo("ALREADY_IN_COUPLE");
    }

    @Test
    @DisplayName("[account-couple AC-11] 링크로 연 초대는 초대한 사람의 닉네임과 태그, 만료 시각을 보여준다")
    void previewInviteByLink() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite invite = fixture.invite(minji);

        Response response = api.get("/invites/by-link/" + invite.linkToken(), junho.token());

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.text("inviter", "nickname")).isEqualTo("민지");
        assertThat(response.text("inviter", "tag")).isEqualTo(minji.tag());
        assertThat(response.text("expiresAt")).isEqualTo(clock.instant().plus(Duration.ofHours(24)).toString());
    }

    @Test
    @DisplayName("[account-couple AC-13] 만료된 초대를 링크로 열면 410 INVITE_EXPIRED다")
    void previewExpiredInvite() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite invite = fixture.invite(minji);
        clock.advance(Duration.ofHours(24).plusSeconds(1));
        junho = fixture.refresh(junho);

        Response response = api.get("/invites/by-link/" + invite.linkToken(), junho.token());

        assertThat(response.status()).isEqualTo(410);
        assertThat(response.text("code")).isEqualTo("INVITE_EXPIRED");
    }

    @Test
    @DisplayName("[account-couple AC-14] 무효가 됐거나 없는 초대를 링크로 열면 404 INVITE_INVALID다")
    void previewRevokedOrUnknownInvite() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Invite revoked = fixture.invite(minji);
        fixture.invite(minji);

        Response byRevoked = api.get("/invites/by-link/" + revoked.linkToken(), junho.token());
        Response byUnknown = api.get("/invites/by-link/no-such-link-token", junho.token());

        assertThat(byRevoked.status()).isEqualTo(404);
        assertThat(byRevoked.text("code")).isEqualTo("INVITE_INVALID");
        assertThat(byUnknown.status()).isEqualTo(404);
        assertThat(byUnknown.text("code")).isEqualTo("INVITE_INVALID");
    }
}
