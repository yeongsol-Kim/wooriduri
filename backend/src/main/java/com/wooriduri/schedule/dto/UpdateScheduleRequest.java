package com.wooriduri.schedule.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDate;

/** 일정 수정(일정 AC-14, 16~18). 종류는 바꿀 수 없어서 받지 않는다. */
public record UpdateScheduleRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "앞뒤 공백을 뺀 1~30자") String title,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Boolean allDay,
        @Schema(nullable = true) Instant startAt,
        @Schema(nullable = true) Instant endAt,
        @Schema(nullable = true) LocalDate startDate,
        @Schema(nullable = true) LocalDate endDate,
        @Schema(nullable = true, description = "최대 50자") String location,
        @Schema(nullable = true, description = "최대 500자") String memo,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED,
                description = "불러올 때 받은 version. 서버와 다르면 409 (일정 AC-18)") Integer version)
        implements ScheduleFields {
}
