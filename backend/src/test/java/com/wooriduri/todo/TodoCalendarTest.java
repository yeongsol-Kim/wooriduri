package com.wooriduri.todo;

import static com.wooriduri.support.ScheduleFixture.SEOUL;
import static com.wooriduri.support.ScheduleFixture.allDay;
import static com.wooriduri.support.ScheduleFixture.day;
import static com.wooriduri.support.ScheduleFixture.fill;
import static com.wooriduri.support.ScheduleFixture.timed;
import static org.assertj.core.api.Assertions.assertThat;

import com.wooriduri.support.ApiClient.Response;
import com.wooriduri.support.CoupleFixture;
import com.wooriduri.support.CoupleFixture.Guest;
import com.wooriduri.support.IntegrationTest;
import com.wooriduri.support.ScheduleFixture;
import com.wooriduri.support.TodoFixture;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * 할 일의 캘린더 체크 표시와 만날 시간 찾기(할 일 AC-11, 11-1, 12).
 * 지금은 2026년 12월 14일 월요일 정오(서울)이고, 이번 주는 12월 14일 월요일 ~ 20일 일요일이다.
 */
class TodoCalendarTest extends IntegrationTest {

    private CoupleFixture couples;
    private ScheduleFixture schedules;
    private TodoFixture todos;
    private Guest minji;
    private Guest junho;

    @BeforeEach
    void setUpCouple() {
        couples = new CoupleFixture(api, jdbc);
        schedules = new ScheduleFixture(api);
        todos = new TodoFixture(api);
        minji = couples.guest("민지");
        junho = couples.guest("준호");
        couples.couple(minji, junho);
    }

    private static List<String> todoDays(Response calendar) {
        List<String> days = new ArrayList<>();
        calendar.node("days").forEach(day -> {
            if (day.get("hasTodo").asBoolean()) {
                days.add(day.get("date").asString());
            }
        });
        return days;
    }

    @Test
    @DisplayName("[todo AC-11] 12월 20일 마감인 민지의 개인 할 일과 우리 할 일이 있으면 민지는 둘 다, 준호는 우리 할 일 때문에 20일에 체크 표시를 본다")
    void checkMarkOnDueDate() {
        todos.created(minji, "PERSONAL", "준호 생일 선물 사기", "2026-12-20");
        todos.created(minji, "COUPLE", "케이크 예약", "2026-12-20");
        todos.created(minji, "PERSONAL", "카드 쓰기", "2026-12-25");

        assertThat(todoDays(schedules.calendarOk(minji, "2026-12", SEOUL))).containsExactly("2026-12-20", "2026-12-25");
        assertThat(todoDays(schedules.calendarOk(junho, "2026-12", SEOUL))).containsExactly("2026-12-20");
    }

    @Test
    @DisplayName("[todo AC-11] 준호에게 체크 표시를 내는 것은 우리 할 일뿐이다. 민지의 개인 할 일만 있으면 준호의 날짜에는 없다")
    void partnerPersonalTodoNotMarked() {
        todos.created(minji, "PERSONAL", "준호 생일 선물 사기", "2026-12-20");

        assertThat(todoDays(schedules.calendarOk(minji, "2026-12", SEOUL))).containsExactly("2026-12-20");
        assertThat(todoDays(schedules.calendarOk(junho, "2026-12", SEOUL))).isEmpty();
    }

    @Test
    @DisplayName("[todo AC-11] 할 일은 날짜칸 색과 그날 일정 목록을 바꾸지 않는다")
    void todoDoesNotChangeFill() {
        long party = schedules.created(junho, allDay("PERSONAL", "회식", "2026-12-20", "2026-12-20"));
        Response before = schedules.calendarOk(minji, "2026-12", SEOUL);
        Response beforeJunho = schedules.calendarOk(junho, "2026-12", SEOUL);

        todos.created(minji, "PERSONAL", "준호 생일 선물 사기", "2026-12-20");
        todos.created(minji, "COUPLE", "케이크 예약", "2026-12-20");
        todos.created(minji, "COUPLE", "장보기", "2026-12-21");

        Response after = schedules.calendarOk(minji, "2026-12", SEOUL);
        Response afterJunho = schedules.calendarOk(junho, "2026-12", SEOUL);
        assertThat(fill(after, "2026-12-20")).isEqualTo(fill(before, "2026-12-20")).isEqualTo("INVITEE");
        assertThat(fill(after, "2026-12-21")).isEqualTo("NONE");
        assertThat(fill(afterJunho, "2026-12-20")).isEqualTo(fill(beforeJunho, "2026-12-20"));
        assertThat(day(after, "2026-12-20").get("scheduleIds").get(0).asLong()).isEqualTo(party);
        assertThat(after.node("schedules")).isEqualTo(before.node("schedules"));
        assertThat(day(after, "2026-12-20").get("hasTodo").asBoolean()).isTrue();
    }

    @Test
    @DisplayName("[todo AC-11] 마감일이 없는 할 일과 다른 달 마감인 할 일은 이 달에 체크 표시를 내지 않는다")
    void onlyDueDatesInMonth() {
        todos.created(minji, "PERSONAL", "운동화 빨기", null);
        todos.created(minji, "PERSONAL", "새해 계획", "2027-01-01");
        todos.created(minji, "COUPLE", "지난달 정산", "2026-11-30");

        assertThat(todoDays(schedules.calendarOk(minji, "2026-12", SEOUL))).isEmpty();
        assertThat(todoDays(schedules.calendarOk(minji, "2027-01", SEOUL))).containsExactly("2027-01-01");
    }

    @Test
    @DisplayName("[todo AC-11-1] 그날 마감인 유일한 할 일을 완료하면 체크 표시가 없고, 미완료로 되돌리면 다시 보인다")
    void completedTodoNotMarked() {
        long cake = todos.created(minji, "COUPLE", "케이크 예약", "2026-12-20");

        todos.complete(junho, cake);
        assertThat(todoDays(schedules.calendarOk(minji, "2026-12", SEOUL))).isEmpty();
        assertThat(todoDays(schedules.calendarOk(junho, "2026-12", SEOUL))).isEmpty();

        todos.uncomplete(minji, cake);
        assertThat(todoDays(schedules.calendarOk(minji, "2026-12", SEOUL))).containsExactly("2026-12-20");
    }

    @Test
    @DisplayName("[todo AC-11-1] 같은 날 마감인 할 일 중 하나라도 남아 있으면 체크 표시가 보인다")
    void oneLeftStillMarked() {
        long cake = todos.created(minji, "COUPLE", "케이크 예약", "2026-12-20");
        todos.created(minji, "PERSONAL", "선물 포장", "2026-12-20");

        todos.complete(minji, cake);

        assertThat(todoDays(schedules.calendarOk(minji, "2026-12", SEOUL))).containsExactly("2026-12-20");
        assertThat(todoDays(schedules.calendarOk(junho, "2026-12", SEOUL))).isEmpty();
    }

    @Test
    @DisplayName("[todo AC-12] 토요일 마감인 할 일이 있어도 그 주 만날 시간 찾기 결과는 할 일이 없을 때와 같다")
    void freeTimeUnaffected() {
        schedules.created(minji, timed("PERSONAL", "치과", "2026-12-19T10:00:00+09:00", "2026-12-19T12:00:00+09:00"));
        Response before = api.get("/free-time?weekOffset=0", minji.token());
        assertThat(before.status()).isEqualTo(200);

        todos.created(minji, "PERSONAL", "준호 생일 선물 사기", "2026-12-19");
        todos.created(junho, "COUPLE", "여행 숙소 예약", "2026-12-19");
        todos.created(junho, "PERSONAL", "민지 선물 사기", "2026-12-19");

        Response after = api.get("/free-time?weekOffset=0", minji.token());
        assertThat(after.status()).isEqualTo(200);
        assertThat(after.body()).isEqualTo(before.body());
    }
}
