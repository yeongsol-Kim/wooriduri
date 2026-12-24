package com.wooriduri.schedule.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDate;

/**
 * 일정 수정(일정 AC-14, 16~18, 25, 26). 종류는 바꿀 수 없어서 받지 않는다.
 * 공개 범위를 빼면 원래 값을 그대로 둔다(예전 앱이 고쳐도 숨긴 일정이 드러나지 않게, 2026-12-21 사람 결정).
 * 바쁘지 않음도 빼면 원래 값을 그대로 둔다(일정 AC-31).
 */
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
                description = "불러올 때 받은 version. 서버와 다르면 409 (일정 AC-18)") Integer version,
        ScheduleVisibility visibility,
        @Schema(description = "바쁘지 않음. 보내지 않으면 원래 값을 그대로 둔다 (일정 AC-31)") Boolean notBusy)
        implements ScheduleFields {
}
