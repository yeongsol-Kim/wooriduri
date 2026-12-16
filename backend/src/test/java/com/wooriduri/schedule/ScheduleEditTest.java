package com.wooriduri.schedule;

import static com.wooriduri.support.ScheduleFixture.SEOUL;
import static com.wooriduri.support.ScheduleFixture.allDay;
import static com.wooriduri.support.ScheduleFixture.idsOn;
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

/** 일정 수정과 삭제(일정 AC-14~18). */
class ScheduleEditTest extends IntegrationTest {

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

    @Test
    @DisplayName("[schedule AC-14] 내 일정의 제목과 시간을 바꾸면 저장되고 상대도 바뀐 내용을 본다")
    void editTitleAndTime() {
        long id = schedules.created(minji, timed("PERSONAL", "저녁 약속", "2026-12-20T19:00:00+09:00", null));
        Map<String, Object> edit = schedules.editable(minji, id);
        edit.put("title", "늦은 저녁");
        edit.put("startAt", "2026-12-21T20:00:00+09:00");

        Response response = schedules.put(minji, id, edit);

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.text("title")).isEqualTo("늦은 저녁");
        Response seenByPartner = schedules.calendarOk(junho, "2026-12", SEOUL);
        assertThat(idsOn(seenByPartner, "2026-12-21")).containsExactly(id);
        assertThat(idsOn(seenByPartner, "2026-12-20")).isEmpty();
        assertThat(ScheduleFixture.schedule(seenByPartner, id).get("title").asString()).isEqualTo("늦은 저녁");
    }

    @Test
    @DisplayName("[schedule AC-14] 끝 시각을 새로 정하거나 지울 수 있다")
    void setAndClearEnd() {
        long id = schedules.created(minji, timed("PERSONAL", "영화", "2026-12-21T19:00:00+09:00", null));

        Map<String, Object> withEnd = schedules.editable(minji, id);
        withEnd.put("endAt", "2026-12-21T21:00:00+09:00");
        Response set = schedules.put(minji, id, withEnd);
        assertThat(set.status()).isEqualTo(200);
        assertThat(set.text("endAt")).isEqualTo("2026-12-21T12:00:00Z");

        Map<String, Object> withoutEnd = schedules.editable(minji, id);
        withoutEnd.put("endAt", null);
        Response cleared = schedules.put(minji, id, withoutEnd);
        assertThat(cleared.status()).isEqualTo(200);
        assertThat(cleared.node("endAt").isNull()).isTrue();
    }

    @Test
    @DisplayName("[schedule AC-14] 수정에도 AC-3 규칙이 그대로 적용된다")
    void editFollowsInputRules() {
        long id = schedules.created(minji, timed("PERSONAL", "영화", "2026-12-21T19:00:00+09:00", null));
        Map<String, Object> edit = schedules.editable(minji, id);
        edit.put("title", "가".repeat(31));

        Response response = schedules.put(minji, id, edit);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        assertThat(schedules.get(minji, id).text("title")).isEqualTo("영화");
    }

    @Test
    @DisplayName("[schedule AC-15] 내 일정을 삭제하면 두 사람의 캘린더에서 모두 사라진다")
    void deleteMine() {
        long id = schedules.created(minji, timed("PERSONAL", "치과", "2026-12-24T10:00:00+09:00", null));

        Response response = schedules.delete(minji, id);

        assertThat(response.status()).isEqualTo(204);
        for (Guest member : List.of(minji, junho)) {
            assertThat(scheduleIds(schedules.calendarOk(member, "2026-12", SEOUL))).as(member.nickname()).isEmpty();
        }
        Response gone = schedules.get(minji, id);
        assertThat(gone.status()).as("지운 일정은 없는 일정").isEqualTo(404);
        assertThat(gone.text("code")).isEqualTo("NOT_FOUND");
    }

    @Test
    @DisplayName("[schedule AC-16] 상대의 일정을 수정하면 403이고 바뀌지 않는다")
    void cannotEditPartners() {
        long id = schedules.created(junho, timed("PERSONAL", "야근", "2026-12-11T19:00:00+09:00", null));
        Map<String, Object> edit = schedules.editable(minji, id);
        edit.put("title", "바꿈");

        Response response = schedules.put(minji, id, edit);

        assertThat(response.status()).isEqualTo(403);
        assertThat(response.text("code")).isEqualTo("FORBIDDEN");
        assertThat(schedules.get(junho, id).text("title")).isEqualTo("야근");
    }

    @Test
    @DisplayName("[schedule AC-16] 상대의 일정을 삭제하면 403이고 지워지지 않는다")
    void cannotDeletePartners() {
        long id = schedules.created(junho, timed("PERSONAL", "야근", "2026-12-11T19:00:00+09:00", null));

        Response response = schedules.delete(minji, id);

        assertThat(response.status()).isEqualTo(403);
        assertThat(response.text("code")).isEqualTo("FORBIDDEN");
        assertThat(schedules.get(junho, id).status()).isEqualTo(200);
    }

    @Test
    @DisplayName("[schedule AC-17] 상대가 만든 우리 일정을 수정하면 반영되고 만든 사람도 바뀐 내용을 본다")
    void editCoupleScheduleMadeByPartner() {
        long id = schedules.created(minji, allDay("COUPLE", "크리스마스", "2026-12-24", "2026-12-24"));
        Map<String, Object> edit = schedules.editable(junho, id);
        edit.put("title", "크리스마스 데이트");
        edit.put("endDate", "2026-12-25");

        Response response = schedules.put(junho, id, edit);

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.node("editable").asBoolean()).isTrue();
        Response seenByMaker = schedules.calendarOk(minji, "2026-12", SEOUL);
        assertThat(ScheduleFixture.schedule(seenByMaker, id).get("title").asString()).isEqualTo("크리스마스 데이트");
        assertThat(idsOn(seenByMaker, "2026-12-25")).containsExactly(id);
    }

    @Test
    @DisplayName("[schedule AC-17] 상대가 만든 우리 일정을 삭제하면 둘 다에게서 사라진다")
    void deleteCoupleScheduleMadeByPartner() {
        long id = schedules.created(minji, allDay("COUPLE", "크리스마스", "2026-12-24", "2026-12-24"));

        Response response = schedules.delete(junho, id);

        assertThat(response.status()).isEqualTo(204);
        assertThat(scheduleIds(schedules.calendarOk(minji, "2026-12", SEOUL))).isEmpty();
    }

    @Test
    @DisplayName("[schedule AC-18] 같은 우리 일정을 나중에 저장한 사람은 409 SCHEDULE_CONFLICT를 받고 먼저 저장한 내용이 남는다")
    void concurrentEditConflict() {
        long id = schedules.created(minji, allDay("COUPLE", "크리스마스", "2026-12-24", "2026-12-24"));
        Map<String, Object> minjiEdit = schedules.editable(minji, id);
        Map<String, Object> junhoEdit = schedules.editable(junho, id);
        minjiEdit.put("title", "민지가 고침");
        junhoEdit.put("title", "준호가 고침");

        Response first = schedules.put(minji, id, minjiEdit);
        Response second = schedules.put(junho, id, junhoEdit);

        assertThat(first.status()).isEqualTo(200);
        assertThat(second.status()).isEqualTo(409);
        assertThat(second.text("code")).isEqualTo("SCHEDULE_CONFLICT");
        assertThat(schedules.get(junho, id).text("title")).isEqualTo("민지가 고침");

        Map<String, Object> reloaded = schedules.editable(junho, id);
        reloaded.put("title", "준호가 다시 고침");
        assertThat(schedules.put(junho, id, reloaded).status()).as("최신 내용을 불러와 다시 고치면 된다").isEqualTo(200);
    }

    @Test
    @DisplayName("[schedule AC-14] 종류(내 일정/우리 일정)는 수정 요청에 넣어도 바뀌지 않는다")
    void kindCannotChange() {
        long id = schedules.created(minji, timed("PERSONAL", "치과", "2026-12-24T10:00:00+09:00", null));
        Map<String, Object> edit = schedules.editable(minji, id);
        edit.put("kind", "COUPLE");

        Response response = schedules.put(minji, id, edit);

        assertThat(response.status()).isIn(200, 400);
        assertThat(schedules.get(minji, id).text("kind")).isEqualTo("PERSONAL");
    }
}
