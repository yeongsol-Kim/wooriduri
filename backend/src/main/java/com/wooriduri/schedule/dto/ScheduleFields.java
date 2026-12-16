package com.wooriduri.schedule.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * 일정 입력과 응답이 함께 가지는 칸(openapi.yaml ScheduleFields).
 * 계약은 이 칸들을 allOf로 묶어 쓴다. 서버 문서도 같은 모양으로 맞춘다(ScheduleApiDocs).
 */
public interface ScheduleFields {

    /** 계약의 ScheduleFields에 있는 칸 이름. */
    List<String> NAMES = List.of("title", "allDay", "startAt", "endAt", "startDate", "endDate", "location", "memo");

    String title();

    Boolean allDay();

    Instant startAt();

    Instant endAt();

    LocalDate startDate();

    LocalDate endDate();

    String location();

    String memo();
}
