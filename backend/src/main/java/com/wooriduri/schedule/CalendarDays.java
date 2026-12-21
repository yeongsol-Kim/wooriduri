package com.wooriduri.schedule;

import com.wooriduri.account.dto.PersonRole;
import com.wooriduri.schedule.dto.CalendarDay;
import com.wooriduri.schedule.dto.DayFill;
import com.wooriduri.todo.dto.TodoKind;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

/**
 * 날짜칸 계산(일정 명세 "캘린더 화면", AC-9-1~9-5). DB와 상관없는 계산만 한다. 앱은 결과를 그대로 그린다.
 */
final class CalendarDays {

    /** 하루 안의 순서: 종일 일정 먼저, 그다음 시작 시각 순(스토리보드 결정). 같으면 먼저 만든 것. */
    static final Comparator<Schedule> ORDER = (a, b) -> {
        if (a.isAllDay() != b.isAllDay()) {
            return a.isAllDay() ? -1 : 1;
        }
        int byStart = a.isAllDay()
                ? a.getStartDate().compareTo(b.getStartDate())
                : a.getStartAt().compareTo(b.getStartAt());
        return byStart != 0 ? byStart : a.getId().compareTo(b.getId());
    };

    private CalendarDays() {
    }

    /** 일정이 속하는 날짜 범위(첫날, 끝날)를 보는 사람의 시간대로 정한다. */
    record Span(LocalDate first, LocalDate last) {

        boolean contains(LocalDate date) {
            return !date.isBefore(first) && !date.isAfter(last);
        }
    }

    /**
     * 종일 일정: 시작 날짜부터 끝 날짜까지. 끝 시각이 있는 시간 일정: 시작부터 끝까지 걸친 모든 날(끝이 자정 정각이면 그 날은 빼고).
     * 끝 미정 일정: 시작한 날만.
     */
    static Span spanOf(Schedule schedule, ZoneId zone) {
        if (schedule.isAllDay()) {
            return new Span(schedule.getStartDate(), schedule.getEndDate());
        }
        LocalDate first = schedule.getStartAt().atZone(zone).toLocalDate();
        if (schedule.getEndAt() == null) {
            return new Span(first, first);
        }
        LocalDate last = schedule.getEndAt().minusNanos(1).atZone(zone).toLocalDate();
        return new Span(first, last);
    }

    /**
     * 그달 1일부터 말일까지의 날짜칸. schedules는 ORDER로 정렬되어 있어야 한다.
     * roleOf는 내 일정을 만든 사람의 색(역할)이다. todoDays는 완료하지 않은 할 일이 마감인 날이다(할 일 AC-11, 11-1).
     */
    static List<CalendarDay> of(YearMonth month, List<Schedule> schedules, ZoneId zone,
            Function<Schedule, PersonRole> roleOf, Map<LocalDate, List<TodoKind>> todoDots) {
        List<Span> spans = schedules.stream().map(s -> spanOf(s, zone)).toList();
        List<CalendarDay> days = new ArrayList<>();
        for (int day = 1; day <= month.lengthOfMonth(); day++) {
            LocalDate date = month.atDay(day);
            List<Long> ids = new ArrayList<>();
            Set<PersonRole> personal = EnumSet.noneOf(PersonRole.class);
            boolean couple = false;
            for (int i = 0; i < schedules.size(); i++) {
                if (!spans.get(i).contains(date)) {
                    continue;
                }
                Schedule schedule = schedules.get(i);
                ids.add(schedule.getId());
                if (schedule.isCouple()) {
                    couple = true;
                } else {
                    personal.add(roleOf.apply(schedule));
                }
            }
            DayFill fill = fill(couple, personal);
            List<PersonRole> dots = fill == DayFill.COUPLE ? List.copyOf(personal) : List.of();
            List<TodoKind> todos = todoDots.getOrDefault(date, List.of());
            days.add(new CalendarDay(date, fill, dots, !todos.isEmpty(), List.copyOf(todos), ids));
        }
        return days;
    }

    private static DayFill fill(boolean couple, Set<PersonRole> personal) {
        if (couple) {
            return DayFill.COUPLE;
        }
        if (personal.size() == 2) {
            return DayFill.BOTH;
        }
        if (personal.contains(PersonRole.INVITER)) {
            return DayFill.INVITER;
        }
        if (personal.contains(PersonRole.INVITEE)) {
            return DayFill.INVITEE;
        }
        return DayFill.NONE;
    }
}
