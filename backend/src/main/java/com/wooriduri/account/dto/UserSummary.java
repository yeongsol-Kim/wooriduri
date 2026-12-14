package com.wooriduri.account.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record UserSummary(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Long id,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) String nickname,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, pattern = "^\\d{4}$") String tag,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) PersonRole role) {
}
