package com.wooriduri.dday.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;

public record SetStartedOnRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "2026-09-10") LocalDate startedOn) {
}
