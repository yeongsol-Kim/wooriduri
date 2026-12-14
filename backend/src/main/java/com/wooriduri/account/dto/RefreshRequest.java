package com.wooriduri.account.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record RefreshRequest(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
        String refreshToken) {
}
