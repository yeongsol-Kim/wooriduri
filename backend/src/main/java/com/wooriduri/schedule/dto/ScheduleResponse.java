package com.wooriduri.schedule.dto;

import com.wooriduri.account.dto.UserSummary;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDate;

@Schema(name = "Schedule")
public record ScheduleResponse(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "앞뒤 공백을 뺀 1~30자") String title,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Boolean allDay,
        @Schema(nullable = true) Instant startAt,
        @Schema(nullable = true) Instant endAt,
        @Schema(nullable = true) LocalDate startDate,
        @Schema(nullable = true) LocalDate endDate,
        @Schema(nullable = true, description = "최대 50자") String location,
        @Schema(nullable = true, description = "최대 500자") String memo,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Long id,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) ScheduleKind kind,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "만든 사람") UserSummary owner,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED,
                description = "내가 수정·삭제할 수 있는지. 상대의 개인 일정이면 false") boolean editable,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Integer version) implements ScheduleFields {
}
