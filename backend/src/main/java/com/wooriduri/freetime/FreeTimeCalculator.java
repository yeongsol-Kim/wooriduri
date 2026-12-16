package com.wooriduri.freetime;

import com.wooriduri.freetime.dto.FreeTimeDay;
import com.wooriduri.freetime.dto.FreeTimeStatus;
import com.wooriduri.freetime.dto.TimeSlot;
import com.wooriduri.schedule.BusyTime;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * 빈 시간 계산(만날 시간 찾기 계산 규칙 1~6). DB와 상관없는 순수 함수다: 바쁜 구간 목록, 시간대, 지금을 받아 날짜별 빈 구간을 준다
 * (아키텍처 3장). 장기 비전의 "지금 일정 중인가"도 같은 바쁜 구간으로 판단할 수 있다.
 */
final class FreeTimeCalculator {

    /** 활동 시간 09:00~24:00(정책 값). */
    static final LocalTime ACTIVITY_START = LocalTime.of(9, 0);

    /** 빈 시간 최소 길이(정책 값). */
    static final Duration MIN_LENGTH = Duration.ofHours(2);

    /** 오늘의 빈 시간은 지금을 이 단위로 올린 때부터 센다(스토리보드 결정 3). */
    private static final int ROUND_MINUTES = 30;

    private FreeTimeCalculator() {
    }

    /** monday부터 7일. 오늘 이전은 PAST, 오늘은 지금 이후만 센다. */
    static List<FreeTimeDay> week(LocalDate monday, ZoneId zone, Instant now, List<BusyTime> busy) {
        List<BusyTime> sorted = busy.stream().sorted(Comparator.comparing(BusyTime::start)).toList();
        LocalDate today = now.atZone(zone).toLocalDate();
        List<FreeTimeDay> days = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            LocalDate date = monday.plusDays(i);
            days.add(date.isBefore(today) ? new FreeTimeDay(date, FreeTimeStatus.PAST, List.of())
                    : day(date, zone, date.equals(today) ? now : null, sorted));
        }
        return days;
    }

    private static FreeTimeDay day(LocalDate date, ZoneId zone, Instant now, List<BusyTime> sortedBusy) {
        Instant windowStart = date.atTime(ACTIVITY_START).atZone(zone).toInstant();
        Instant windowEnd = date.plusDays(1).atStartOfDay(zone).toInstant();
        Instant from = windowStart;
        if (now != null) {
            Instant rounded = roundUp(now, zone);
            if (rounded.isAfter(from)) {
                from = rounded;
            }
        }

        List<TimeSlot> slots = new ArrayList<>();
        Instant cursor = from;
        for (BusyTime busy : sortedBusy) {
            if (!busy.start().isBefore(windowEnd)) {
                break;
            }
            if (!busy.end().isAfter(cursor)) {
                continue;
            }
            if (busy.start().isAfter(cursor)) {
                addIfLongEnough(slots, cursor, busy.start());
            }
            cursor = busy.end();
            if (!cursor.isBefore(windowEnd)) {
                break;
            }
        }
        if (cursor.isBefore(windowEnd)) {
            addIfLongEnough(slots, cursor, windowEnd);
        }

        FreeTimeStatus status;
        if (slots.isEmpty()) {
            status = FreeTimeStatus.NONE;
        } else if (slots.size() == 1 && slots.get(0).start().equals(windowStart) && slots.get(0).end().equals(windowEnd)) {
            status = FreeTimeStatus.ALL_DAY;
        } else {
            status = FreeTimeStatus.AVAILABLE;
        }
        return new FreeTimeDay(date, status, slots);
    }

    private static void addIfLongEnough(List<TimeSlot> slots, Instant start, Instant end) {
        if (Duration.between(start, end).compareTo(MIN_LENGTH) >= 0) {
            slots.add(new TimeSlot(start, end));
        }
    }

    /** 커플 시간대의 시계로 :00이나 :30에 맞춰 올린다. 15:00은 그대로, 15:20은 15:30. */
    private static Instant roundUp(Instant now, ZoneId zone) {
        LocalDateTime local = now.atZone(zone).toLocalDateTime();
        LocalDateTime minutes = local.truncatedTo(ChronoUnit.MINUTES);
        if (minutes.isBefore(local)) {
            minutes = minutes.plusMinutes(1);
        }
        int over = minutes.getMinute() % ROUND_MINUTES;
        if (over != 0) {
            minutes = minutes.plusMinutes(ROUND_MINUTES - over);
        }
        return minutes.atZone(zone).toInstant();
    }
}
