package com.wooriduri.schedule;

import static com.wooriduri.support.ScheduleFixture.LA;
import static com.wooriduri.support.ScheduleFixture.SEOUL;
import static com.wooriduri.support.ScheduleFixture.allDay;
import static com.wooriduri.support.ScheduleFixture.dots;
import static com.wooriduri.support.ScheduleFixture.fill;
import static com.wooriduri.support.ScheduleFixture.idsOn;
import static com.wooriduri.support.ScheduleFixture.schedule;
import static com.wooriduri.support.ScheduleFixture.scheduleIds;
import static com.wooriduri.support.ScheduleFixture.timed;
import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.ScheduleFixture;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

/** 월 조회와 날짜칸 색(일정 AC-7~13, 9-1~9-5, 스토리보드 결정 1·3). 민지가 초대한 사람(주황), 준호가 초대받은 사람(파랑)이다. */
class ScheduleCalendarTest extends IntegrationTest {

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
    @DisplayName("[schedule AC-7] 월 조회는 그달에 걸친 내 일정, 상대 일정, 우리 일정을 누구의 일정인지와 함께 준다")
    void monthIncludesEveryonesSchedules() {
        long mine = schedules.created(minji, timed("PERSONAL", "치과", "2026-12-24T10:00:00+09:00", "2026-12-24T11:00:00+09:00"));
        long his = schedules.created(junho, allDay("PERSONAL", "부산 출장", "2026-12-27", "2026-12-28"));
        long ours = schedules.created(junho, allDay("COUPLE", "크리스마스 데이트", "2026-12-24", "2026-12-24"));

        Response calendar = schedules.calendarOk(minji, "2026-12", SEOUL);

        assertThat(calendar.text("month")).isEqualTo("2026-12");
        assertThat(calendar.text("timezone")).isEqualTo(SEOUL);
        assertThat(scheduleIds(calendar)).containsExactlyInAnyOrder(mine, his, ours);
        assertThat(owner(calendar, mine)).isEqualTo("PERSONAL 민지 INVITER");
        assertThat(owner(calendar, his)).isEqualTo("PERSONAL 준호 INVITEE");
        assertThat(owner(calendar, ours)).isEqualTo("COUPLE 준호 INVITEE");
        assertThat(calendar.node("days").size()).as("12월 1일부터 31일까지 하루에 하나").isEqualTo(31);
        assertThat(calendar.node("days").get(0).get("date").asString()).isEqualTo("2026-12-01");
        assertThat(calendar.node("days").get(0).get("hasTodo").asBoolean()).isFalse();
    }

    private static String owner(Response calendar, long id) {
        JsonNode schedule = schedule(calendar, id);
        JsonNode owner = schedule.get("owner");
        return schedule.get("kind").asString() + " " + owner.get("nickname").asString() + " "
                + owner.get("role").asString();
    }

    @Test
    @DisplayName("[schedule AC-7] 그달 밖의 일정은 나오지 않는다")
    void otherMonthsAreExcluded() {
        schedules.created(minji, allDay("PERSONAL", "새해", "2027-01-01", "2027-01-01"));
        schedules.created(minji, timed("PERSONAL", "회의", "2026-11-30T10:00:00+09:00", "2026-11-30T11:00:00+09:00"));

        assertThat(scheduleIds(schedules.calendarOk(minji, "2026-12", SEOUL))).isEmpty();
    }

    @Test
    @DisplayName("[schedule AC-8] 달 경계에 걸친 종일 일정과 시간 일정은 다음 달 조회에도 나온다")
    void schedulesAcrossMonthBoundary() {
        long allDayId = schedules.created(minji, allDay("PERSONAL", "여행", "2026-11-30", "2026-12-02"));
        long timedId = schedules.created(minji,
                timed("PERSONAL", "야간 근무", "2026-11-30T23:00:00+09:00", "2026-12-01T01:00:00+09:00"));

        Response december = schedules.calendarOk(minji, "2026-12", SEOUL);

        assertThat(scheduleIds(december)).containsExactlyInAnyOrder(allDayId, timedId);
        assertThat(idsOn(december, "2026-12-01")).containsExactlyInAnyOrder(allDayId, timedId);
        assertThat(idsOn(december, "2026-12-02")).containsExactly(allDayId);
    }

    @Test
    @DisplayName("[schedule AC-8-1] 끝 미정 일정은 시작한 달에만 나온다")
    void openEndedBelongsToStartDayOnly() {
        long id = schedules.created(minji, timed("PERSONAL", "송년회", "2026-11-30T23:00:00+09:00", null));

        assertThat(scheduleIds(schedules.calendarOk(minji, "2026-11", SEOUL))).containsExactly(id);
        assertThat(scheduleIds(schedules.calendarOk(minji, "2026-12", SEOUL))).isEmpty();
    }

    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = {"2026-13", "2026-1", "2026-00", "abc", "2026-12-01"})
    @DisplayName("[schedule AC-9] 없는 달이나 형식이 틀린 달로 조회하면 400 VALIDATION_FAILED다")
    void invalidMonth(String month) {
        Response response = schedules.calendar(minji, month, SEOUL);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
    }

    @Test
    @DisplayName("[schedule AC-9] 달이나 시간대를 빼고 조회하면 400 VALIDATION_FAILED다")
    void missingQueryValues() {
        for (String query : List.of("timezone=" + SEOUL, "month=2026-12")) {
            Response response = api.get("/calendar?" + query, minji.token());

            assertThat(response.status()).as(query).isEqualTo(400);
            assertThat(response.text("code")).as(query).isEqualTo("VALIDATION_FAILED");
        }
    }

    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = {"abc", "+09:00", "Asia/Nowhere"})
    @DisplayName("[schedule AC-9] 시간대가 IANA 이름이 아니면 400 VALIDATION_FAILED다 (스토리보드 결정 3)")
    void invalidTimezone(String timezone) {
        Response response = schedules.calendar(minji, "2026-12", timezone);

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
    }

    @Test
    @DisplayName("[schedule AC-9-1] 한 사람만 일정이 있는 날은 그 사람 색이고, 두 사람 모두 같은 색으로 본다")
    void onePersonDay() {
        schedules.created(minji, timed("PERSONAL", "요가", "2026-12-10T19:00:00+09:00", null));
        schedules.created(junho, timed("PERSONAL", "야근", "2026-12-11T19:00:00+09:00", null));

        for (Guest viewer : List.of(minji, junho)) {
            Response calendar = schedules.calendarOk(viewer, "2026-12", SEOUL);
            assertThat(fill(calendar, "2026-12-10")).as(viewer.nickname()).isEqualTo("INVITER");
            assertThat(fill(calendar, "2026-12-11")).as(viewer.nickname()).isEqualTo("INVITEE");
            assertThat(fill(calendar, "2026-12-09")).as(viewer.nickname()).isEqualTo("NONE");
        }
    }

    @Test
    @DisplayName("[schedule AC-9-2] 두 사람의 개인 일정이 모두 있는 날은 반반(BOTH)이다")
    void bothPeopleDay() {
        schedules.created(minji, timed("PERSONAL", "요가", "2026-12-12T09:00:00+09:00", null));
        schedules.created(junho, timed("PERSONAL", "축구", "2026-12-12T15:00:00+09:00", null));

        assertThat(fill(schedules.calendarOk(minji, "2026-12", SEOUL), "2026-12-12")).isEqualTo("BOTH");
    }

    @Test
    @DisplayName("[schedule AC-9-3] 우리 일정이 있는 날은 노랑(COUPLE)이고, 그날 개인 일정이 있는 사람의 점이 찍힌다")
    void coupleDayWithDots() {
        schedules.created(minji, allDay("COUPLE", "크리스마스", "2026-12-24", "2026-12-24"));
        schedules.created(minji, timed("PERSONAL", "치과", "2026-12-24T10:00:00+09:00", null));
        schedules.created(junho, allDay("COUPLE", "크리스마스 저녁", "2026-12-25", "2026-12-25"));

        Response calendar = schedules.calendarOk(junho, "2026-12", SEOUL);

        assertThat(fill(calendar, "2026-12-24")).isEqualTo("COUPLE");
        assertThat(dots(calendar, "2026-12-24")).containsExactly("INVITER");
        assertThat(fill(calendar, "2026-12-25")).isEqualTo("COUPLE");
        assertThat(dots(calendar, "2026-12-25")).isEmpty();
    }

    @Test
    @DisplayName("[schedule AC-9-4] 여러 날에 걸친 일정은 걸친 모든 날을 칠한다")
    void multiDayFill() {
        schedules.created(junho, allDay("PERSONAL", "출장", "2026-12-24", "2026-12-26"));
        schedules.created(minji, timed("PERSONAL", "야간 근무", "2026-12-27T23:00:00+09:00", "2026-12-28T01:00:00+09:00"));

        Response calendar = schedules.calendarOk(minji, "2026-12", SEOUL);

        for (String date : List.of("2026-12-24", "2026-12-25", "2026-12-26")) {
            assertThat(fill(calendar, date)).as(date).isEqualTo("INVITEE");
        }
        assertThat(fill(calendar, "2026-12-27")).isEqualTo("INVITER");
        assertThat(fill(calendar, "2026-12-28")).isEqualTo("INVITER");
    }

    @Test
    @DisplayName("[schedule AC-9-5] 끝 미정 일정은 시작한 날만 칠한다")
    void openEndedFillsStartDayOnly() {
        long id = schedules.created(minji, timed("PERSONAL", "송년회", "2026-12-30T23:00:00+09:00", null));

        Response calendar = schedules.calendarOk(minji, "2026-12", SEOUL);

        assertThat(fill(calendar, "2026-12-30")).isEqualTo("INVITER");
        assertThat(fill(calendar, "2026-12-31")).isEqualTo("NONE");
        assertThat(idsOn(calendar, "2026-12-30")).containsExactly(id);
        assertThat(idsOn(calendar, "2026-12-31")).isEmpty();
    }

    @Test
    @DisplayName("[schedule AC-7] 날짜칸의 일정 id는 종일 일정 먼저, 그다음 시작 시각 순이다 (스토리보드 결정 1·4)")
    void dayScheduleOrder() {
        long late = schedules.created(junho, timed("PERSONAL", "회식", "2026-12-16T19:00:00+09:00", null));
        long early = schedules.created(minji, timed("PERSONAL", "점심", "2026-12-16T12:30:00+09:00", null));
        long whole = schedules.created(minji, allDay("PERSONAL", "연차", "2026-12-16", "2026-12-16"));

        assertThat(idsOn(schedules.calendarOk(minji, "2026-12", SEOUL), "2026-12-16"))
                .containsExactly(whole, early, late);
    }

    @Test
    @DisplayName("[schedule AC-10] 상대 일정의 제목, 시간, 장소, 메모를 모두 볼 수 있지만 수정할 수는 없다")
    void partnerScheduleDetails() {
        java.util.Map<String, Object> body = timed("PERSONAL", "부산 출장",
                "2026-12-27T09:00:00+09:00", "2026-12-27T18:00:00+09:00");
        body.put("location", "해운대");
        body.put("memo", "KTX로 올라옴");
        long id = schedules.created(junho, body);

        Response response = schedules.get(minji, id);

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.text("title")).isEqualTo("부산 출장");
        assertThat(response.text("location")).isEqualTo("해운대");
        assertThat(response.text("memo")).isEqualTo("KTX로 올라옴");
        assertThat(response.text("startAt")).isNotNull();
        assertThat(response.text("endAt")).isNotNull();
        assertThat(response.node("editable").asBoolean()).isFalse();
        assertThat(schedule(schedules.calendarOk(minji, "2026-12", SEOUL), id).get("memo").asString())
                .isEqualTo("KTX로 올라옴");
    }

    @Test
    @DisplayName("[schedule AC-11] 커플이 되기 전에 등록한 상대의 일정도 커플이 된 뒤 보인다")
    void schedulesBeforeCoupleAreVisible() {
        Guest sua = couples.guest("수아");
        Guest doyun = couples.guest("도윤");
        long before = schedules.created(doyun, timed("PERSONAL", "운동", "2026-12-20T07:00:00+09:00", null));
        couples.couple(sua, doyun);

        assertThat(scheduleIds(schedules.calendarOk(sua, "2026-12", SEOUL))).containsExactly(before);
    }

    @Test
    @DisplayName("[schedule AC-12] 다른 시간대의 기기에서 보면 시간 일정은 그 시간대의 날짜에 속한다")
    void timedScheduleInAnotherTimezone() {
        long id = schedules.created(minji, timed("PERSONAL", "저녁", "2026-12-20T19:00:00+09:00", null));

        Response la = schedules.calendarOk(junho, "2026-12", LA);

        assertThat(la.text("timezone")).isEqualTo(LA);
        assertThat(schedule(la, id).get("startAt").asString()).isEqualTo("2026-12-20T10:00:00Z");
        assertThat(idsOn(la, "2026-12-20")).as("LA 시간 12월 20일 02:00").containsExactly(id);
        assertThat(idsOn(la, "2026-12-19")).isEmpty();
    }

    @Test
    @DisplayName("[schedule AC-12] 기기 시간대의 달 범위로 조회한다: 서울 1월 1일 새벽 일정은 LA에서 12월이다")
    void monthRangeUsesViewerTimezone() {
        long id = schedules.created(minji, timed("PERSONAL", "해돋이", "2027-01-01T07:00:00+09:00", null));

        assertThat(scheduleIds(schedules.calendarOk(junho, "2026-12", LA))).containsExactly(id);
        assertThat(scheduleIds(schedules.calendarOk(minji, "2026-12", SEOUL))).isEmpty();
    }

    @Test
    @DisplayName("[schedule AC-13] 종일 일정은 시간대와 관계없이 같은 날짜로 보인다")
    void allDayIgnoresTimezone() {
        long id = schedules.created(minji, allDay("PERSONAL", "크리스마스", "2026-12-25", "2026-12-25"));

        Response la = schedules.calendarOk(junho, "2026-12", LA);

        assertThat(idsOn(la, "2026-12-25")).containsExactly(id);
        assertThat(schedule(la, id).get("startDate").asString()).isEqualTo("2026-12-25");
    }
}
