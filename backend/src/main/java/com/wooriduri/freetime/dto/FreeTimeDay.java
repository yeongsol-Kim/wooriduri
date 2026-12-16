package com.wooriduri.freetime.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.List;

public record FreeTimeDay(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "커플 시간대의 날짜") LocalDate date,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) FreeTimeStatus status,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "빈 시간 구간. 앱은 기기 시간대로 바꿔 표시한다")
        List<TimeSlot> slots) {
}
