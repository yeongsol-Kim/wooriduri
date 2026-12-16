package com.wooriduri.schedule;

import static com.wooriduri.support.ScheduleFixture.SEOUL;
import static com.wooriduri.support.ScheduleFixture.allDay;
import static com.wooriduri.support.ScheduleFixture.fill;
import static com.wooriduri.support.ScheduleFixture.scheduleIds;
import static com.wooriduri.support.ScheduleFixture.timed;
import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.ScheduleFixture;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 커플 해제 뒤와 다른 커플의 일정(일정 AC-19, 20, 스토리보드 결정 2). */
class ScheduleAccessTest extends IntegrationTest {

    private CoupleFixture couples;
    private ScheduleFixture schedules;
    private Guest minji;
    private Guest junho;

    @BeforeEach
    void setUpCouple() {
        couples = new CoupleFixture(api, jdbc);
        schedules = new ScheduleFixture(api);
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
    }

    private void dissolve(Guest who) {
        assertThat(api.delete("/couple", who.token()).status()).as("커플 해제").isEqualTo(204);
    }

    private int rows(long scheduleId) {
        return jdbc.queryForObject("SELECT count(*) FROM schedule WHERE id = ?", Integer.class, scheduleId);
    }

    private static void assertForbidden(Response response, String what) {
        assertThat(response.status()).as(what).isEqualTo(403);
        assertThat(response.text("code")).as(what).isEqualTo("FORBIDDEN");
    }

    @Test
    @DisplayName("[schedule AC-19] 해제하면 내 개인 일정만 보이고 상대 일정과 우리 일정은 보이지 않는다")
    void afterDissolveOnlyMine() {
        long mine = schedules.created(minji, timed("PERSONAL", "치과", "2026-12-24T10:00:00+09:00", null));
        long his = schedules.created(junho, timed("PERSONAL", "야근", "2026-12-11T19:00:00+09:00", null));
        long ours = schedules.created(junho, allDay("COUPLE", "크리스마스", "2026-12-25", "2026-12-25"));

        dissolve(junho);

        Response minjis = schedules.calendarOk(minji, "2026-12", SEOUL);
        assertThat(scheduleIds(minjis)).containsExactly(mine);
        assertThat(fill(minjis, "2026-12-25")).isEqualTo("NONE");
        assertThat(scheduleIds(schedules.calendarOk(junho, "2026-12", SEOUL))).containsExactly(his);
        assertThat(rows(ours)).as("우리 일정은 30일 보관한다").isEqualTo(1);
    }

    @Test
    @DisplayName("[schedule AC-19] 해제 뒤 예전 상대의 일정이나 우리 일정을 id로 직접 열면 403이다 (스토리보드 결정 2)")
    void afterDissolveDirectAccessIsForbidden() {
        long his = schedules.created(junho, timed("PERSONAL", "야근", "2026-12-11T19:00:00+09:00", null));
        long ours = schedules.created(minji, allDay("COUPLE", "크리스마스", "2026-12-25", "2026-12-25"));

        dissolve(minji);

        assertForbidden(schedules.get(minji, his), "예전 상대 일정 조회");
        assertForbidden(schedules.get(minji, ours), "내가 만든 예전 우리 일정 조회");
        assertForbidden(schedules.get(junho, ours), "상대가 만든 예전 우리 일정 조회");
        assertForbidden(schedules.delete(minji, ours), "내가 만든 예전 우리 일정 삭제");
        assertThat(rows(ours)).isEqualTo(1);
    }

    @Test
    @DisplayName("[schedule AC-19] 해제한 뒤에도 내 개인 일정은 수정하고 삭제할 수 있다")
    void afterDissolveMineStillEditable() {
        long mine = schedules.created(minji, timed("PERSONAL", "치과", "2026-12-24T10:00:00+09:00", null));
        dissolve(junho);
        Map<String, Object> edit = schedules.editable(minji, mine);
        edit.put("title", "치과 검진");

        assertThat(schedules.put(minji, mine, edit).status()).isEqualTo(200);
        assertThat(schedules.delete(minji, mine).status()).isEqualTo(204);
    }

    @Test
    @DisplayName("[schedule AC-19] 해제 뒤 다른 사람과 커플이 되어도 예전 상대와의 우리 일정은 보이지 않는다")
    void oldCoupleSchedulesStayHiddenWithNewPartner() {
        long ours = schedules.created(minji, allDay("COUPLE", "크리스마스", "2026-12-25", "2026-12-25"));
        dissolve(minji);
        Guest sua = couples.guest("수아");
        couples.couple(minji, sua);

        assertThat(scheduleIds(schedules.calendarOk(minji, "2026-12", SEOUL))).doesNotContain(ours);
        assertThat(scheduleIds(schedules.calendarOk(sua, "2026-12", SEOUL))).doesNotContain(ours);
        assertForbidden(schedules.get(sua, ours), "새 상대가 예전 우리 일정 조회");
    }

    @Test
    @DisplayName("[schedule AC-20] 다른 커플의 일정을 조회, 수정, 삭제하면 403이고 바뀌지 않는다")
    void otherCouplesSchedules() {
        Guest sujin = couples.guest("수진");
        Guest hyunwoo = couples.guest("현우");
        couples.couple(sujin, hyunwoo);
        long personal = schedules.created(sujin, timed("PERSONAL", "요가", "2026-12-10T19:00:00+09:00", null));
        long ours = schedules.created(hyunwoo, allDay("COUPLE", "여행", "2026-12-24", "2026-12-25"));

        for (long id : List.of(personal, ours)) {
            Map<String, Object> edit = schedules.editable(sujin, id);
            edit.put("title", "바꿈");
            assertForbidden(schedules.get(minji, id), "조회 " + id);
            assertForbidden(schedules.put(minji, id, edit), "수정 " + id);
            assertForbidden(schedules.delete(minji, id), "삭제 " + id);
            assertThat(schedules.get(sujin, id).text("title")).isNotEqualTo("바꿈");
        }
        assertThat(scheduleIds(schedules.calendarOk(minji, "2026-12", SEOUL))).isEmpty();
    }

    @Test
    @DisplayName("[schedule AC-20] 커플이 아닌 사람이 다른 사람의 일정을 열면 403이다")
    void soloUserCannotOpenOthers() {
        Guest solo = couples.guest("혼자");
        long his = schedules.created(junho, timed("PERSONAL", "야근", "2026-12-11T19:00:00+09:00", null));

        assertForbidden(schedules.get(solo, his), "조회");
        assertForbidden(schedules.delete(solo, his), "삭제");
    }

    @Test
    @DisplayName("[schedule AC-20] 없는 일정은 404 NOT_FOUND다")
    void missingScheduleIsNotFound() {
        Response response = schedules.get(minji, 999_999_999L);

        assertThat(response.status()).isEqualTo(404);
        assertThat(response.text("code")).isEqualTo("NOT_FOUND");
    }
}
