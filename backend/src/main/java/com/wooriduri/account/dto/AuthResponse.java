package com.wooriduri.account.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record AuthResponse(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) MeResponse me,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) TokenPair tokens) {
}
