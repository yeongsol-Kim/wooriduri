package com.wooriduri.couple;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;

class CoupleDissolveTest extends IntegrationTest {

    /** 커플 데이터의 예. 아직 사귄 날 API가 없어서 DB에 직접 넣고, 커플 정보에서 돌아오는지 본다. */
    private static final String STARTED_ON = "2024-05-01";

    @Autowired
    private CoupleArchiveCleanup archiveCleanup;

    private CoupleFixture fixture;

    @BeforeEach
    void setUpFixture() {
        fixture = new CoupleFixture(api, jdbc);
    }

    private Response dissolve(Guest guest) {
        return api.delete("/couple", guest.token());
    }

    private void setStartedOn(Guest member) {
        jdbc.update("UPDATE couple SET started_on = ?::date WHERE id = (SELECT couple_id FROM users WHERE id = ?)",
                STARTED_ON, member.id());
    }

    private long coupleIdOf(Guest member) {
        return jdbc.queryForObject("SELECT couple_id FROM users WHERE id = ?", Long.class, member.id());
    }

    private int coupleRows(long coupleId) {
        return jdbc.queryForObject("SELECT count(*) FROM couple WHERE id = ?", Integer.class, coupleId);
    }

    @Test
    @DisplayName("[account-couple AC-19] 한 명이 연결을 해제하면 둘 다 즉시 커플 정보를 볼 수 없다")
    void dissolveHidesCoupleFromBoth() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);

        Response response = dissolve(junho);

        assertThat(response.status()).isEqualTo(204);
        for (Guest member : new Guest[] {minji, junho}) {
            Response couple = api.get("/couple", member.token());
            assertThat(couple.status()).isEqualTo(409);
            assertThat(couple.text("code")).isEqualTo("COUPLE_REQUIRED");
            assertThat(api.get("/me", member.token()).node("couple").isNull()).isTrue();
        }
    }

    @Test
    @DisplayName("[account-couple AC-19] 해제하면 둘 다 바로 새 초대를 만들 수 있다")
    void bothCanInviteRightAfterDissolving() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        dissolve(minji);

        assertThat(fixture.createInvite(minji, CoupleFixture.SEOUL).status()).isEqualTo(201);
        assertThat(fixture.createInvite(junho, CoupleFixture.SEOUL).status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[account-couple AC-19] 커플이 아닌 사람이 해제하면 409 COUPLE_REQUIRED다")
    void notCoupleCannotDissolve() {
        Guest minji = fixture.guest("민지");

        Response response = dissolve(minji);

        assertThat(response.status()).isEqualTo(409);
        assertThat(response.text("code")).isEqualTo("COUPLE_REQUIRED");
    }

    @Test
    @DisplayName("[account-couple AC-19] 해제한 커플 데이터는 30일 안에는 지우지 않는다")
    void archiveIsKeptWithinThirtyDays() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        long coupleId = coupleIdOf(minji);
        dissolve(minji);
        clock.advance(Duration.ofDays(30).minusSeconds(1));

        archiveCleanup.run();

        assertThat(coupleRows(coupleId)).isEqualTo(1);
    }

    @Test
    @DisplayName("[account-couple AC-20] 해제한 지 30일이 안 된 두 사람이 다시 연결하면 보관 중이던 커플 데이터가 그대로 돌아온다")
    void reconnectingWithinThirtyDaysRestoresArchive() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        setStartedOn(minji);
        dissolve(minji);
        clock.advance(Duration.ofDays(29));
        minji = fixture.refresh(minji);
        junho = fixture.refresh(junho);

        // 이번에는 준호가 다른 시간대로 초대한다. 되살아난 커플은 예전 그대로다(아키텍처 설계 결정 2)
        Response invite = fixture.createInvite(junho, "America/New_York");
        Response response = fixture.connectWithCode(minji, invite.text("code"));

        assertThat(response.status()).isEqualTo(201);
        assertThat(response.text("startedOn")).isEqualTo(STARTED_ON);
        assertThat(response.text("timezone")).isEqualTo(CoupleFixture.SEOUL);
        assertThat(response.text("me", "role")).isEqualTo("INVITER");
        assertThat(response.text("partner", "role")).isEqualTo("INVITEE");
        assertThat(api.get("/couple", junho.token()).text("startedOn")).isEqualTo(STARTED_ON);
    }

    @Test
    @DisplayName("[account-couple AC-20] 해제한 뒤 다른 사람과 연결하면 빈 커플로 시작한다")
    void connectingWithSomeoneElseStartsEmpty() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        Guest hyunwoo = fixture.guest("현우");
        fixture.couple(minji, junho);
        setStartedOn(minji);
        dissolve(minji);

        Response response = fixture.connectWithCode(hyunwoo, fixture.invite(minji).code());

        assertThat(response.status()).isEqualTo(201);
        assertThat(response.node("startedOn").isNull()).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-21] 해제한 지 30일이 지나면 정리 작업이 그 커플 데이터를 영구 삭제한다")
    void cleanupDeletesArchiveAfterThirtyDays() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        long coupleId = coupleIdOf(minji);
        dissolve(minji);
        clock.advance(Duration.ofDays(30).plusSeconds(1));

        archiveCleanup.run();

        assertThat(coupleRows(coupleId)).isZero();
    }

    @Test
    @DisplayName("[account-couple AC-21] 정리 작업은 연결 중인 커플은 지우지 않는다")
    void cleanupKeepsActiveCouples() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        long coupleId = coupleIdOf(minji);
        clock.advance(Duration.ofDays(60));

        archiveCleanup.run();

        assertThat(coupleRows(coupleId)).isEqualTo(1);
    }

    @Test
    @DisplayName("[account-couple AC-21] 30일이 지나 다시 연결하면 정리 작업이 돌기 전이라도 빈 상태로 시작한다")
    void reconnectingAfterThirtyDaysStartsEmpty() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        setStartedOn(minji);
        dissolve(minji);
        clock.advance(Duration.ofDays(30).plusSeconds(1));
        minji = fixture.refresh(minji);
        junho = fixture.refresh(junho);

        Response response = fixture.connectWithCode(junho, fixture.invite(minji).code());

        assertThat(response.status()).isEqualTo(201);
        assertThat(response.node("startedOn").isNull()).isTrue();
    }
}
