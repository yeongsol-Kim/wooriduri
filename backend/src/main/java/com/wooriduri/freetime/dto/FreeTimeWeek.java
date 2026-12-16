package com.wooriduri.freetime.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

public record FreeTimeWeek(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Integer weekOffset,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "IANA 시간대 이름") String timezone,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "커플 시간대 기준 월요일부터 일요일까지 7개")
        List<FreeTimeDay> days) {
}
