package com.wooriduri.schedule;

import java.time.Instant;
import java.time.LocalDate;

/** 입력 규칙(일정 AC-3)을 통과한 일정 내용. 제목은 앞뒤 공백을 뺀 값이다. */
record ScheduleValues(
        String title,
        boolean allDay,
        Instant startAt,
        Instant endAt,
        LocalDate startDate,
        LocalDate endDate,
        String location,
        String memo) {
}
