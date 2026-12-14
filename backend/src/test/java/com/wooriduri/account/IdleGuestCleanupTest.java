package com.wooriduri.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.CoupleFixture.Invite;
import com.wooriduri.support.IntegrationTest;

class IdleGuestCleanupTest extends IntegrationTest {

    @Autowired
    private IdleGuestCleanup idleGuestCleanup;

    private CoupleFixture fixture;

    @BeforeEach
    void setUpFixture() {
        fixture = new CoupleFixture(api, jdbc);
    }

    private boolean exists(Guest guest) {
        return jdbc.queryForObject("SELECT count(*) FROM users WHERE id = ?", Integer.class, guest.id()) == 1;
    }

    @Test
    @DisplayName("[account-couple AC-28] 커플 연결 없이 7일간 활동이 없는 게스트는 정리 작업이 계정과 데이터를 삭제한다")
    void idleGuestIsDeleted() {
        Guest minji = fixture.guest("민지");
        clock.advance(Duration.ofDays(7).plusSeconds(1));

        idleGuestCleanup.run();

        assertThat(exists(minji)).isFalse();
        assertThat(api.post("/auth/refresh", Map.of("refreshToken", minji.refreshToken()), null).status())
                .isEqualTo(401);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM refresh_token WHERE user_id = ?", Integer.class,
                minji.id())).isZero();
    }

    @Test
    @DisplayName("[account-couple AC-28] 삭제된 게스트가 만든 초대도 함께 지워진다")
    void idleGuestInvitesAreDeleted() {
        Guest minji = fixture.guest("민지");
        Invite invite = fixture.invite(minji);
        clock.advance(Duration.ofDays(7).plusSeconds(1));

        idleGuestCleanup.run();

        assertThat(jdbc.queryForObject("SELECT count(*) FROM invite WHERE inviter_id = ?", Integer.class,
                minji.id())).isZero();
        Guest junho = fixture.guest("준호");
        assertThat(fixture.connectWithLink(junho, invite.linkToken()).status()).isEqualTo(404);
    }

    @Test
    @DisplayName("[account-couple AC-28] 활동이 없은 지 7일이 안 된 게스트는 지우지 않는다")
    void recentlyActiveGuestIsKept() {
        Guest minji = fixture.guest("민지");
        clock.advance(Duration.ofDays(7).minusSeconds(1));

        idleGuestCleanup.run();

        assertThat(exists(minji)).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-28] 토큰을 갱신하면 활동으로 보고, 그때부터 7일을 센다")
    void refreshingCountsAsActivity() {
        Guest minji = fixture.guest("민지");
        clock.advance(Duration.ofDays(6));
        fixture.refresh(minji);
        clock.advance(Duration.ofDays(6));

        idleGuestCleanup.run();

        assertThat(exists(minji)).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-28] 커플인 사용자는 7일간 활동이 없어도 지우지 않는다")
    void coupleMembersAreKept() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        clock.advance(Duration.ofDays(30));

        idleGuestCleanup.run();

        assertThat(exists(minji)).isTrue();
        assertThat(exists(junho)).isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-28] 커플을 해제해 커플이 아니게 된 게스트는 7일간 활동이 없으면 지운다")
    void dissolvedGuestIsDeletedWhenIdle() {
        Guest minji = fixture.guest("민지");
        Guest junho = fixture.guest("준호");
        fixture.couple(minji, junho);
        assertThat(api.delete("/couple", minji.token()).status()).isEqualTo(204);
        clock.advance(Duration.ofDays(7).plusSeconds(1));

        idleGuestCleanup.run();

        assertThat(exists(minji)).isFalse();
        assertThat(exists(junho)).isFalse();
    }
}
