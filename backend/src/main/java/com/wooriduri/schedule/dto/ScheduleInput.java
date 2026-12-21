package com.wooriduri.schedule.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDate;

/** 일정 등록(일정 AC-1~6, 21, 22, 26). 공개 범위를 빼면 같이 보기다. */
public record ScheduleInput(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "앞뒤 공백을 뺀 1~30자") String title,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Boolean allDay,
        @Schema(nullable = true) Instant startAt,
        @Schema(nullable = true) Instant endAt,
        @Schema(nullable = true) LocalDate startDate,
        @Schema(nullable = true) LocalDate endDate,
        @Schema(nullable = true, description = "최대 50자") String location,
        @Schema(nullable = true, description = "최대 500자") String memo,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) ScheduleKind kind,
        ScheduleVisibility visibility) implements ScheduleFields {
}
