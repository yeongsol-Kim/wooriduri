package com.wooriduri.account.dto;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

public record TokenPair(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String accessToken,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Instant accessTokenExpiresAt,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String refreshToken,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Instant refreshTokenExpiresAt) {
}
