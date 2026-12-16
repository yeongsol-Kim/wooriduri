package com.wooriduri.dday.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;

public record Anniversary(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) AnniversaryKind kind,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED,
                description = "HUNDRED_DAYS면 일수(100, 200…), YEARS면 주년(1, 2…)") Integer number,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) LocalDate date,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "남은 날 수. D-6이면 6, 오늘이면 0")
        Integer daysLeft) {
}
