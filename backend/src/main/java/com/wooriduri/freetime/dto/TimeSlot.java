package com.wooriduri.freetime.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

public record TimeSlot(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Instant start,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Instant end) {
}
