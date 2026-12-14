package com.wooriduri.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.wooriduri.couple.CoupleArchiveCleanup;
import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.CoupleFixture.Invite;
import com.wooriduri.support.IntegrationTest;

class WithdrawalTest extends IntegrationTest {

    @Autowired
    private CoupleArchiveCleanup archiveCleanup;

    private CoupleFixture fixture;

    @BeforeEach
    void setUpFixture() {
        fixture = new CoupleFixture(api, jdbc);
    }

    private Response withdraw(Guest guest) {
        return api.delete("/me", guest.token());
    }

    private boolean exists(Guest guest) {
        return jdbc.queryForObject("SELECT count(*) FROM users WHERE id = ?", Integer.class, guest.id()) == 1;
    }

    private long coupleIdOf(Guest member) {
        return jdbc.queryForObject("SELECT couple_id FROM users WHERE id = ?", Long.class, member.id());
    }

    private int coupleRows(long coupleId) {
        return jdbc.queryForObject("SELECT count(*) FROM couple WHERE id = ?", Integer.class, coupleId);
    }

    @Test
    @DisplayName("[account-couple AC-27] 커플인 사람이 탈퇴하면 그 계정이 즉시 삭제되고 커플은 해제된다")
    void withdrawingDeletesAccountAndDissolvesCouple() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);

        Response response = withdraw(minji);

        assertThat(response.status()).isEqualTo(204);
        assertThat(exists(minji)).isFalse();
        assertThat(exists(junho)).isTrue();
        Response junhoCouple = api.get("/couple", junho.token());
        assertThat(junhoCouple.status()).isEqualTo(409);
        assertThat(junhoCouple.text("code")).isEqualTo("COUPLE_REQUIRED");
        Response junhoMe = api.get("/me", junho.token());
        assertThat(junhoMe.status()).isEqualTo(200);
        assertThat(junhoMe.node("couple").isNull()).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-27] 상대가 탈퇴해 커플이 해제되면 남은 사람은 바로 새 초대를 만들 수 있다")
    void partnerCanInviteAfterWithdrawal() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        withdraw(minji);

        assertThat(fixture.createInvite(junho, CoupleFixture.SEOUL).status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[account-couple AC-27] 탈퇴로 해제된 커플 데이터는 30일 보관한 뒤 정리 작업이 삭제한다")
    void coupleArchiveIsKeptThirtyDaysAfterWithdrawal() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        long coupleId = coupleIdOf(minji);
        withdraw(minji);

        clock.advance(Duration.ofDays(30).minusSeconds(1));
        archiveCleanup.run();
        assertThat(coupleRows(coupleId)).isEqualTo(1);

        clock.advance(Duration.ofSeconds(2));
        archiveCleanup.run();
        assertThat(coupleRows(coupleId)).isZero();
    }

    @Test
    @DisplayName("[account-couple AC-27] 커플이 아닌 사람이 탈퇴하면 계정과 리프레시 토큰, 초대가 즉시 삭제된다")
    void withdrawingWithoutCoupleDeletesEverything() {
        Guest minji = fixture.guest("민지");
        Invite invite = fixture.invite(minji);

        Response response = withdraw(minji);

        assertThat(response.status()).isEqualTo(204);
        assertThat(exists(minji)).isFalse();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM refresh_token WHERE user_id = ?", Integer.class,
                minji.id())).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM invite WHERE inviter_id = ?", Integer.class,
                minji.id())).isZero();
        Guest junho = fixture.guest("준호");
        assertThat(fixture.connectWithLink(junho, invite.linkToken()).status()).isEqualTo(404);
    }

    @Test
    @DisplayName("[account-couple AC-27] 탈퇴한 뒤에는 남은 액세스 토큰과 리프레시 토큰으로 접근할 수 없다")
    void tokensStopWorkingAfterWithdrawal() {
        Guest minji = fixture.guest("민지");
        withdraw(minji);

        Response me = api.get("/me", minji.token());
        Response refresh = api.post("/auth/refresh", Map.of("refreshToken", minji.refreshToken()), null);

        assertThat(me.status()).isEqualTo(401);
        assertThat(me.text("code")).isEqualTo("UNAUTHORIZED");
        assertThat(refresh.status()).isEqualTo(401);
    }

    @Test
    @DisplayName("[account-couple AC-27] 이미 탈퇴한 토큰으로 다시 탈퇴하면 401이다")
    void withdrawingTwiceIsUnauthorized() {
        Guest minji = fixture.guest("민지");
        withdraw(minji);

        Response response = withdraw(minji);

        assertThat(response.status()).isEqualTo(401);
    }
}
