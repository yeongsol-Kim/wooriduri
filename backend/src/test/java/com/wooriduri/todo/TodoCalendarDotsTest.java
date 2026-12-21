package com.wooriduri.todo;

import static com.wooriduri.support.ScheduleFixture.SEOUL;
import static com.wooriduri.support.ScheduleFixture.day;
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
 * 캘린더 할 일 점의 개수와 종류(할 일 AC-11-2). 우리 할 일 먼저, 그다음 내 개인 할 일, 합쳐 3개까지.
 * 지금은 2026년 12월 14일 월요일 정오(서울)다.
 */
class TodoCalendarDotsTest extends IntegrationTest {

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

    private static List<String> dots(Response calendar, String date) {
        List<String> kinds = new ArrayList<>();
        day(calendar, date).get("todoDots").forEach(kind -> kinds.add(kind.asString()));
        return kinds;
    }

    @Test
    @DisplayName("[todo AC-11-2] 민지는 20일에 우리 할 일 점 1개와 내 할 일 점 1개, 21일에 우리 2개와 내 것 1개(합쳐 3개)를 본다. 준호는 우리 할 일 점만 본다")
    void dotsPerTodoUpToThree() {
        todos.created(minji, "PERSONAL", "준호 생일 선물 사기", "2026-12-20");
        todos.created(minji, "COUPLE", "케이크 예약", "2026-12-20");
        todos.created(junho, "COUPLE", "장보기", "2026-12-21");
        todos.created(minji, "COUPLE", "꽃 주문", "2026-12-21");
        todos.created(minji, "PERSONAL", "카드 쓰기", "2026-12-21");
        todos.created(minji, "PERSONAL", "포장지 사기", "2026-12-21");
        todos.created(minji, "PERSONAL", "리본 사기", "2026-12-21");

        Response mine = schedules.calendarOk(minji, "2026-12", SEOUL);
        assertThat(dots(mine, "2026-12-20")).containsExactly("COUPLE", "PERSONAL");
        assertThat(dots(mine, "2026-12-21")).containsExactly("COUPLE", "COUPLE", "PERSONAL");
        assertThat(dots(mine, "2026-12-22")).isEmpty();

        Response his = schedules.calendarOk(junho, "2026-12", SEOUL);
        assertThat(dots(his, "2026-12-20")).containsExactly("COUPLE");
        assertThat(dots(his, "2026-12-21")).containsExactly("COUPLE", "COUPLE");
    }

    @Test
    @DisplayName("[todo AC-11-2] 우리 할 일이 4개면 점은 우리 할 일 3개다")
    void coupleTodosFillThreeDots() {
        for (String title : List.of("하나", "둘", "셋", "넷")) {
            todos.created(minji, "COUPLE", title, "2026-12-24");
        }
        todos.created(minji, "PERSONAL", "카드 쓰기", "2026-12-24");

        assertThat(dots(schedules.calendarOk(minji, "2026-12", SEOUL), "2026-12-24"))
                .containsExactly("COUPLE", "COUPLE", "COUPLE");
    }

    @Test
    @DisplayName("[todo AC-11-2] 완료한 할 일은 점을 내지 않고, 점이 있는 날만 hasTodo가 참이다")
    void completedTodoHasNoDot() {
        long cake = todos.created(minji, "COUPLE", "케이크 예약", "2026-12-20");
        todos.created(minji, "PERSONAL", "카드 쓰기", "2026-12-20");
        todos.complete(minji, cake);

        Response mine = schedules.calendarOk(minji, "2026-12", SEOUL);
        assertThat(dots(mine, "2026-12-20")).containsExactly("PERSONAL");
        assertThat(day(mine, "2026-12-20").get("hasTodo").asBoolean()).isTrue();
        assertThat(day(mine, "2026-12-19").get("hasTodo").asBoolean()).isFalse();

        Response his = schedules.calendarOk(junho, "2026-12", SEOUL);
        assertThat(dots(his, "2026-12-20")).isEmpty();
        assertThat(day(his, "2026-12-20").get("hasTodo").asBoolean()).isFalse();
    }

    @Test
    @DisplayName("[todo AC-11-2] 커플이 아닌 사람은 내 할 일 점만 본다")
    void soloSeesPersonalDots() {
        Guest solo = couples.guest("혼자");
        todos.created(solo, "PERSONAL", "운동", "2026-12-18");
        todos.created(solo, "PERSONAL", "청소", "2026-12-18");

        assertThat(dots(schedules.calendarOk(solo, "2026-12", SEOUL), "2026-12-18")).containsExactly("PERSONAL", "PERSONAL");
    }
}
