package com.wooriduri.schedule;

import static com.wooriduri.support.ScheduleFixture.SEOUL;
import static com.wooriduri.support.ScheduleFixture.allDay;
import static com.wooriduri.support.ScheduleFixture.dots;
import static com.wooriduri.support.ScheduleFixture.fill;
import static com.wooriduri.support.ScheduleFixture.idsOn;
import static com.wooriduri.support.ScheduleFixture.schedule;
import static com.wooriduri.support.ScheduleFixture.timed;
import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.ScheduleFixture;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/**
 * 일정 나만 보기(일정 AC-21~26). 민지가 초대한 사람(주황), 준호가 초대받은 사람(파랑)이다.
 * 나만 보기 일정은 상대에게 시간만 보이고, 제목 자리에는 서버가 "비공개 일정"을 넣는다(2026-12-21 사람 결정).
 */
class ScheduleVisibilityTest extends IntegrationTest {

    private static final String HIDDEN_TITLE = "비공개 일정";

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
    @DisplayName("[schedule AC-21] 나만 보기로 등록한 일정은 저장되고, 만든 사람에게는 제목, 시간, 장소, 메모가 모두 보인다")
    void ownerSeesPrivateSchedule() {
        coupled();
        Response created = schedules.create(minji, hospital());

        assertThat(created.status()).isEqualTo(201);
        assertThat(created.text("visibility")).isEqualTo("PRIVATE");
        long id = created.node("id").asLong();

        Response mine = schedules.get(minji, id);
        assertThat(mine.text("visibility")).isEqualTo("PRIVATE");
        assertThat(mine.text("title")).isEqualTo("병원");
        assertThat(mine.text("location")).isEqualTo("강남 내과");
        assertThat(mine.text("memo")).isEqualTo("검사 결과 듣기");
        assertThat(mine.node("editable").asBoolean()).isTrue();

        JsonNode inCalendar = schedule(schedules.calendarOk(minji, "2026-12", SEOUL), id);
        assertThat(inCalendar.get("title").asString()).isEqualTo("병원");
        assertThat(inCalendar.get("memo").asString()).isEqualTo("검사 결과 듣기");
    }

    @Test
    @DisplayName("[schedule AC-22] 공개 범위를 정하지 않고 등록하면 같이 보기로 저장된다")
    void sharedByDefault() {
        coupled();
        long id = schedules.created(minji, timed("PERSONAL", "치과", "2026-12-22T10:00:00+09:00", null));

        assertThat(schedules.get(minji, id).text("visibility")).isEqualTo("SHARED");
        Response partner = schedules.get(junho, id);
        assertThat(partner.text("visibility")).isEqualTo("SHARED");
        assertThat(partner.text("title")).isEqualTo("치과");
    }

    @Test
    @DisplayName("[schedule AC-23] 상대의 나만 보기 일정은 캘린더에서 그 사람 색으로 칠하고 그날 목록에 '비공개 일정'과 시간만 보인다")
    void partnerSeesTimeOnlyInCalendar() {
        coupled();
        long id = schedules.created(minji, hospital());

        Response calendar = schedules.calendarOk(junho, "2026-12", SEOUL);

        assertThat(fill(calendar, "2026-12-22")).isEqualTo("INVITER");
        assertThat(idsOn(calendar, "2026-12-22")).containsExactly(id);
        JsonNode hidden = schedule(calendar, id);
        assertHiddenFromPartner(hidden);
        assertThat(calendar.body().toString()).doesNotContain("병원", "강남 내과", "검사 결과 듣기");
    }

    @Test
    @DisplayName("[schedule AC-23] 상대가 나만 보기 일정 하나를 열어도 '비공개 일정'과 시간만 받는다")
    void partnerSeesTimeOnlyInDetail() {
        coupled();
        long id = schedules.created(minji, hospital());

        Response response = schedules.get(junho, id);

        assertThat(response.status()).isEqualTo(200);
        assertHiddenFromPartner(response.body());
        assertThat(response.body().toString()).doesNotContain("병원", "강남 내과", "검사 결과 듣기");
    }

    @Test
    @DisplayName("[schedule AC-23] 우리 일정이 있는 날의 나만 보기 일정도 상대에게 그 사람 색 점으로 보인다")
    void privateScheduleKeepsDotOnCoupleDay() {
        coupled();
        long ours = schedules.created(junho, allDay("COUPLE", "크리스마스 데이트", "2026-12-24", "2026-12-24"));
        Map<String, Object> body = timed("PERSONAL", "선물 사기", "2026-12-24T10:00:00+09:00", "2026-12-24T11:00:00+09:00");
        body.put("visibility", "PRIVATE");
        long hidden = schedules.created(minji, body);

        Response calendar = schedules.calendarOk(junho, "2026-12", SEOUL);

        assertThat(fill(calendar, "2026-12-24")).isEqualTo("COUPLE");
        assertThat(dots(calendar, "2026-12-24")).containsExactly("INVITER");
        assertThat(idsOn(calendar, "2026-12-24")).containsExactlyInAnyOrder(ours, hidden);
        assertThat(schedule(calendar, hidden).get("title").asString()).isEqualTo(HIDDEN_TITLE);
    }

    @Test
    @DisplayName("[schedule AC-23] 커플이 되기 전에 나만 보기로 등록한 일정도 커플이 된 뒤 상대에게 시간만 보인다")
    void privateBeforeCouple() {
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        long id = schedules.created(minji, hospital());
        couples.couple(minji, junho);

        assertHiddenFromPartner(schedules.get(junho, id).body());
        assertHiddenFromPartner(schedule(schedules.calendarOk(junho, "2026-12", SEOUL), id));
    }

    @Test
    @DisplayName("[schedule AC-24] 나만 보기 일정도 만날 시간 찾기에서 바쁜 시간이다")
    void privateScheduleIsBusy() {
        // 2026-12-19 토요일이 든 주를 다음 주로 보도록 지금을 12월 13일 일요일 정오로 둔다(만날 시간 찾기 테스트와 같다)
        clock.setNow(LocalDate.parse("2026-12-13").atTime(LocalTime.NOON).atZone(ZoneId.of(SEOUL)).toInstant());
        coupled();
        Map<String, Object> body = timed("PERSONAL", "면접", "2026-12-19T14:00:00+09:00", "2026-12-19T18:00:00+09:00");
        body.put("visibility", "PRIVATE");
        schedules.created(minji, body);

        Response week = api.get("/free-time?weekOffset=1", junho.token());

        assertThat(week.status()).isEqualTo(200);
        assertThat(slots(week, "2026-12-19")).containsExactly("09:00~14:00", "18:00~24:00");
    }

    @Test
    @DisplayName("[schedule AC-25] 나만 보기를 같이 보기로 바꾸면 상대도 제목, 장소, 메모를 보고, 다시 나만 보기로 바꾸면 시간만 본다")
    void changeVisibility() {
        coupled();
        long id = schedules.created(minji, hospital());

        Map<String, Object> toShared = schedules.editable(minji, id);
        toShared.put("visibility", "SHARED");
        assertThat(schedules.put(minji, id, toShared).status()).isEqualTo(200);

        Response shared = schedules.get(junho, id);
        assertThat(shared.text("visibility")).isEqualTo("SHARED");
        assertThat(shared.text("title")).isEqualTo("병원");
        assertThat(shared.text("location")).isEqualTo("강남 내과");
        assertThat(shared.text("memo")).isEqualTo("검사 결과 듣기");

        Map<String, Object> toPrivate = schedules.editable(minji, id);
        toPrivate.put("visibility", "PRIVATE");
        assertThat(schedules.put(minji, id, toPrivate).status()).isEqualTo(200);

        assertHiddenFromPartner(schedules.get(junho, id).body());
    }

    @Test
    @DisplayName("[schedule AC-25] 수정할 때 공개 범위를 보내지 않으면 원래 공개 범위를 그대로 둔다")
    void updateWithoutVisibilityKeepsIt() {
        coupled();
        long id = schedules.created(minji, hospital());

        // 공개 범위를 모르는 예전 앱처럼 공개 범위 없이 제목만 바꾼다
        Map<String, Object> body = schedules.editable(minji, id);
        body.put("title", "정기 검진");
        Response updated = schedules.put(minji, id, body);

        assertThat(updated.status()).isEqualTo(200);
        assertThat(updated.text("visibility")).isEqualTo("PRIVATE");
        assertThat(updated.text("title")).isEqualTo("정기 검진");
        assertHiddenFromPartner(schedules.get(junho, id).body());
    }

    @Test
    @DisplayName("[schedule AC-26] 우리 일정을 나만 보기로 등록하면 공개 범위 에러가 나고 저장되지 않는다")
    void coupleScheduleCannotBePrivateOnCreate() {
        coupled();
        Map<String, Object> body = allDay("COUPLE", "100일 데이트", "2026-12-26", "2026-12-26");
        body.put("visibility", "PRIVATE");

        Response response = schedules.create(minji, body);

        assertVisibilityError(response);
        assertThat(idsOn(schedules.calendarOk(minji, "2026-12", SEOUL), "2026-12-26")).isEmpty();
    }

    @Test
    @DisplayName("[schedule AC-26] 우리 일정을 나만 보기로 수정하면 공개 범위 에러가 나고 바뀌지 않는다")
    void coupleScheduleCannotBePrivateOnUpdate() {
        coupled();
        long id = schedules.created(minji, allDay("COUPLE", "100일 데이트", "2026-12-26", "2026-12-26"));
        Map<String, Object> body = schedules.editable(junho, id);
        body.put("visibility", "PRIVATE");

        Response response = schedules.put(junho, id, body);

        assertVisibilityError(response);
        Response after = schedules.get(minji, id);
        assertThat(after.text("visibility")).isEqualTo("SHARED");
        assertThat(after.text("title")).isEqualTo("100일 데이트");
    }

    // ───────── 도우미 ─────────

    private void coupled() {
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
    }

    /** AC-21의 일정: "병원", 12월 22일 15:00~16:00, 장소 "강남 내과", 나만 보기. */
    private static Map<String, Object> hospital() {
        Map<String, Object> body = timed("PERSONAL", "병원", "2026-12-22T15:00:00+09:00", "2026-12-22T16:00:00+09:00");
        body.put("location", "강남 내과");
        body.put("memo", "검사 결과 듣기");
        body.put("visibility", "PRIVATE");
        return body;
    }

    private static void assertHiddenFromPartner(JsonNode schedule) {
        assertThat(schedule.get("visibility").asString()).isEqualTo("PRIVATE");
        assertThat(schedule.get("title").asString()).isEqualTo(HIDDEN_TITLE);
        assertThat(schedule.get("location").isNull()).as("장소는 보내지 않는다").isTrue();
        assertThat(schedule.get("memo").isNull()).as("메모는 보내지 않는다").isTrue();
        assertThat(Instant.parse(schedule.get("startAt").asString()))
                .isEqualTo(Instant.parse("2026-12-22T06:00:00Z"));
        assertThat(Instant.parse(schedule.get("endAt").asString()))
                .isEqualTo(Instant.parse("2026-12-22T07:00:00Z"));
        assertThat(schedule.get("editable").asBoolean()).isFalse();
    }

    private static void assertVisibilityError(Response response) {
        assertThat(response.status()).isEqualTo(400);
        assertThat(response.text("code")).isEqualTo("VALIDATION_FAILED");
        List<String> fields = new ArrayList<>();
        response.node("fieldErrors").forEach(error -> fields.add(error.get("field").asString()));
        assertThat(fields).containsExactly("visibility");
    }

    /** 빈 시간을 서울 시각 "12:00~14:00"으로. 자정에 끝나면 "24:00"이다. */
    private static List<String> slots(Response week, String date) {
        LocalDate day = LocalDate.parse(date);
        List<String> texts = new ArrayList<>();
        for (JsonNode found : week.node("days")) {
            if (found.get("date").asString().equals(date)) {
                found.get("slots").forEach(slot -> texts.add(
                        time(slot.get("start").asString(), day) + "~" + time(slot.get("end").asString(), day)));
            }
        }
        return texts;
    }

    private static String time(String instant, LocalDate day) {
        ZonedDateTime at = Instant.parse(instant).atZone(ZoneId.of(SEOUL));
        if (at.toLocalDate().equals(day.plusDays(1)) && at.getHour() == 0 && at.getMinute() == 0) {
            return "24:00";
        }
        return String.format("%02d:%02d", at.getHour(), at.getMinute());
    }
}
