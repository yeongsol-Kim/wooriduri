package com.wooriduri.schedule;

import static com.wooriduri.support.ScheduleFixture.SEOUL;
import static com.wooriduri.support.ScheduleFixture.allDay;
import static com.wooriduri.support.ScheduleFixture.fill;
import static com.wooriduri.support.ScheduleFixture.idsOn;
import static com.wooriduri.support.ScheduleFixture.instant;
import static com.wooriduri.support.ScheduleFixture.scheduleIds;
import static com.wooriduri.support.ScheduleFixture.timed;
import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.ScheduleFixture;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

/** 일정 등록(일정 AC-1~6). */
class ScheduleCreateTest extends IntegrationTest {

    private CoupleFixture couples;
    private ScheduleFixture schedules;

    @BeforeEach
    void setUpFixtures() {
        couples = new CoupleFixture(api, jdbc);
        schedules = new ScheduleFixture(api);
    }

    /** 테스트끼리 DB를 함께 쓰므로 그 사람이 만든 일정만 센다. */
    private int scheduleRows(Guest owner) {
        return jdbc.queryForObject("SELECT count(*) FROM schedule WHERE owner_id = ?", Integer.class, owner.id());
    }

    @Test
    @DisplayName("[schedule AC-1] 끝 시각 없이 등록한 시간 일정은 끝 미정으로 저장되고 그날 캘린더에 보인다")
    void openEndedTimedSchedule() {
        Guest minji = couples.guest("민지");
        Map<String, Object> body = timed("PERSONAL", "저녁 약속", "2026-12-20T19:00:00+09:00", null);
        body.put("location", "강남역");

        Response created = schedules.create(minji, body);

        assertThat(created.status()).isEqualTo(201);
        assertThat(created.text("title")).isEqualTo("저녁 약속");
        assertThat(created.text("location")).isEqualTo("강남역");
        assertThat(instant(created.node("startAt"))).isEqualTo(Instant.parse("2026-12-20T10:00:00Z"));
        assertThat(created.node("endAt").isNull()).isTrue();
        assertThat(created.text("kind")).isEqualTo("PERSONAL");
        assertThat(created.node("editable").asBoolean()).isTrue();
        long id = created.node("id").asLong();

        Response calendar = schedules.calendarOk(minji, "2026-12", SEOUL);
        assertThat(idsOn(calendar, "2026-12-20")).containsExactly(id);
        assertThat(fill(calendar, "2026-12-20")).isEqualTo("INVITER");
    }

    @Test
    @DisplayName("[schedule AC-1-1] 끝 시각을 정한 시간 일정은 시작과 끝이 저장된다")
    void timedScheduleWithEnd() {
        Guest minji = couples.guest("민지");

        Response created = schedules.create(minji,
                timed("PERSONAL", "영화", "2026-12-21T19:00:00+09:00", "2026-12-21T21:00:00+09:00"));

        assertThat(created.status()).isEqualTo(201);
        assertThat(instant(created.node("startAt"))).isEqualTo(Instant.parse("2026-12-21T10:00:00Z"));
        assertThat(instant(created.node("endAt"))).isEqualTo(Instant.parse("2026-12-21T12:00:00Z"));
        Response calendar = schedules.calendarOk(minji, "2026-12", SEOUL);
        assertThat(idsOn(calendar, "2026-12-21")).containsExactly(created.node("id").asLong());
    }

    @Test
    @DisplayName("[schedule AC-2] 여러 날 종일 일정은 걸친 모든 날짜에 보인다")
    void multiDayAllDaySchedule() {
        Guest minji = couples.guest("민지");

        long id = schedules.created(minji, allDay("PERSONAL", "제주 여행", "2026-12-24", "2026-12-26"));

        Response calendar = schedules.calendarOk(minji, "2026-12", SEOUL);
        for (String date : List.of("2026-12-24", "2026-12-25", "2026-12-26")) {
            assertThat(idsOn(calendar, date)).as(date).containsExactly(id);
        }
        assertThat(idsOn(calendar, "2026-12-23")).isEmpty();
        assertThat(idsOn(calendar, "2026-12-27")).isEmpty();
    }

    static Stream<Arguments> invalidInputs() {
        Map<String, Object> blankTitle = timed("PERSONAL", "   ", "2026-12-20T19:00:00+09:00", null);
        Map<String, Object> longTitle = timed("PERSONAL", "가".repeat(31), "2026-12-20T19:00:00+09:00", null);
        Map<String, Object> endBeforeStart = timed("PERSONAL", "영화",
                "2026-12-21T19:00:00+09:00", "2026-12-21T18:00:00+09:00");
        Map<String, Object> endEqualsStart = timed("PERSONAL", "영화",
                "2026-12-21T19:00:00+09:00", "2026-12-21T19:00:00+09:00");
        Map<String, Object> endDateBeforeStart = allDay("PERSONAL", "여행", "2026-12-26", "2026-12-24");
        Map<String, Object> allDayTooLong = allDay("PERSONAL", "출장", "2026-12-01", "2026-12-31");
        Map<String, Object> timedTooLong = timed("PERSONAL", "출장",
                "2026-12-01T09:00:00+09:00", "2026-12-31T09:00:01+09:00");
        Map<String, Object> longLocation = timed("PERSONAL", "약속", "2026-12-20T19:00:00+09:00", null);
        longLocation.put("location", "가".repeat(51));
        Map<String, Object> longMemo = timed("PERSONAL", "약속", "2026-12-20T19:00:00+09:00", null);
        longMemo.put("memo", "가".repeat(501));
        Map<String, Object> allDayWithTime = allDay("PERSONAL", "여행", "2026-12-24", "2026-12-26");
        allDayWithTime.put("startAt", "2026-12-24T09:00:00+09:00");
        Map<String, Object> timedWithoutStart = timed("PERSONAL", "약속", null, null);
        return Stream.of(
                Arguments.of("제목이 공백뿐", blankTitle, "title"),
                Arguments.of("제목 31자", longTitle, "title"),
                Arguments.of("끝 시각이 시작보다 앞섬", endBeforeStart, "endAt"),
                Arguments.of("끝 시각이 시작과 같음", endEqualsStart, "endAt"),
                Arguments.of("종일 일정 끝 날짜가 시작보다 앞섬", endDateBeforeStart, "endDate"),
                Arguments.of("종일 일정 31일", allDayTooLong, "endDate"),
                Arguments.of("시간 일정 30일 초과", timedTooLong, "endAt"),
                Arguments.of("장소 51자", longLocation, "location"),
                Arguments.of("메모 501자", longMemo, "memo"),
                Arguments.of("종일 일정에 시각을 채움", allDayWithTime, "startAt"),
                Arguments.of("시간 일정에 시작 시각이 없음", timedWithoutStart, "startAt"));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("invalidInputs")
    @DisplayName("[schedule AC-3] 규칙에 맞지 않는 입력은 그 항목의 규칙 에러가 나고 저장되지 않는다")
    void invalidInputIsRejected(String why, Map<String, Object> body, String field) {
        Guest minji = couples.guest("민지");

        Response response = schedules.create(minji, body);

        assertThat(response.status()).as(why).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        List<String> fields = new java.util.ArrayList<>();
        response.node("fieldErrors").forEach(error -> fields.add(error.get("field").asString()));
        assertThat(fields).as(why).contains(field);
        assertThat(scheduleRows(minji)).isZero();
    }

    @Test
    @DisplayName("[schedule AC-3] 경계값은 저장된다: 제목 30자(앞뒤 공백 제외), 장소 50자, 메모 500자, 종일 30일, 시간 일정 30일")
    void boundaryValuesAreAccepted() {
        Guest minji = couples.guest("민지");
        Map<String, Object> timedBody = timed("PERSONAL", "  " + "가".repeat(30) + "  ",
                "2026-12-01T09:00:00+09:00", "2026-12-31T09:00:00+09:00");
        timedBody.put("location", "가".repeat(50));
        timedBody.put("memo", "가".repeat(500));

        Response timedCreated = schedules.create(minji, timedBody);
        Response allDayCreated = schedules.create(minji, allDay("PERSONAL", "출장", "2026-12-01", "2026-12-30"));

        assertThat(timedCreated.status()).isEqualTo(201);
        assertThat(timedCreated.text("title")).isEqualTo("가".repeat(30));
        assertThat(allDayCreated.status()).isEqualTo(201);
    }

    @Test
    @DisplayName("[schedule AC-4] 커플이 아니어도 내 일정을 등록하고 조회할 수 있다")
    void personalScheduleWithoutCouple() {
        Guest minji = couples.guest("민지");

        long id = schedules.created(minji, timed("PERSONAL", "운동", "2026-12-10T07:00:00+09:00", null));

        Response calendar = schedules.calendarOk(minji, "2026-12", SEOUL);
        assertThat(scheduleIds(calendar)).containsExactly(id);
        assertThat(fill(calendar, "2026-12-10")).isEqualTo("INVITER");
        assertThat(calendar.node("schedules").get(0).get("owner").get("role").asString()).isEqualTo("INVITER");
    }

    @Test
    @DisplayName("[schedule AC-5] 우리 일정은 두 사람의 캘린더에 한 번씩 보인다")
    void coupleScheduleShowsOnceForBoth() {
        Guest minji = couples.guest("민지");
        Guest junho = couples.guest("준호");
        couples.couple(minji, junho);

        long id = schedules.created(minji, allDay("COUPLE", "100일 데이트", "2026-12-18", "2026-12-18"));

        for (Guest member : List.of(minji, junho)) {
            Response calendar = schedules.calendarOk(member, "2026-12", SEOUL);
            assertThat(scheduleIds(calendar)).as(member.nickname()).containsExactly(id);
            assertThat(ScheduleFixture.schedule(calendar, id).get("kind").asString()).isEqualTo("COUPLE");
            assertThat(fill(calendar, "2026-12-18")).isEqualTo("COUPLE");
        }
    }

    @Test
    @DisplayName("[schedule AC-6] 커플이 아닌데 우리 일정을 등록하면 409 COUPLE_REQUIRED이고 저장되지 않는다")
    void coupleScheduleRequiresCouple() {
        Guest minji = couples.guest("민지");

        Response response = schedules.create(minji, allDay("COUPLE", "데이트", "2026-12-18", "2026-12-18"));

        assertThat(response.status()).isEqualTo(409);
        assertThat(response.text("code")).isEqualTo("COUPLE_REQUIRED");
        assertThat(scheduleRows(minji)).isZero();
    }
}
