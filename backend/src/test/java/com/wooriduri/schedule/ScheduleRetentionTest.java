package com.wooriduri.schedule;

import static com.wooriduri.support.ScheduleFixture.SEOUL;
import static com.wooriduri.support.ScheduleFixture.allDay;
import static com.wooriduri.support.ScheduleFixture.scheduleIds;
import static com.wooriduri.support.ScheduleFixture.timed;
import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.account.IdleGuestCleanup;
import com.wooriduri.couple.CoupleArchiveCleanup;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.ScheduleFixture;
import java.time.Duration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** 탈퇴와 정리 작업에서 일정을 지운다(계정 AC-21, 27, 28, 데이터 소유 표). */
class ScheduleRetentionTest extends IntegrationTest {

    @Autowired
    private CoupleArchiveCleanup archiveCleanup;

    @Autowired
    private IdleGuestCleanup idleGuestCleanup;

    private CoupleFixture couples;
    private ScheduleFixture schedules;

    @BeforeEach
    void setUpFixtures() {
        couples = new CoupleFixture(api, jdbc);
        schedules = new ScheduleFixture(api);
    }

    private boolean exists(long scheduleId) {
        return jdbc.queryForObject("SELECT count(*) FROM schedule WHERE id = ?", Integer.class, scheduleId) == 1;
    }

    @Test
    @DisplayName("[account-couple AC-27] 탈퇴하면 그 사람의 일정과 그 사람이 만든 우리 일정은 즉시 지워지고, 상대가 만든 우리 일정은 30일 보관한다")
    void withdrawalDeletesOwnSchedules() {
        Guest minji = couples.guest("민지");
        Guest junho = couples.guest("준호");
        couples.couple(minji, junho);
        long minjiPersonal = schedules.created(minji, timed("PERSONAL", "치과", "2026-12-24T10:00:00+09:00", null));
        long minjiCouple = schedules.created(minji, allDay("COUPLE", "크리스마스", "2026-12-25", "2026-12-25"));
        long junhoPersonal = schedules.created(junho, timed("PERSONAL", "야근", "2026-12-11T19:00:00+09:00", null));
        long junhoCouple = schedules.created(junho, allDay("COUPLE", "송년회", "2026-12-31", "2026-12-31"));

        assertThat(api.delete("/me", minji.token()).status()).isEqualTo(204);

        assertThat(exists(minjiPersonal)).as("민지 개인 일정").isFalse();
        assertThat(exists(minjiCouple)).as("민지가 만든 우리 일정").isFalse();
        assertThat(exists(junhoCouple)).as("준호가 만든 우리 일정은 보관").isTrue();
        assertThat(scheduleIds(schedules.calendarOk(junho, "2026-12", SEOUL)))
                .as("준호에게는 개인 일정만 보인다").containsExactly(junhoPersonal);

        clock.advance(Duration.ofDays(30).plusSeconds(1));
        archiveCleanup.run();

        assertThat(exists(junhoCouple)).as("30일 뒤 정리").isFalse();
        assertThat(exists(junhoPersonal)).as("준호 개인 일정은 남는다").isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-21] 해제한 지 30일이 지나면 정리 작업이 우리 일정을 지우고 개인 일정은 남긴다")
    void archiveCleanupDeletesCoupleSchedules() {
        Guest minji = couples.guest("민지");
        Guest junho = couples.guest("준호");
        couples.couple(minji, junho);
        long personal = schedules.created(minji, timed("PERSONAL", "치과", "2026-12-24T10:00:00+09:00", null));
        long ours = schedules.created(junho, allDay("COUPLE", "크리스마스", "2026-12-25", "2026-12-25"));
        assertThat(api.delete("/couple", minji.token()).status()).isEqualTo(204);

        clock.advance(Duration.ofDays(30).minusSeconds(1));
        archiveCleanup.run();
        assertThat(exists(ours)).as("30일이 안 됐으면 보관").isTrue();

        clock.advance(Duration.ofSeconds(2));
        archiveCleanup.run();
        assertThat(exists(ours)).as("30일이 지나면 삭제").isFalse();
        assertThat(exists(personal)).as("개인 일정은 남는다").isTrue();
    }

    @Test
    @DisplayName("[account-couple AC-21] 정리 뒤 같은 두 사람이 다시 연결하면 우리 일정 없이 빈 상태로 시작한다")
    void reconnectAfterCleanupStartsEmpty() {
        Guest minji = couples.guest("민지");
        Guest junho = couples.guest("준호");
        couples.couple(minji, junho);
        schedules.created(junho, allDay("COUPLE", "크리스마스", "2026-12-25", "2026-12-25"));
        assertThat(api.delete("/couple", minji.token()).status()).isEqualTo(204);
        clock.advance(Duration.ofDays(30).plusSeconds(1));
        archiveCleanup.run();

        Guest minjiNow = couples.refresh(minji);
        Guest junhoNow = couples.refresh(junho);
        couples.couple(minjiNow, junhoNow);

        assertThat(scheduleIds(schedules.calendarOk(minjiNow, "2026-12", SEOUL))).isEmpty();
    }

    @Test
    @DisplayName("[account-couple AC-28] 정리 작업이 방치 게스트를 지우면 그 게스트의 일정도 지워진다")
    void idleGuestCleanupDeletesSchedules() {
        Guest idle = couples.guest("방치");
        long id = schedules.created(idle, timed("PERSONAL", "운동", "2026-12-20T07:00:00+09:00", null));

        clock.advance(Duration.ofDays(7).plusSeconds(1));
        idleGuestCleanup.run();

        assertThat(exists(id)).isFalse();
    }
}
