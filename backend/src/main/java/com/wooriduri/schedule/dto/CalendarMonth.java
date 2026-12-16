package com.wooriduri.schedule.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

public record CalendarMonth(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "2026-12") String month,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "IANA 시간대 이름") String timezone,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<ScheduleResponse> schedules,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "그달 1일부터 말일까지 하루에 하나")
        List<CalendarDay> days) {
}
