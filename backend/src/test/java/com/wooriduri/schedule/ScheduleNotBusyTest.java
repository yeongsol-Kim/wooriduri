package com.wooriduri.schedule;

import static com.wooriduri.support.ScheduleFixture.SEOUL;
import static com.wooriduri.support.ScheduleFixture.allDay;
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
 * 일정 바쁘지 않음(일정 AC-27~32). 민지가 초대한 사람(주황), 준호가 초대받은 사람(파랑)이다.
 * 바쁘지 않음 일정은 캘린더에는 그대로 보이고, 만날 시간 찾기에서만 빠진다(2026-12-23 사람 결정).
 * 만날 시간은 12월 13일 일요일 정오를 지금으로 두고 다음 주(12월 14일~20일)를 본다(만날 시간 찾기 테스트와 같다).
 */
class ScheduleNotBusyTest extends IntegrationTest {

    private static final String SATURDAY = "2026-12-19";
    private static final String SUNDAY = "2026-12-20";
    private static final List<String> WHOLE_DAY_FREE = List.of("09:00~24:00");

    private CoupleFixture couples;
    private ScheduleFixture schedules;
    private Guest minji;
    private Guest junho;

    @BeforeEach
    void setUpFixture() {
        couples = new CoupleFixture(api, jdbc);
        schedules = new ScheduleFixture(api);
        clock.setNow(LocalDate.parse("2026-12-13").atTime(LocalTime.NOON).atZone(ZoneId.of(SEOUL)).toInstant());
    }

    @Test
    @DisplayName("[schedule AC-27] 바쁘지 않음으로 등록한 종일 일정은 저장되고, 날짜칸은 그 사람 색으로 칠하고, 두 사람 모두 바쁘지 않음 표시를 받는다")
    void createNotBusy() {
        coupled();
        Response created = schedules.create(minji, notBusy(allDay("PERSONAL", "엄마 생일", SUNDAY, SUNDAY)));

        assertThat(created.status()).isEqualTo(201);
        assertThat(created.node("notBusy").asBoolean()).isTrue();
        long id = created.node("id").asLong();

        assertThat(schedules.get(minji, id).node("notBusy").asBoolean()).isTrue();
        Response partner = schedules.get(junho, id);
        assertThat(partner.node("notBusy").asBoolean()).isTrue();
        assertThat(partner.text("title")).isEqualTo("엄마 생일");

        Response calendar = schedules.calendarOk(junho, "2026-12", SEOUL);
        assertThat(fill(calendar, SUNDAY)).as("캘린더 색은 그대로").isEqualTo("INVITER");
        assertThat(idsOn(calendar, SUNDAY)).containsExactly(id);
        assertThat(schedule(calendar, id).get("notBusy").asBoolean()).isTrue();
    }

    @Test
    @DisplayName("[schedule AC-28] 바쁘지 않음을 정하지 않고 등록하면 꺼진 채로 저장되고 만날 시간 찾기에서 바쁜 시간이다")
    void busyByDefault() {
        coupled();
        long id = schedules.created(minji, allDay("PERSONAL", "엄마 생일", SATURDAY, SATURDAY));

        assertThat(schedules.get(minji, id).node("notBusy").asBoolean()).isFalse();
        assertThat(schedules.get(junho, id).node("notBusy").asBoolean()).isFalse();
        assertThat(slots(freeTime(junho), SATURDAY)).isEmpty();
    }

    @Test
    @DisplayName("[schedule AC-29] 바쁘지 않음인 종일·시간·끝 미정 일정은 만날 시간 찾기에서 없는 것과 같다")
    void notBusySchedulesAreIgnored() {
        coupled();
        schedules.created(minji, notBusy(allDay("PERSONAL", "엄마 생일", SATURDAY, SATURDAY)));
        schedules.created(minji, notBusy(timed("PERSONAL", "온라인 강의", SATURDAY + "T14:00:00+09:00", SATURDAY + "T18:00:00+09:00")));
        schedules.created(junho, notBusy(timed("PERSONAL", "게임", SATURDAY + "T19:00:00+09:00", null)));
        // 같은 주의 바쁜 일정은 그대로 바쁜 시간이다
        schedules.created(minji, timed("PERSONAL", "면접", SUNDAY + "T14:00:00+09:00", SUNDAY + "T18:00:00+09:00"));

        Response week = freeTime(junho);

        assertThat(week.status()).isEqualTo(200);
        assertThat(slots(week, SATURDAY)).isEqualTo(WHOLE_DAY_FREE);
        assertThat(slots(week, SUNDAY)).containsExactly("09:00~14:00", "18:00~24:00");
    }

    @Test
    @DisplayName("[schedule AC-30] 바쁘지 않음인 우리 일정은 두 사람 모두의 만날 시간 찾기에서 빠진다")
    void notBusyCoupleScheduleIsIgnored() {
        coupled();
        schedules.created(junho, notBusy(timed("COUPLE", "산책", SATURDAY + "T14:00:00+09:00", SATURDAY + "T18:00:00+09:00")));

        assertThat(slots(freeTime(minji), SATURDAY)).isEqualTo(WHOLE_DAY_FREE);
        assertThat(slots(freeTime(junho), SATURDAY)).isEqualTo(WHOLE_DAY_FREE);
    }

    @Test
    @DisplayName("[schedule AC-31] 수정에서 바쁘지 않음을 켜고 끄면 만날 시간 찾기에 바로 반영된다")
    void toggleNotBusy() {
        coupled();
        long id = schedules.created(minji, timed("PERSONAL", "면접", SATURDAY + "T14:00:00+09:00", SATURDAY + "T18:00:00+09:00"));
        assertThat(slots(freeTime(junho), SATURDAY)).containsExactly("09:00~14:00", "18:00~24:00");

        Map<String, Object> on = schedules.editable(minji, id);
        on.put("notBusy", true);
        Response turnedOn = schedules.put(minji, id, on);
        assertThat(turnedOn.status()).isEqualTo(200);
        assertThat(turnedOn.node("notBusy").asBoolean()).isTrue();
        assertThat(slots(freeTime(junho), SATURDAY)).isEqualTo(WHOLE_DAY_FREE);

        Map<String, Object> off = schedules.editable(minji, id);
        off.put("notBusy", false);
        Response turnedOff = schedules.put(minji, id, off);
        assertThat(turnedOff.status()).isEqualTo(200);
        assertThat(turnedOff.node("notBusy").asBoolean()).isFalse();
        assertThat(slots(freeTime(junho), SATURDAY)).containsExactly("09:00~14:00", "18:00~24:00");
    }

    @Test
    @DisplayName("[schedule AC-31] 수정할 때 바쁘지 않음을 보내지 않으면 원래 값을 그대로 둔다")
    void updateWithoutNotBusyKeepsIt() {
        coupled();
        long id = schedules.created(minji, notBusy(allDay("PERSONAL", "엄마 생일", SATURDAY, SATURDAY)));

        // 바쁘지 않음을 모르는 예전 앱처럼 바쁘지 않음 없이 제목만 바꾼다
        Map<String, Object> body = schedules.editable(minji, id);
        body.put("title", "엄마 생신");
        Response updated = schedules.put(minji, id, body);

        assertThat(updated.status()).isEqualTo(200);
        assertThat(updated.node("notBusy").asBoolean()).isTrue();
        assertThat(updated.text("title")).isEqualTo("엄마 생신");
        assertThat(slots(freeTime(junho), SATURDAY)).isEqualTo(WHOLE_DAY_FREE);
    }

    @Test
    @DisplayName("[schedule AC-32] 나만 보기이면서 바쁘지 않음인 일정은 상대에게 '비공개 일정'과 시간, 바쁘지 않음 표시만 보이고 만날 시간 찾기에서 빠진다")
    void privateAndNotBusy() {
        coupled();
        Map<String, Object> body = notBusy(timed("PERSONAL", "병원", SATURDAY + "T14:00:00+09:00", SATURDAY + "T18:00:00+09:00"));
        body.put("memo", "검사 결과 듣기");
        body.put("visibility", "PRIVATE");
        long id = schedules.created(minji, body);

        Response partner = schedules.get(junho, id);
        assertThat(partner.status()).isEqualTo(200);
        assertThat(partner.text("visibility")).isEqualTo("PRIVATE");
        assertThat(partner.text("title")).isEqualTo("비공개 일정");
        assertThat(partner.node("memo").isNull()).isTrue();
        assertThat(partner.node("notBusy").asBoolean()).isTrue();
        assertThat(partner.body().toString()).doesNotContain("병원", "검사 결과 듣기");
        assertThat(slots(freeTime(junho), SATURDAY)).isEqualTo(WHOLE_DAY_FREE);
    }

    // ───────── 도우미 ─────────

    private void coupled() {
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
    }

    private static Map<String, Object> notBusy(Map<String, Object> body) {
        body.put("notBusy", true);
        return body;
    }

    /** 다음 주(12월 14일~20일)의 만날 시간. */
    private Response freeTime(Guest who) {
        return api.get("/free-time?weekOffset=1", who.token());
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
