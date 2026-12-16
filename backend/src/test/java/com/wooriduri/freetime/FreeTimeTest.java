package com.wooriduri.freetime;

import static com.wooriduri.support.ScheduleFixture.allDay;
import static com.wooriduri.support.ScheduleFixture.timed;
import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.ScheduleFixture;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

/**
 * 만날 시간 찾기 (만날 시간 찾기 AC-1~15). 커플 시간대는 서울이다.
 *
 * <p>명세의 예는 2026년 12월 19일 토요일이 든 주(12월 14일 월요일 ~ 20일 일요일)이고 현재 시각은 그 주가 시작되기 전이다.
 * 그래서 기본 "지금"은 12월 13일 일요일 정오이고, 그 주는 다음 주(weekOffset=1)다.
 */
class FreeTimeTest extends IntegrationTest {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final String SAT = "2026-12-19";
    private static final String SUN = "2026-12-20";

    private CoupleFixture couples;
    private ScheduleFixture schedules;
    private Guest minji;
    private Guest junho;

    @BeforeEach
    void setUpFixture() {
        couples = new CoupleFixture(api, jdbc);
        schedules = new ScheduleFixture(api);
    }

    @Test
    @DisplayName("[free-time AC-1] 민지 토 10~12시, 준호 토 14~16시면 토요일 빈 시간은 12:00~14:00, 16:00~24:00이다")
    void bothFree() {
        beforeTheWeek();
        schedules.created(minji, timed("PERSONAL", "치과", sat("10:00"), sat("12:00")));
        schedules.created(junho, timed("PERSONAL", "회의", sat("14:00"), sat("16:00")));

        Response week = theWeek();

        assertThat(status(week, SAT)).isEqualTo("AVAILABLE");
        assertThat(slots(week, SAT)).containsExactly("12:00~14:00", "16:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-2] 준호의 토 14시 끝 미정 일정은 14~18시로 본다")
    void openEndedCountsFourHours() {
        beforeTheWeek();
        schedules.created(junho, timed("PERSONAL", "저녁 약속", sat("14:00"), null));

        assertThat(slots(theWeek(), SAT)).containsExactly("09:00~14:00", "18:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-3] 겹치는 13~15시와 14~17시는 13~17시 하나로 본다")
    void overlappingMerged() {
        beforeTheWeek();
        schedules.created(minji, timed("PERSONAL", "수업", sat("13:00"), sat("15:00")));
        schedules.created(junho, timed("PERSONAL", "운동", sat("14:00"), sat("17:00")));

        assertThat(slots(theWeek(), SAT)).containsExactly("09:00~13:00", "17:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-3] 맞닿은 13~15시와 15~17시도 하나로 본다")
    void touchingMerged() {
        beforeTheWeek();
        schedules.created(minji, timed("PERSONAL", "수업", sat("13:00"), sat("15:00")));
        schedules.created(junho, timed("PERSONAL", "운동", sat("15:00"), sat("17:00")));

        assertThat(slots(theWeek(), SAT)).containsExactly("09:00~13:00", "17:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-4] 2시간보다 짧은 12:00~13:30만 남으면 토요일은 없음이다")
    void shortGapDropped() {
        beforeTheWeek();
        schedules.created(minji, timed("PERSONAL", "오전 일", sat("09:00"), sat("12:00")));
        schedules.created(junho, timed("PERSONAL", "근무", sat("13:30"), sun("00:00")));

        Response week = theWeek();

        assertThat(status(week, SAT)).isEqualTo("NONE");
        assertThat(slots(week, SAT)).isEmpty();
    }

    @Test
    @DisplayName("[free-time AC-4] 딱 2시간인 틈은 빈 시간이다")
    void exactlyTwoHoursKept() {
        beforeTheWeek();
        schedules.created(minji, timed("PERSONAL", "오전 일", sat("09:00"), sat("12:00")));
        schedules.created(junho, timed("PERSONAL", "근무", sat("14:00"), sun("00:00")));

        assertThat(slots(theWeek(), SAT)).containsExactly("12:00~14:00");
    }

    @Test
    @DisplayName("[free-time AC-5] 준호의 토요일 종일 일정이 있으면 토요일은 없음이고 금·일요일은 그대로다")
    void allDayBlocksWholeDay() {
        beforeTheWeek();
        schedules.created(junho, allDay("PERSONAL", "가족 행사", SAT, SAT));

        Response week = theWeek();

        assertThat(status(week, SAT)).isEqualTo("NONE");
        assertThat(status(week, "2026-12-18")).isEqualTo("ALL_DAY");
        assertThat(status(week, SUN)).isEqualTo("ALL_DAY");
    }

    @Test
    @DisplayName("[free-time AC-5] 여러 날 종일 일정은 그 날짜들 모두 없음이다")
    void multiDayAllDay() {
        beforeTheWeek();
        schedules.created(minji, allDay("PERSONAL", "부산 출장", "2026-12-17", SAT));

        Response week = theWeek();

        assertThat(status(week, "2026-12-16")).isEqualTo("ALL_DAY");
        assertThat(status(week, "2026-12-17")).isEqualTo("NONE");
        assertThat(status(week, "2026-12-18")).isEqualTo("NONE");
        assertThat(status(week, SAT)).isEqualTo("NONE");
        assertThat(status(week, SUN)).isEqualTo("ALL_DAY");
    }

    @Test
    @DisplayName("[free-time AC-6] 토 15~18시 우리 일정은 바쁜 시간이다")
    void coupleScheduleIsBusy() {
        beforeTheWeek();
        schedules.created(minji, timed("COUPLE", "영화", sat("15:00"), sat("18:00")));

        assertThat(slots(theWeek(), SAT)).containsExactly("09:00~15:00", "18:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-7] 일정이 없는 날은 하루 종일 가능이고 빈 시간은 09:00~24:00이다")
    void emptyDayIsAllDay() {
        beforeTheWeek();

        Response week = theWeek();

        assertThat(status(week, SUN)).isEqualTo("ALL_DAY");
        assertThat(slots(week, SUN)).containsExactly("09:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-7] 한 주는 커플 시간대의 월요일부터 일요일까지 7일이다")
    void weekIsMondayToSunday() {
        beforeTheWeek();

        Response week = theWeek();

        assertThat(dates(week)).containsExactly(
                "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", SAT, SUN);
        assertThat(week.text("timezone")).isEqualTo("Asia/Seoul");
        assertThat(week.node("weekOffset").asInt()).isEqualTo(1);
    }

    @Test
    @DisplayName("[free-time AC-8] 토 07~10시 일정은 활동 시간과 겹치는 09~10시만 바쁘다")
    void outsideActivityHoursIgnored() {
        beforeTheWeek();
        schedules.created(minji, timed("PERSONAL", "조깅", sat("07:00"), sat("10:00")));

        assertThat(slots(theWeek(), SAT)).containsExactly("10:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-9] 토 22시 끝 미정 일정은 일요일 02시까지라 일요일 활동 시간에는 영향이 없다")
    void pastMidnightDoesNotTouchNextDay() {
        beforeTheWeek();
        schedules.created(minji, timed("PERSONAL", "야근", sat("22:00"), null));

        Response week = theWeek();

        assertThat(slots(week, SAT)).containsExactly("09:00~22:00");
        assertThat(status(week, SUN)).isEqualTo("ALL_DAY");
    }

    @Test
    @DisplayName("[free-time AC-9] 전날 시작한 일정이 다음 날 활동 시간까지 이어지면 그만큼 바쁘다")
    void previousDaySpillsOver() {
        beforeTheWeek();
        schedules.created(minji, timed("PERSONAL", "밤샘 작업", "2026-12-18T20:00:00+09:00", sat("11:00")));

        assertThat(slots(theWeek(), SAT)).containsExactly("11:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-10] LA의 준호가 LA 금 18~20시로 등록한 일정은 서울 토 11~13시로 계산한다")
    void coupleTimezoneUsed() {
        beforeTheWeek();
        schedules.created(junho, timed("PERSONAL", "LA 저녁", "2026-12-18T18:00:00-08:00", "2026-12-18T20:00:00-08:00"));

        Response week = theWeek();

        assertThat(slots(week, SAT)).containsExactly("09:00~11:00", "13:00~24:00");
        assertThat(status(week, "2026-12-18")).as("LA 날짜로는 금요일이지만 서울 금요일에는 영향이 없다").isEqualTo("ALL_DAY");
    }

    @Test
    @DisplayName("[free-time AC-10] 이번 주는 커플 시간대의 월요일 0시에 바뀐다: UTC로는 일요일이어도 서울이 월요일이면 새 주다")
    void weekStartsInCoupleTimezone() {
        at(Instant.parse("2026-12-20T15:30:00Z")); // 서울 12월 21일 월요일 00:30

        assertThat(dates(week(0)).get(0)).isEqualTo("2026-12-21");
    }

    @Test
    @DisplayName("[free-time AC-11] 지금이 토 15시면 토요일 빈 시간은 15:00~24:00이고 금요일 이전은 지남이다")
    void pastTimeExcluded() {
        at(seoul(SAT, "15:00"));

        Response week = week(0);

        assertThat(slots(week, SAT)).containsExactly("15:00~24:00");
        assertThat(status(week, SAT)).isEqualTo("AVAILABLE");
        for (String date : List.of("2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18")) {
            assertThat(status(week, date)).as(date).isEqualTo("PAST");
            assertThat(slots(week, date)).as(date).isEmpty();
        }
        assertThat(status(week, SUN)).isEqualTo("ALL_DAY");
    }

    @Test
    @DisplayName("[free-time AC-11] 오늘의 빈 시간은 지금을 30분 단위로 올린 때부터다: 15:20이면 15:30~24:00(스토리보드 결정 3)")
    void todayStartsAtNextHalfHour() {
        at(seoul(SAT, "15:20"));

        assertThat(slots(week(0), SAT)).containsExactly("15:30~24:00");
    }

    @Test
    @DisplayName("[free-time AC-11] 오늘 남은 시간이 2시간보다 짧으면 없음이다: 22:10이면 22:30~24:00뿐이라 없음(스토리보드 결정 3)")
    void todayRemainderTooShort() {
        at(seoul(SAT, "22:10"));

        Response week = week(0);

        assertThat(status(week, SAT)).isEqualTo("NONE");
        assertThat(slots(week, SAT)).isEmpty();
    }

    @Test
    @DisplayName("[free-time AC-11] 오늘 09시 전이고 일정이 없으면 하루 종일 가능이다(스토리보드 결정 3)")
    void todayBeforeActivityHours() {
        at(seoul(SAT, "08:00"));

        Response week = week(0);

        assertThat(status(week, SAT)).isEqualTo("ALL_DAY");
        assertThat(slots(week, SAT)).containsExactly("09:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-11] 지금 진행 중인 끝 미정 일정은 계산상 끝까지 바쁘다")
    void ongoingOpenEnded() {
        at(seoul(SAT, "15:00"));
        schedules.created(minji, timed("PERSONAL", "카페 작업", sat("14:00"), null));

        assertThat(slots(week(0), SAT)).containsExactly("18:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-12] 빈 시간에 일정을 새로 넣고 다시 조회하면 그 시간이 바로 빠진다")
    void scheduleChangeReflected() {
        beforeTheWeek();
        schedules.created(minji, timed("PERSONAL", "오전 일", sat("09:00"), sat("12:00")));
        schedules.created(junho, timed("PERSONAL", "오후 일", sat("14:00"), sat("18:00")));
        assertThat(slots(theWeek(), SAT)).containsExactly("12:00~14:00", "18:00~24:00");

        long added = schedules.created(junho, timed("PERSONAL", "점심 약속", sat("12:00"), sat("14:00")));
        assertThat(slots(theWeek(), SAT)).containsExactly("18:00~24:00");

        assertThat(schedules.delete(junho, added).status()).isEqualTo(204);
        assertThat(slots(theWeek(), SAT)).as("지우면 다시 빈다").containsExactly("12:00~14:00", "18:00~24:00");
    }

    @Test
    @DisplayName("[free-time AC-13] 오늘이 12월 19일이면 다음 주는 12월 21일~27일이다")
    void nextWeek() {
        at(seoul(SAT, "12:00"));

        Response week = week(1);

        assertThat(dates(week).get(0)).isEqualTo("2026-12-21");
        assertThat(dates(week).get(6)).isEqualTo("2026-12-27");
        assertThat(status(week, "2026-12-21")).as("다음 주에는 지난 날이 없다").isEqualTo("ALL_DAY");
    }

    @Test
    @DisplayName("[free-time AC-13] 4주 뒤 주까지 조회할 수 있고, weekOffset을 빼면 이번 주다")
    void fourWeeksAhead() {
        at(seoul(SAT, "12:00"));

        Response last = week(4);
        Response defaultWeek = api.get("/free-time", minji.token());

        assertThat(dates(last).get(0)).isEqualTo("2027-01-11");
        assertThat(last.node("weekOffset").asInt()).isEqualTo(4);
        assertThat(defaultWeek.status()).isEqualTo(200);
        assertThat(defaultWeek.node("weekOffset").asInt()).isZero();
        assertThat(dates(defaultWeek).get(0)).isEqualTo("2026-12-14");
    }

    @ParameterizedTest
    @ValueSource(ints = {-1, 5, 100})
    @DisplayName("[free-time AC-14] 지난주나 5주 뒤 이후 주는 400 OUT_OF_RANGE다")
    void outOfRange(int weekOffset) {
        at(seoul(SAT, "12:00"));

        Response response = api.get("/free-time?weekOffset=" + weekOffset, minji.token());

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("OUT_OF_RANGE");
    }

    @Test
    @DisplayName("[free-time AC-14] weekOffset이 정수가 아니면 400이다")
    void notAnInteger() {
        at(seoul(SAT, "12:00"));

        assertThat(api.get("/free-time?weekOffset=next", minji.token()).status()).isEqualTo(400);
    }

    @Test
    @DisplayName("[free-time AC-15] 커플이 아니면 409 COUPLE_REQUIRED다")
    void notInCouple() {
        beforeTheWeek();
        Guest solo = couples.guest("수진");

        Response response = api.get("/free-time", solo.token());

        assertThat(response.status()).isEqualTo(409);
        assertThat(response.text("code")).isEqualTo("COUPLE_REQUIRED");
    }

    @Test
    @DisplayName("[free-time AC-15] 로그인하지 않으면 401이다")
    void unauthenticated() {
        assertThat(api.get("/free-time", null).status()).isEqualTo(401);
    }

    @Test
    @DisplayName("[account-couple AC-22] 만날 시간은 요청에서 커플을 받지 않는다: 다른 커플의 일정은 계산에 들어가지 않는다")
    void otherCoupleIgnored() {
        beforeTheWeek();
        Guest sujin = couples.guest("수진");
        Guest hyunwoo = couples.guest("현우");
        couples.couple(sujin, hyunwoo);
        schedules.created(sujin, timed("PERSONAL", "수진 일정", sat("09:00"), sun("00:00")));
        schedules.created(hyunwoo, timed("COUPLE", "수진·현우 일정", sun("09:00"), "2026-12-21T00:00:00+09:00"));

        Response week = theWeek();

        assertThat(status(week, SAT)).isEqualTo("ALL_DAY");
        assertThat(status(week, SUN)).isEqualTo("ALL_DAY");
        assertThat(status(week(1, sujin), SAT)).as("수진에게는 바쁜 날").isEqualTo("NONE");
    }

    @Test
    @DisplayName("[free-time AC-1] 커플이 되기 전에 혼자 만든 내 일정도 바쁜 시간이다")
    void personalScheduleFromBeforeCouple() {
        clock.setNow(seoul("2026-12-13", "12:00"));
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        schedules.created(minji, timed("PERSONAL", "혼자 잡은 약속", sat("09:00"), sat("15:00")));
        couples.couple(minji, junho);

        assertThat(slots(theWeek(), SAT)).containsExactly("15:00~24:00");
    }

    // ───────── 도우미 ─────────

    /** 지금을 12월 13일 일요일 정오(서울)로 하고 커플을 만든다. 12월 14일~20일 주는 다음 주다. */
    private void beforeTheWeek() {
        at(seoul("2026-12-13", "12:00"));
    }

    /**
     * 시계를 먼저 맞춘 뒤 민지(초대한 사람)와 준호를 커플로 만든다. 액세스 토큰이 1시간이라 토큰을 받은 뒤에는
     * 시계를 크게 옮기지 않는다.
     */
    private void at(Instant now) {
        clock.setNow(now);
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
    }

    private Response theWeek() {
        return week(1);
    }

    private Response week(int weekOffset) {
        return week(weekOffset, minji);
    }

    private Response week(int weekOffset, Guest who) {
        Response response = api.get("/free-time?weekOffset=" + weekOffset, who.token());
        assertThat(response.status()).as("만날 시간 조회").isEqualTo(200);
        return response;
    }

    private static Instant seoul(String date, String time) {
        return LocalDate.parse(date).atTime(java.time.LocalTime.parse(time)).atZone(SEOUL).toInstant();
    }

    private static String sat(String time) {
        return SAT + "T" + time + ":00+09:00";
    }

    private static String sun(String time) {
        return SUN + "T" + time + ":00+09:00";
    }

    private static List<String> dates(Response week) {
        List<String> dates = new ArrayList<>();
        week.node("days").forEach(day -> dates.add(day.get("date").asString()));
        return dates;
    }

    private static JsonNode day(Response week, String date) {
        for (JsonNode day : week.node("days")) {
            if (day.get("date").asString().equals(date)) {
                return day;
            }
        }
        throw new AssertionError(date + "가 이 주에 없다");
    }

    private static String status(Response week, String date) {
        return day(week, date).get("status").asString();
    }

    /** 빈 시간을 서울 시각 "12:00~14:00"으로. 자정에 끝나면 "24:00"이다(스토리보드 결정 6). */
    private static List<String> slots(Response week, String date) {
        LocalDate day = LocalDate.parse(date);
        List<String> texts = new ArrayList<>();
        day(week, date).get("slots").forEach(slot -> texts.add(
                time(slot.get("start").asString(), day) + "~" + time(slot.get("end").asString(), day)));
        return texts;
    }

    private static String time(String instant, LocalDate day) {
        ZonedDateTime at = Instant.parse(instant).atZone(SEOUL);
        if (at.toLocalDate().equals(day.plusDays(1)) && at.getHour() == 0 && at.getMinute() == 0) {
            return "24:00";
        }
        return String.format("%02d:%02d", at.getHour(), at.getMinute());
    }
}
