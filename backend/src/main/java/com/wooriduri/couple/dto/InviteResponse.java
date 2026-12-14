package com.wooriduri.couple.dto;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "Invite")
public record InviteResponse(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, pattern = "^\\d{6}$") String code,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED, description = "카카오톡 등으로 보내는 초대 링크") String link,
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Instant expiresAt) {
}
